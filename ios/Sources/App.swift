// The iPhone app: the built web app from dist-phone, shown full screen, with its data kept on this phone.
import AVFoundation
import UIKit
import WebKit

@main final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // The rest timer should beep in silent mode, without stopping your music.
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: scene)
        window?.rootViewController = Screen()
        window?.makeKeyAndVisible()
    }
}

final class Screen: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    private let store = Store(), claude = Claude()
    private var web: WKWebView!
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func loadView() {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(store), forURLScheme: "ascend")
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "ascend")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self; web.uiDelegate = self
        web.isOpaque = false; web.backgroundColor = UIColor(named: "Night")
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        #if DEBUG
        web.isInspectable = true
        #endif
        view = web
    }
    override func viewDidLoad() { super.viewDidLoad(); web.load(URLRequest(url: URL(string: "ascend://app/index.html")!)) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    // Links out of the app open in Safari.
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler done: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = a.request.url, url.scheme != "ascend", url.scheme != "about", url.scheme != "blob" else { return done(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        done(.cancel)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = a.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping @MainActor (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "ascend", let v = m.body as? [String: Any], let op = v["op"] as? String else { return reply(nil, "not_allowed") }
        let s = { (k: String) in v[k] as? String ?? "" }
        do {
            switch op {
            case "load": reply(try store.load(), nil)
            case "save": try store.save(s("path"), s("text")); reply(true, nil)
            case "drop": try store.drop(s("path")); reply(true, nil)
            case "photo": reply(try store.addPhoto(s("data")), nil)
            case "dropPhoto": try store.dropPhoto(s("id")); reply(true, nil)
            case "awake": UIApplication.shared.isIdleTimerDisabled = v["on"] as? Bool ?? false; reply(true, nil)
            case "buzz": UINotificationFeedbackGenerator().notificationOccurred(.success); reply(true, nil)
            case "ask":
                Task { @MainActor in
                    guard let key = await self.key() else { return reply(nil, "no_key") }
                    do {
                        let id = s("id")
                        reply(try await claude.ask(key: key, prompt: s("prompt"), images: v["images"] as? [String] ?? []) { text in
                            self.web.callAsyncJavaScript("window.ascendText(id, text)", arguments: ["id": id, "text": text], in: nil, in: .page)
                        }, nil)
                    } catch let e as Claude.Problem {
                        if e == .bad_key { Keychain.write(nil) }
                        reply(nil, e.rawValue)
                    } catch { reply(nil, "offline") }
                }
            default: reply(nil, "unknown")
            }
        } catch { reply(nil, "storage") }
    }

    /// Your Claude API key, asked for once and kept in this phone's keychain.
    private func key() async -> String? {
        if let k = Keychain.read() { return k }
        return await withCheckedContinuation { done in
            let a = UIAlertController(title: "Add your Claude API key", message: "Meal photos and the coach use Claude. Create a key on platform.claude.com and paste it here. It stays on this phone.", preferredStyle: .alert)
            a.addTextField { $0.isSecureTextEntry = true; $0.placeholder = "sk-ant-…" }
            a.addAction(UIAlertAction(title: "Not now", style: .cancel) { _ in done.resume(returning: nil) })
            a.addAction(UIAlertAction(title: "Save", style: .default) { _ in
                let k = a.textFields?.first?.text?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                if !k.isEmpty { Keychain.write(k) }
                done.resume(returning: k.isEmpty ? nil : k)
            })
            present(a, animated: true)
        }
    }
}
