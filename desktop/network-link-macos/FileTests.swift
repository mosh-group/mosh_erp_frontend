import Foundation

// A private scratch directory substitutes for the mount. Never call connect() or Finder.
func testFiles() throws {
    let fm = FileManager.default
    let volume = fm.temporaryDirectory.appendingPathComponent("mosh-test-" + UUID().uuidString, isDirectory: true)
    try fm.createDirectory(at: volume, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
    defer { try? fm.removeItem(at: volume) }
    let base = #"\\fileserver\Company Share"#
    let root = base + #"\Media"#
    let dir = volume.appendingPathComponent("Media", isDirectory: false)
    try fm.createDirectory(at: dir, withIntermediateDirectories: false)
    let file = dir.appendingPathComponent("مشروع #1.txt")
    let blocked = dir.appendingPathComponent("notes.dat")
    try Data("مراجعة".utf8).write(to: file)
    try Data().write(to: blocked)
    try fm.createSymbolicLink(at: dir.appendingPathComponent("link.txt"), withDestinationURL: file)
    try fm.createSymbolicLink(at: dir.appendingPathComponent("alias"), withDestinationURL: volume)

    func request(_ action: String, _ path: String, _ allowed: String? = nil) throws -> ApprovedRequest {
        let token = Data(path.utf8).base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        return try ApprovedRequest(NetworkRequest("mosh-network:\(action)/\(token)")!,
                                   roots: [NetworkPath(allowed ?? root)!])
    }
    let unc = root + "\\" + file.lastPathComponent
    let approved = try request("file", unc)
    precondition(approved.matchesShare(URL(string: "smb://tester@FILESERVER:445/company%20share/")!))
    precondition(!approved.matchesShare(volume))
    for url in ["smb://other/Company%20Share", "smb://fileserver/Other", "smb://fileserver:444/Company%20Share",
                "smb://fileserver/Company%20Share%2FMedia", "smb://fileserver/Company%20Share/Media"] {
        precondition(!approved.matchesShare(URL(string: url)!))
    }
    let document = try approved.destination(on: volume)
    let folder = try request("open", root).destination(on: volume)
    let parent = try request("parent", root + #"\notes.dat"#).destination(on: volume)
    precondition(document == .document(file) && folder == .folder(dir) && parent == .reveal(blocked))

    func reject(_ action: String, _ path: String, _ expected: LinkFailure, _ allowed: String? = nil) throws {
        do {
            _ = try request(action, path, allowed).destination(on: volume)
            preconditionFailure("Unexpected destination")
        } catch let error as LinkFailure { precondition(error == expected) }
    }
    try reject("open", root + "Other", .denied)
    try reject("parent", unc, .denied, unc)
    try reject("file", root + #"\notes.dat"#, .unsupported)
    try reject("file", root + #"\link.txt"#, .unsafe)
    try reject("open", root + #"\alias\Media"#, .unsafe)
    try reject("file", root + #"\missing.pdf"#, .unavailable)
}
