import Capacitor
import WidgetKit

/// Okunan kitabı widget'ın görebildiği ortak alana yazar (src/widget.js → BookWidget/BookWidget.swift).
@objc(BookWidgetPlugin)
class BookWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "BookWidgetPlugin"
    let jsName = "BookWidget"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)]

    @objc func set(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let store = UserDefaults(suiteName: "group.com.sayfadefteri.app") else {
            call.reject("json")
            return
        }
        if store.string(forKey: "book") != json {
            store.set(json, forKey: "book")
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }
}

/// Projenin kendi eklentileri burada tanıtılır.
class AppViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(BookWidgetPlugin())
    }

    private var cover: UIView?
    private var loading: NSKeyValueObservation?

    /// Web motoru açılırken boş ekran görünmesin: açılış görseli, sayfa yüklenene kadar üstte durur.
    override func viewDidLoad() {
        super.viewDidLoad()
        guard let v = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        v.frame = view.bounds
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(v)
        cover = v
        loading = webView?.observe(\.estimatedProgress) { [weak self] web, _ in
            if web.estimatedProgress >= 1 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self?.uncover() } }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in self?.uncover() }   // sayfa hiç yüklenmese de ekran kilitli kalmasın
    }

    private func uncover() {
        loading = nil
        guard let v = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.15, animations: { v.alpha = 0 }, completion: { _ in v.removeFromSuperview() })
    }
}
