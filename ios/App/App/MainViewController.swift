import UIKit
import Capacitor

/// The app's web view controller. Registers Crystalien's own native plugins (Game Center and the App Store).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(StorePlugin())
    }
}
