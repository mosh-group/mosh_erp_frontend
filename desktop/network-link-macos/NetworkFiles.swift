import Foundation
import NetFS

enum LinkFailure: Error {
    case denied, offline, cancelled, unavailable, unsafe, unsupported, noApplication
}

enum Destination: Equatable {
    case folder(URL), reveal(URL), document(URL)
}

struct ApprovedRequest {
    let request: NetworkRequest
    private let roots: [NetworkPath]
    private let shareURL: URL

    init(_ request: NetworkRequest, roots: [NetworkPath]) throws {
        guard let root = roots.first(where: request.path.isWithin) else { throw LinkFailure.denied }
        if request.action == "file" && !request.path.fileTypeAllowed { throw LinkFailure.unsupported }
        self.request = request
        self.roots = roots
        self.shareURL = root.shareURL
    }

    // Match the real server and share, never a guessed /Volumes/<share> directory.
    // The remount URL can include the current SMB account. Never log or reuse it.
    func matchesShare(_ remote: URL) -> Bool {
        guard let url = URLComponents(url: remote, resolvingAgainstBaseURL: false),
              url.scheme?.lowercased() == "smb", url.port == nil || url.port == 445,
              url.query == nil, url.fragment == nil, let host = url.host else { return false }
        var path = url.percentEncodedPath
        if path.hasSuffix("/") { path.removeLast() }
        guard path.hasPrefix("/"), let name = String(path.dropFirst()).removingPercentEncoding,
              !name.contains("\\"), !name.contains("/"),
              let root = NetworkPath(#"\\"# + host + "\\" + name) else { return false }
        return request.path.isWithin(root)
    }

    private func currentMount() throws -> URL? {
        let key = URLResourceKey.volumeURLForRemountingKey
        let volumes = FileManager.default.mountedVolumeURLs(includingResourceValuesForKeys: [key]) ?? []
        let valid = volumes.filter {
            guard let remote = try? $0.resourceValues(forKeys: [key]).volumeURLForRemounting else { return false }
            return matchesShare(remote)
        }
        guard valid.count <= 1 else { throw LinkFailure.offline }
        return valid.first
    }

    // Called off the main thread, only after local approval. macOS handles SMB credentials.
    func connect() throws -> URL {
        if let mounted = try currentMount() { return mounted }
        var points: Unmanaged<CFArray>?
        let result = NetFSMountURLSync(shareURL as CFURL, nil, nil, nil, nil, nil, &points)
        let paths = points?.takeRetainedValue() as? [String]
        if result == -128 || result == ECANCELED { throw LinkFailure.cancelled }
        guard result == 0 || result == EEXIST else { throw LinkFailure.offline }
        if let mounted = try currentMount() { return mounted }
        // Some servers return a canonical DNS alias in the remount URL. Only use
        // the single mount point returned by our successful, approved NetFS call.
        guard result == 0, let paths, paths.count == 1, paths[0].hasPrefix("/") else {
            throw LinkFailure.offline
        }
        let url = URL(fileURLWithPath: paths[0], isDirectory: true)
        let values = try url.resourceValues(forKeys: [.isVolumeKey, .volumeIsLocalKey])
        guard values.isVolume == true, values.volumeIsLocal == false else { throw LinkFailure.offline }
        return url
    }

    // Resolve literal path components. Fail closed for symlinks, Finder aliases,
    // application bundles and nested mounts, including in intermediate directories.
    func destination(on volume: URL) throws -> Destination {
        let path = request.path
        var target = volume
        var info = stat()
        guard volume.isFileURL, lstat(volume.path, &info) == 0,
              info.st_mode & S_IFMT == S_IFDIR else { throw LinkFailure.unavailable }
        let device = info.st_dev
        for (index, part) in path.parts.enumerated().dropFirst(2) {
            target.appendPathComponent(part, isDirectory: false)
            guard lstat(target.path, &info) == 0 else { throw LinkFailure.unavailable }
            let type = info.st_mode & S_IFMT
            guard info.st_dev == device, type == S_IFDIR || type == S_IFREG else { throw LinkFailure.unsafe }
            let flags = try target.resourceValues(forKeys: [.isAliasFileKey, .isApplicationKey, .isPackageKey])
            guard flags.isAliasFile != true, flags.isApplication != true, flags.isPackage != true else {
                throw LinkFailure.unsafe
            }
            if type == S_IFREG {
                guard index == path.parts.count - 1 else { throw LinkFailure.unavailable }
                if request.action == "file" { return .document(target) }
                guard roots.contains(where: { path.isWithin($0) && $0.parts.count < path.parts.count })
                else { throw LinkFailure.denied }
                return .reveal(target)
            }
        }
        guard request.action != "file" else { throw LinkFailure.unsupported }
        return .folder(target)
    }
}
