// Transparent, click-through, always-on-top panel that shows the tracker's overlay page over the game.
// Build: npm run overlay:build    Run: npm run overlay -- [--url URL] [--x PT] [--y PT] [--scale N] [--follow-parent 1]
// --follow-parent 1: quit when the process that started it goes away (the dev server passes this, so the
// overlay can never outlive the tracker, however the server was stopped).
// x/y are the panel's top-left corner in points from the top-left of the main screen.
import AppKit
import WebKit

struct Options {
    var url = URL(string: "http://localhost:5174/overlay.html")!
    var x: CGFloat = 12
    var y: CGFloat? = nil // nil = vertically centred
    var scale: CGFloat = 1
    var followParent = false

    init(_ args: [String]) {
        var it = args.dropFirst().makeIterator()
        while let flag = it.next() {
            guard let value = it.next() else { let _: Never = Options.fail("missing value for \(flag)") }
            switch flag {
            case "--url": url = URL(string: value) ?? Options.fail("bad url \(value)")
            case "--x": x = CGFloat(Double(value) ?? Options.fail("bad number \(value)"))
            case "--y": y = CGFloat(Double(value) ?? Options.fail("bad number \(value)"))
            case "--scale": scale = CGFloat(Double(value) ?? Options.fail("bad number \(value)"))
            case "--follow-parent": followParent = value != "0"
            default: let _: Never = Options.fail("unknown option \(flag)")
            }
        }
    }

    static func fail<T>(_ message: String) -> T {
        FileHandle.standardError.write("overlay: \(message)\nusage: overlay [--url URL] [--x PT] [--y PT] [--scale N] [--follow-parent 1]\n".data(using: .utf8)!)
        exit(2)
    }
}

final class Overlay: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    let options: Options
    var panel: NSPanel!
    var web: WKWebView!
    static let baseSize = NSSize(width: 240, height: 260)

    init(_ options: Options) { self.options = options }

    func applicationDidFinishLaunching(_ note: Notification) {
        let size = NSSize(width: Overlay.baseSize.width * options.scale, height: Overlay.baseSize.height * options.scale)
        let screen = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let top = options.y ?? (screen.height - size.height) / 2
        // AppKit's origin is bottom-left; the options count from the top-left.
        let origin = NSPoint(x: screen.minX + options.x, y: screen.maxY - top - size.height)

        panel = NSPanel(contentRect: NSRect(origin: origin, size: size),
                        styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.ignoresMouseEvents = true // clicks go to whatever is underneath
        panel.level = .screenSaver
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.hidesOnDeactivate = false

        web = WKWebView(frame: NSRect(origin: .zero, size: size))
        web.setValue(false, forKey: "drawsBackground") // let the page's transparent background through
        web.navigationDelegate = self
        web.pageZoom = options.scale
        panel.contentView = web
        panel.orderFrontRegardless() // show without activating, so the game keeps focus
        load()
        if options.followParent {
            let parent = getppid()
            // An orphaned process is re-parented, so a changed parent id means the starter is gone.
            Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in if getppid() != parent { exit(0) } }
        }
    }

    func load() { web.load(URLRequest(url: options.url, cachePolicy: .reloadIgnoringLocalCacheData)) }

    // The dev server may not be up yet (or may restart): keep trying.
    func retry() { DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in self?.load() } }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { retry() }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { retry() }
}

let app = NSApplication.shared
let overlay = Overlay(Options(CommandLine.arguments))
app.delegate = overlay
app.setActivationPolicy(.accessory) // no Dock icon, never the active app
signal(SIGINT) { _ in exit(0) }
signal(SIGTERM) { _ in exit(0) }
app.run()
