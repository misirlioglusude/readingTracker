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
}
