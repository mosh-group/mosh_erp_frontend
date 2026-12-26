import AppKit
import UniformTypeIdentifiers

private func local(_ ar: String, _ en: String) -> String {
    Locale.preferredLanguages.first?.hasPrefix("ar") == true ? ar : en
}

private func explanation(_ error: Error) -> String {
    switch error as? LinkFailure {
    case .denied:
        return local("الرابط غير صالح أو المسار غير معتمد. راجع مسؤول تقنية المعلومات.",
                     "Invalid link or unapproved network path. Contact IT.")
    case .offline:
        return local("تعذّر الاتصال بالمجلد المشترك. تحقّق من شبكة الشركة أو الـ VPN وصلاحياتك.",
                     "Cannot connect to the share. Check your company network, VPN and permissions.")
    case .unsafe:
        return local("لا يمكن فتح اختصارات أو تطبيقات أو مسارات مرتبطة.",
                     "Alias, application, package or linked path blocked.")
    case .unsupported:
        return local("لا يمكن فتح هذا النوع مباشرة. اختر فتح مجلد الملف في Finder.",
                     "This item cannot be opened directly. Choose Show in Finder.")
    case .noApplication:
        return local("لم نجد تطبيقاً محلياً لفتح هذا الملف. افتح مجلده في Finder.",
                     "No local app could open this file. Choose Show in Finder.")
    default:
        return local("تعذّر فتح المسار. تحقّق من وجود الملف أو المجلد ومن صلاحياتك.",
                     "Unable to open this item. Check the path and your access permissions.")
    }
}

@main
@MainActor
final class MacLink: NSObject, NSApplicationDelegate {
    private var busy = false
    private var pending: [URL] = []

    static func main() {
        let app = NSApplication.shared
        let delegate = MacLink()
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    @discardableResult
    private func alert(_ text: String, confirm: Bool = false) -> Bool {
        let box = NSAlert()
        box.messageText = "MOSH Network Link"
        box.informativeText = text
        box.addButton(withTitle: confirm ? local("إلغاء", "Cancel") : local("حسناً", "OK"))
        if confirm {
            box.addButton(withTitle: local("فتح", "Open"))
            box.buttons[0].keyEquivalent = "\r"
        }
        if #available(macOS 14, *) { NSApp.activate() }
        else { NSApp.activate(ignoringOtherApps: true) }
        return box.runModal() == .alertSecondButtonReturn
    }

    private func finish(_ error: Error? = nil) {
        if let error, error as? LinkFailure != .cancelled { alert(explanation(error)) }
        if pending.isEmpty {
            NSApp.terminate(nil)
        } else {
            let next = pending.removeFirst()
            DispatchQueue.main.async { self.handle(next) }
        }
    }

    func applicationOpenUntitledFile(_ sender: NSApplication) -> Bool {
        guard !busy else { return true }
        busy = true
        alert(local("الأداة جاهزة. ارجع إلى موش واضغط على رابط شبكة لفتح ملف أو مجلد.",
                    "Ready. Return to MOSH and click a network card to open a file or folder."))
        finish()
        return true
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        guard urls.count == 1, let url = urls.first else {
            if !busy { finish(LinkFailure.denied) }
            return
        }
        if busy {
            if pending.count < 3 && !pending.contains(url) { pending.append(url) }
            return
        }
        busy = true
        handle(url)
    }

    private func handle(_ url: URL) {
        guard let request = NetworkRequest(url.absoluteString),
              let config = Bundle.main.url(forResource: "AllowedRoots", withExtension: "txt"),
              let list = try? String(contentsOf: config, encoding: .utf8) else {
            finish(LinkFailure.denied)
            return
        }
        do {
            let roots = list.split(whereSeparator: \.isNewline).compactMap { NetworkPath(String($0)) }
            let allowed = try ApprovedRequest(request, roots: roots)
            let prompt = request.action == "file"
                ? local("فتح الملف بالتطبيق الافتراضي؟ افتح الملفات الموثوقة فقط.",
                        "Open this file in the default app? Only open files you trust.")
                : local("فتح هذا المسار في Finder؟", "Open this location in Finder?")
            // A website other than MOSH may have requested this URL. Confirm even
            // folder requests before querying any share or asking macOS to connect.
            guard alert(prompt + "\n\n\u{2066}" + request.path.unc + "\u{2069}", confirm: true)
            else { finish(); return }
            DispatchQueue.global(qos: .userInitiated).async {
                let result = Result { try allowed.destination(on: allowed.connect()) }
                DispatchQueue.main.async {
                    do { try self.present(result.get()) }
                    catch { self.finish(error) }
                }
            }
        } catch { finish(error) }
    }

    private func present(_ destination: Destination) throws {
        let workspace = NSWorkspace.shared
        switch destination {
        case .folder(let dir):
            guard workspace.selectFile(nil, inFileViewerRootedAtPath: dir.path) else {
                throw LinkFailure.unavailable
            }
            finish()
        case .reveal(let file):
            workspace.activateFileViewerSelecting([file])
            finish()
        case .document(let file):
            // Choose a local reader by approved extension. Never launch a network
            // item as an application, and never pass the path to a shell.
            guard let type = UTType(filenameExtension: file.pathExtension.lowercased()),
                  let reader = workspace.urlForApplication(toOpen: type),
                  reader.isFileURL, try reader.resourceValues(forKeys: [.volumeIsLocalKey]).volumeIsLocal == true
            else { throw LinkFailure.noApplication }
            workspace.open([file], withApplicationAt: reader, configuration: .init()) { _, error in
                DispatchQueue.main.async { self.finish(error == nil ? nil : LinkFailure.noApplication) }
            }
        }
    }
}
