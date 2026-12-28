import Foundation
import Security
import UniformTypeIdentifiers
import WebKit

/// Your data: one small JSON file per document, and the photos. It is part of the phone's own backup.
final class Store {
    enum Wrong: Error { case path, data }
    private let docs: URL, photos: URL, fm = FileManager.default
    init() {
        let base = URL.applicationSupportDirectory.appending(path: "Ascend")
        docs = base.appending(path: "docs"); photos = base.appending(path: "photos")
        for d in [docs, photos] { try? fm.createDirectory(at: d, withIntermediateDirectories: true) }
    }
    private func file(_ path: String) throws -> URL {
        guard path.wholeMatch(of: /[a-z]+\/[A-Za-z0-9-]+/) != nil else { throw Wrong.path }
        return docs.appending(path: path + ".json")
    }
    func photo(_ id: String) -> URL? { UUID(uuidString: id) == nil ? nil : photos.appending(path: id + ".jpg") }

    /// Every document as {path: JSON text}. The first time, it starts from seed.json and seed-photos if the app was built with one.
    func load() throws -> [String: String] {
        var out: [String: String] = [:]
        for dir in try fm.contentsOfDirectory(at: docs, includingPropertiesForKeys: nil) where dir.hasDirectoryPath {
            for f in try fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) where f.pathExtension == "json" {
                out["\(dir.lastPathComponent)/\(f.deletingPathExtension().lastPathComponent)"] = try String(contentsOf: f, encoding: .utf8)
            }
        }
        if out.isEmpty, let u = Bundle.main.url(forResource: "seed", withExtension: "json"), let all = try JSONSerialization.jsonObject(with: Data(contentsOf: u)) as? [String: Any] {
            for p in Bundle.main.urls(forResourcesWithExtension: "jpg", subdirectory: "seed-photos") ?? [] {
                if let to = photo(p.deletingPathExtension().lastPathComponent), !fm.fileExists(atPath: to.path) { try fm.copyItem(at: p, to: to) }
            }
            for (path, v) in all { let t = String(decoding: try JSONSerialization.data(withJSONObject: v), as: UTF8.self); try save(path, t); out[path] = t }
        }
        return out
    }
    func save(_ path: String, _ text: String) throws {
        let f = try file(path)
        guard !text.isEmpty else { throw Wrong.data }
        try fm.createDirectory(at: f.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data(text.utf8).write(to: f, options: .atomic)
    }
    func drop(_ path: String) throws { let f = try file(path); if fm.fileExists(atPath: f.path) { try fm.removeItem(at: f) } }
    func addPhoto(_ base64: String) throws -> String {
        let id = UUID().uuidString
        guard let d = Data(base64Encoded: base64), !d.isEmpty, let f = photo(id) else { throw Wrong.data }
        try d.write(to: f, options: [.atomic, .completeFileProtection]); return id
    }
    func dropPhoto(_ id: String) throws { guard let f = photo(id) else { throw Wrong.path }; if fm.fileExists(atPath: f.path) { try fm.removeItem(at: f) } }
}

/// Serves the built web app, and your photos under /_blob/.
final class Files: NSObject, WKURLSchemeHandler {
    private let store: Store, root = Bundle.main.bundleURL.appending(path: "dist-phone").standardizedFileURL
    init(_ s: Store) { store = s }
    func webView(_ w: WKWebView, start t: WKURLSchemeTask) {
        guard let url = t.request.url else { return }
        let path = url.path(percentEncoded: false)
        let f = path.hasPrefix("/_blob/") ? store.photo(String(path.dropFirst(7))) : root.appending(path: path == "/" ? "index.html" : path).standardizedFileURL
        let ok = f.map { path.hasPrefix("/_blob/") || $0.path.hasPrefix(root.path + "/") } ?? false
        let data = ok ? f.flatMap { try? Data(contentsOf: $0) } : nil
        let types = ["js": "text/javascript", "glb": "model/gltf-binary", "woff2": "font/woff2", "webp": "image/webp", "html": "text/html; charset=utf-8"]
        let ext = f?.pathExtension ?? "", type = types[ext] ?? UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        t.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(data?.count ?? 0)"])!)
        if let data { t.didReceive(data) }
        t.didFinish()
    }
    func webView(_ w: WKWebView, stop t: WKURLSchemeTask) {}
}

enum Keychain {
    private static let q: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "app.ascend.claude", kSecAttrAccount: "key"]
    static func read() -> String? {
        var r: CFTypeRef?
        guard SecItemCopyMatching(q.merging([kSecReturnData: true]) { $1 } as CFDictionary, &r) == errSecSuccess, let d = r as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    static func write(_ v: String?) {
        SecItemDelete(q as CFDictionary)
        if let v { SecItemAdd(q.merging([kSecValueData: Data(v.utf8), kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]) { $1 } as CFDictionary, nil) }
    }
}
