import Foundation
import Capacitor
import GameKit

/// Game Center for the web game: sign in, post leaderboard scores, show the leaderboards.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showLeaderboards", returnType: CAPPluginReturnPromise)
    ]

    private var waiting: [CAPPluginCall] = []
    private var handlerSet = false
    private var showCall: CAPPluginCall?
    /// GameKit's last sign-in error (for example "not recognized by Game Center" before the app's Game Center is set up).
    private var lastError: String?

    @objc func signIn(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let player = GKLocalPlayer.local
            if player.isAuthenticated {
                call.resolve(["authenticated": true, "name": player.displayName])
                return
            }
            self.waiting.append(call)
            if self.handlerSet && self.waiting.count > 1 { return } // an attempt is already in flight
            self.handlerSet = true
            // Setting the handler starts a sign-in attempt; GameKit also calls it whenever the sign-in state changes.
            // Set it again on each new request so an earlier failure (e.g. before Game Center was enabled) is retried
            // instead of leaving the call waiting forever.
            player.authenticateHandler = { [weak self] viewController, error in
                guard let self = self else { return }
                if let vc = viewController {
                    self.bridge?.viewController?.present(vc, animated: true)
                    return
                }
                let ok = GKLocalPlayer.local.isAuthenticated
                self.lastError = ok ? nil : (error?.localizedDescription ?? "Not signed in to Game Center")
                let calls = self.waiting
                self.waiting = []
                for c in calls {
                    var r: [String: Any] = ["authenticated": ok]
                    if ok { r["name"] = GKLocalPlayer.local.displayName } else { r["error"] = self.lastError ?? "" }
                    c.resolve(r)
                }
            }
        }
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        guard let id = call.getString("leaderboardId"), let score = call.getInt("score") else {
            call.reject("leaderboardId and score are required")
            return
        }
        guard GKLocalPlayer.local.isAuthenticated else {
            call.reject("Not signed in to Game Center")
            return
        }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [id]) { error in
            if let error = error { call.reject(error.localizedDescription) } else { call.resolve() }
        }
    }

    @objc func showLeaderboards(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard GKLocalPlayer.local.isAuthenticated else {
                call.reject("Not signed in to Game Center")
                return
            }
            let vc: GKGameCenterViewController
            if let id = call.getString("leaderboardId") {
                vc = GKGameCenterViewController(leaderboardID: id, playerScope: .global, timeScope: .allTime)
            } else {
                vc = GKGameCenterViewController(state: .leaderboards)
            }
            vc.gameCenterDelegate = self
            self.showCall = call
            self.bridge?.viewController?.present(vc, animated: true)
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
        showCall?.resolve()
        showCall = nil
    }
}
