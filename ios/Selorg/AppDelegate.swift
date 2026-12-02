import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import GoogleMaps
import FirebaseCore

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    FirebaseApp.configure()

    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    window = UIWindow(frame: UIScreen.main.bounds)

    factory.startReactNative(
      withModuleName: "Selorg",
      in: window,
      launchOptions: launchOptions
    )

    if let mapsKey = Bundle.main.object(forInfoDictionaryKey: "GMSApiKey") as? String, !mapsKey.isEmpty {
      GMSServices.provideAPIKey(mapsKey)
    }

    return true
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    // Rider Metro is :8081, picker is :8083, HSD is :8084.
    // This binary is a different RN version and must load customer Metro on :8082.
    let settings = RCTBundleURLProvider.sharedSettings()
    let stored = settings.jsLocation ?? ""
    let host: String
    if !stored.isEmpty {
      host = String(stored.split(separator: ":").first ?? "localhost")
    } else if let ipPath = Bundle.main.path(forResource: "ip", ofType: "txt"),
              let ip = try? String(contentsOfFile: ipPath, encoding: .utf8)
                .trimmingCharacters(in: .whitespacesAndNewlines),
              !ip.isEmpty {
      host = ip
    } else {
      host = "localhost"
    }
    return RCTBundleURLProvider.jsBundleURL(
      forBundleRoot: "index",
      packagerHost: "\(host):8082",
      enableDev: true,
      enableMinification: false,
      inlineSourceMap: false
    )
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
