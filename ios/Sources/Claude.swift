import Foundation

/// One question to the Claude API, with the answer streamed back.
final class Claude {
    enum Problem: String, Error { case bad_key, no_credit, rate_limited, refused, offline, image_rejected, failed }
    private struct Event: Decodable {
        struct Delta: Decodable { let type: String?, text: String?, stop_reason: String? }
        struct Fault: Decodable { let type: String? }
        let type: String, delta: Delta?, error: Fault?
    }
    static func request(key: String, prompt: String, images: [String]) throws -> URLRequest {
        var r = URLRequest(url: URL(string: "https://api.anthropic.com/v1/messages")!, timeoutInterval: 180)
        r.httpMethod = "POST"
        for (k, v) in ["content-type": "application/json", "x-api-key": key, "anthropic-version": "2026-10-21", "anthropic-beta": "server-side-fallback-2026-07-01"] { r.setValue(v, forHTTPHeaderField: k) }
        let pictures: [[String: Any]] = images.map { ["type": "image", "source": ["type": "base64", "media_type": "image/jpeg", "data": $0]] }
        r.httpBody = try JSONSerialization.data(withJSONObject: [
            "model": "claude-sonnet-5-6", "max_tokens": 16000, "stream": true, "fallbacks": "default", "output_config": ["effort": "medium"],
            "messages": [["role": "user", "content": pictures + [["type": "text", "text": prompt]]]],
        ] as [String: Any])
        return r
    }
    @MainActor func ask(key: String, prompt: String, images: [String], onText: (String) -> Void) async throws -> String {
        let bytes: URLSession.AsyncBytes, res: URLResponse
        do { (bytes, res) = try await URLSession.shared.bytes(for: Self.request(key: key, prompt: prompt, images: images)) } catch { throw Problem.offline }
        let code = (res as? HTTPURLResponse)?.statusCode ?? 0
        guard code == 200 else {
            var body = ""; for try await l in bytes.lines { body += l }
            if code == 401 { throw Problem.bad_key }
            if body.contains("credit balance") || code == 402 { throw Problem.no_credit }
            if code == 429 || code == 529 { throw Problem.rate_limited }
            throw body.lowercased().contains("image") ? Problem.image_rejected : Problem.failed
        }
        var text = "", stop: String?, shown = Date.distantPast
        do {
            for try await line in bytes.lines where line.hasPrefix("data: ") {
                guard let e = try? JSONDecoder().decode(Event.self, from: Data(line.dropFirst(6).utf8)) else { continue }
                if e.type == "error" { throw e.error?.type == "overloaded_error" ? Problem.rate_limited : Problem.failed }
                if let t = e.delta?.text { text += t; if Date().timeIntervalSince(shown) > 0.08 { shown = Date(); onText(text) } }
                if let s = e.delta?.stop_reason { stop = s }
            }
        } catch let p as Problem { throw p } catch { throw Problem.offline }
        if stop == "refusal" { throw Problem.refused }
        guard stop == "end_turn", !text.isEmpty else { throw Problem.failed }
        return text
    }
}
