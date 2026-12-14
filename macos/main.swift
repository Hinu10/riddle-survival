// RIDDLE SURVIVAL の macOS アプリ。
// Vite でビルドした dist/ を Resources/web に同梱し、WKWebView で表示する。
// ファイルは独自スキーム riddle://app/ で配るので、ES モジュールや localStorage がブラウザと同じように動く。
import AppKit
import WebKit
import UniformTypeIdentifiers

let scheme = "riddle"
let startURL = URL(string: "\(scheme)://app/index.html")!
let zoomKey = "pageZoom"

final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        // 同梱フォルダの外は読ませない。
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!
            task.didReceive(response)
            task.didReceive(Data())
            task.didFinish()
            return
        }
        let mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let headers = [
            "Content-Type": file.pathExtension == "js" ? "text/javascript" : mime,
            "Content-Length": String(data.count),
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-cache",
        ]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    let handler = BundleSchemeHandler()

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(handler, forURLScheme: scheme)
        config.websiteDataStore = .default()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isElementFullscreenEnabled = true
        // アプリでは文字のドラッグ選択をなくす（入力欄は除く）。
        let css = "body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}input,textarea{-webkit-user-select:text;user-select:text}"
        let script = "const s=document.createElement('style');s.textContent=\"\(css)\";document.documentElement.appendChild(s);document.documentElement.classList.add('mac-app')"
        config.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        let saved = UserDefaults.standard.double(forKey: zoomKey)
        webView.pageZoom = saved > 0 ? saved : 1

        // 画面の 85% ほどの大きさで中央に開く。
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let size = NSSize(width: max(1100, screen.width * 0.85), height: max(700, screen.height * 0.88))
        window = NSWindow(
            contentRect: NSRect(origin: .zero, size: size),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.title = "RIDDLE SURVIVAL"
        window.titlebarAppearsTransparent = true
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(red: 0.063, green: 0.106, blue: 0.141, alpha: 1)
        window.minSize = NSSize(width: 960, height: 620)
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentView = webView
        window.setFrameAutosaveName("MainWindow")
        if !window.setFrameUsingName("MainWindow") { window.center() }
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(webView)

        buildMenu()
        webView.load(URLRequest(url: startURL))
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    // 外部リンク（GitHub など）は既定のブラウザで開く。
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url.scheme != scheme, action.navigationType == .linkActivated {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { NSWorkspace.shared.open(url) }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // MARK: 表示の拡大縮小
    @objc func zoomIn() { setZoom(webView.pageZoom + 0.1) }
    @objc func zoomOut() { setZoom(webView.pageZoom - 0.1) }
    @objc func zoomReset() { setZoom(1) }
    private func setZoom(_ value: CGFloat) {
        let zoom = min(2, max(0.5, (value * 10).rounded() / 10))
        webView.pageZoom = zoom
        UserDefaults.standard.set(Double(zoom), forKey: zoomKey)
    }
    @objc func reloadPage() { webView.reload() }

    private func buildMenu() {
        let main = NSMenu()
        func add(_ title: String, _ build: (NSMenu) -> Void) {
            let item = NSMenuItem()
            let menu = NSMenu(title: title)
            build(menu)
            item.submenu = menu
            main.addItem(item)
        }
        add("RIDDLE SURVIVAL") { menu in
            menu.addItem(withTitle: "RIDDLE SURVIVAL について", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
            menu.addItem(.separator())
            menu.addItem(withTitle: "RIDDLE SURVIVAL を隠す", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
            menu.addItem(.separator())
            menu.addItem(withTitle: "RIDDLE SURVIVAL を終了", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        }
        add("編集") { menu in
            menu.addItem(withTitle: "取り消す", action: Selector(("undo:")), keyEquivalent: "z")
            menu.addItem(withTitle: "カット", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
            menu.addItem(withTitle: "コピー", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
            menu.addItem(withTitle: "ペースト", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
            menu.addItem(withTitle: "すべてを選択", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        }
        add("表示") { menu in
            menu.addItem(withTitle: "拡大", action: #selector(zoomIn), keyEquivalent: "+")
            let zoomInAlt = NSMenuItem(title: "拡大", action: #selector(zoomIn), keyEquivalent: "=")
            zoomInAlt.isAlternate = true
            zoomInAlt.keyEquivalentModifierMask = [.command]
            menu.addItem(zoomInAlt)
            menu.addItem(withTitle: "縮小", action: #selector(zoomOut), keyEquivalent: "-")
            menu.addItem(withTitle: "実際のサイズ", action: #selector(zoomReset), keyEquivalent: "0")
            menu.addItem(.separator())
            menu.addItem(withTitle: "再読み込み", action: #selector(reloadPage), keyEquivalent: "r")
            let full = NSMenuItem(title: "フルスクリーンにする", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
            full.keyEquivalentModifierMask = [.command, .control]
            menu.addItem(full)
        }
        add("ウインドウ") { menu in
            menu.addItem(withTitle: "しまう", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
            menu.addItem(withTitle: "閉じる", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        }
        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
