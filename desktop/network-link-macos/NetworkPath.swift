import Foundation

/// A validated UNC path. Parsing and permission checks perform no filesystem or network I/O.
struct NetworkPath: Equatable {
    let parts: [String]
    let shareURL: URL
    var unc: String { #"\\"# + parts.joined(separator: #"\"#) }

    private static let segmentCharacters = CharacterSet(charactersIn:
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~")

    init?(_ unc: String) {
        guard unc.utf16.count <= 2048, unc.utf8.starts(with: [92, 92]) else { return nil }
        // A combining mark following a separator must not hide the separator from the validator.
        var parts = unc.unicodeScalars.dropFirst(2)
            .split(separator: "\\", omittingEmptySubsequences: false).map { String($0) }
        if parts.last == "" { parts.removeLast() }
        guard parts.count >= 2,
              parts[0].range(of: #"\A[A-Za-z0-9][A-Za-z0-9.-]{0,252}\z"#, options: .regularExpression) != nil,
              !parts[0].hasSuffix("."), !parts[0].contains(".."), !parts[1].hasSuffix("$"),
              parts.dropFirst().allSatisfy(Self.validComponent) else { return nil }

        // Encode the share as one literal segment. Never interpret a path as a URL or credentials.
        guard let share = parts[1].addingPercentEncoding(withAllowedCharacters: Self.segmentCharacters),
              let url = URL(string: "smb://\(parts[0])/\(share)"),
              url.host == parts[0], url.user == nil, url.password == nil else { return nil }
        self.parts = parts
        self.shareURL = url
    }

    private static func validComponent(_ value: String) -> Bool {
        guard !value.isEmpty, !value.hasSuffix("."), !value.hasSuffix(" ") else { return false }
        let unsafe = #"[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069<>:"/|?*]"#
        let device = #"(?i)\A(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|\z)"#
        return value.range(of: unsafe, options: .regularExpression) == nil &&
               value.range(of: device, options: .regularExpression) == nil
    }

    func isWithin(_ root: NetworkPath) -> Bool {
        parts.count >= root.parts.count &&
        parts[0].caseInsensitiveCompare(root.parts[0]) == .orderedSame &&
        parts[1].caseInsensitiveCompare(root.parts[1]) == .orderedSame &&
        parts.dropFirst(2).starts(with: root.parts.dropFirst(2))
    }

    // Keep the same set of file types as the Windows IT helper.
    private static let allowedExtensions: Set<String> = [
        "pdf", "txt", "csv", "docx", "xlsx", "pptx", "png", "jpg", "jpeg", "webp", "tif",
        "tiff", "gif", "bmp", "mp4", "mov", "mkv", "avi", "m4v", "mp3", "wav", "m4a",
        "flac", "aac", "psd", "psb", "ai", "prproj", "aep", "c4d", "indd"
    ]
    var fileTypeAllowed: Bool {
        guard parts.count > 2, let filename = parts.last, let dot = filename.lastIndex(of: ".")
        else { return false }
        return Self.allowedExtensions.contains(filename[filename.index(after: dot)...].lowercased())
    }
}

/// Any app can invoke the scheme. Accept only the canonical wire format emitted by MoshLinkText.
struct NetworkRequest {
    let path: NetworkPath
    let action: String

    init?(_ uri: String) {
        let prefix = "mosh-network:"
        guard uri.utf8.count <= 12020, uri.hasPrefix(prefix), let slash = uri.firstIndex(of: "/")
        else { return nil }
        let action = String(uri[..<slash].dropFirst(prefix.count))
        let token = String(uri[uri.index(after: slash)...])
        guard ["open", "parent", "file"].contains(action),
              token.range(of: #"\A[A-Za-z0-9_-]{1,12000}\z"#, options: .regularExpression) != nil
        else { return nil }
        let base64 = token.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        let padded = base64 + String(repeating: "=", count: (4 - base64.count % 4) % 4)
        guard let data = Data(base64Encoded: padded), data.base64EncodedString() == padded,
              let raw = String(data: data, encoding: .utf8),
              let path = NetworkPath(raw), raw == path.unc else { return nil }
        self.path = path
        self.action = action
    }
}
