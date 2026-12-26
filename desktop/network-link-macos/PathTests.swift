import Foundation

// Synthetic paths only. Never contact a server or launch a document during setup.
func testPaths() throws {
    func encode(_ raw: String, _ action: String = "file") -> String {
        let token = Data(raw.utf8).base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        return "mosh-network:\(action)/\(token)"
    }
    let share = #"\\fileserver\Company Share"#
    let folder = share + #"\Media"#
    let root = NetworkPath(folder)!
    let file = folder + #"\المونتاج\إعلان 100% #1.PDF"#
    // Fixture emitted by js/mosh-link-text.js, independent of this test's encoder.
    let web = "mosh-network:file/XFxmaWxlc2VydmVyXENvbXBhbnkgU2hhcmVcTWVkaWFc2KfZhNmF2YjZhtiq2KfYrFzYpdi52YTYp9mGIDEwMCUgIzEuUERG"
    precondition(NetworkRequest(web)?.path.unc == file)
    for verb in ["open", "parent", "file"] {
        let request = NetworkRequest(encode(file, verb))!
        precondition(request.action == verb && request.path.unc == file && request.path.fileTypeAllowed)
        precondition(request.path.shareURL.absoluteString == "smb://fileserver/Company%20Share")
        precondition(request.path.isWithin(root))
        precondition(request.path.isWithin(NetworkPath(#"\\FILESERVER\company SHARE"#)!))
    }
    precondition(NetworkPath(folder + "\\") == root && root.isWithin(root))
    for other in [share, folder + "Other", share + #"\media\file.txt"#, #"\\fileserver\Company Share2\Media"#,
                  #"\\other\Company Share\Media"#, #"\\fileserver.evil\Company Share\Media"#] {
        precondition(!NetworkPath(other)!.isWithin(root))
    }
    let escaped = NetworkPath(#"\\192.0.2.1\العرض %2F#@!\project"#)!.shareURL
    precondition(escaped.user == nil && escaped.fragment == nil && escaped.query == nil)
    precondition(escaped.absoluteString.hasSuffix("%20%252F%23%40%21"))
    precondition(escaped.path == "/العرض %2F#@!")
    for bad in ["", #"\\host"#, #"\\host\"#, #"\\host\\folder"#, #"\\host\share\\"#, #"\\?\C:\System"#,
                #"\\.\PIPE\name"#, #"\\user@fileserver\share"#, #"\\host:445\share"#, #"\\host\ADMIN$\file"#,
                #"\\host.\share"#, #"\\fileserver\C$\file"#, #"/Volumes/Share"#, #"smb://host/share"#,
                folder + #"\..\other"#, folder + #"\.\file"#, folder + #"\bad. "#, folder + #"\a/b"#,
                folder + #"\cOn.pdf"#, folder + #"\LPT¹.txt"#, folder + #"\a:ads"#, folder + "\\bad\n",
                folder + "\\a\u{0000}b", folder + "\\a\u{202e}exe.pdf", folder + "\\a\u{2069}",
                folder + "\\" + String(repeating: "a", count: 2048)] {
        precondition(NetworkPath(bad) == nil && NetworkRequest(encode(bad)) == nil)
    }
    for bad in [encode(file, "run"), encode(file, "FILE"), encode(file) + "=", encode(file) + "#extra",
                encode(file) + "?bad", encode(file) + "/extra", encode(file) + "\n", encode(folder + "\\"),
                "mosh-network://file/abc", "mosh-network:open/", "mosh-network:file/_w", "https://host/path"] {
        precondition(NetworkRequest(bad) == nil)
    }
    for ext in [".PDF", ".txt", ".MP4", ".docx", ".prproj", ".psd", ".aep", ".indd"] {
        precondition(NetworkPath(folder + #"\file"# + ext)!.fileTypeAllowed)
    }
    for ext in ["", ".app", ".command", ".scpt", ".sh", ".pdf.app", ".pkg", ".dmg", ".webloc", ".exe",
                ".docm", ".xlsm", ".bat", ".js", ".lnk", ".html", ".svg", ".zip", ".url"] {
        precondition(!NetworkPath(folder + #"\file"# + ext)!.fileTypeAllowed)
    }
}
