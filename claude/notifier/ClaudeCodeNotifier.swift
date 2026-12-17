// Posts a native macOS notification banner when Claude Code finishes a reply, and takes you
// back to that session when you click it.
//
// Usage (from notify.sh):
//   open -g ClaudeCodeNotifier.app --args <message> <seconds> <hostBundleId> <shellPid> <tty> [itermSessionId] [title]
// - If the app hosting the session (VS Code, iTerm2) is frontmost, the banner is withdrawn after
//   <seconds>: you are already there. Otherwise it stays like any other app's notification.
// - Clicking it relaunches this app with no arguments; the click handler then focuses the
//   session: VS Code through the local "claude-terminal-focus" extension (which also flashes
//   the terminal), iTerm2 through AppleScript plus a cursor-line flash.
import AppKit
import UserNotifications

let logPath = NSHomeDirectory() + "/.claude/notifier/notifier.log"
let vscodeBundleId = "com.microsoft.VSCode"
let itermBundleId = "com.googlecode.iterm2"

func log(_ line: String) {
    let entry = "\(Date()) \(line)\n"
    guard let data = entry.data(using: .utf8) else { return }
    if let handle = FileHandle(forWritingAtPath: logPath) {
        handle.seekToEndOfFile()
        handle.write(data)
        handle.closeFile()
    } else {
        FileManager.default.createFile(atPath: logPath, contents: data)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let center = UNUserNotificationCenter.current()

func finish(after seconds: Double = 0) {
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { app.terminate(nil) }
}

// MARK: - Click handling

func focusVSCodeTerminal(shellPid: String) {
    guard shellPid.allSatisfy(\.isNumber),
          let url = URL(string: "vscode://local.claude-terminal-focus/focus?pid=\(shellPid)")
    else { return }
    NSWorkspace.shared.open(url)
    log("click: focus VS Code terminal pid \(shellPid)")
}

// The session id comes from ITERM_SESSION_ID ("w0t1p0:<UUID>"); the UUID is validated before
// use so nothing else can reach the AppleScript source.
func focusItermSession(sessionId: String, tty: String) {
    let uuid = sessionId.split(separator: ":").last.map(String.init) ?? ""
    guard uuid.range(of: "^[0-9A-Fa-f-]{36}$", options: .regularExpression) != nil else {
        log("click: bad iTerm session id \(sessionId)")
        return
    }
    let source = """
        tell application id "\(itermBundleId)"
          activate
          repeat with w in windows
            repeat with t in tabs of w
              repeat with s in sessions of t
                if unique id of s is "\(uuid)" then
                  select w
                  select t
                  select s
                  return
                end if
              end repeat
            end repeat
          end repeat
        end tell
        """
    var error: NSDictionary?
    NSAppleScript(source: source)?.executeAndReturnError(&error)
    if let error { log("click: iTerm AppleScript failed: \(error)") }
    flashItermCursorLine(tty: tty)
}

// iTerm2's cursor guide highlights only the row holding the cursor: Claude Code's prompt row.
func flashItermCursorLine(tty: String) {
    guard tty.range(of: "^/dev/ttys[0-9]+$", options: .regularExpression) != nil,
          let handle = FileHandle(forWritingAtPath: tty) else { return }
    let on = Data("\u{1b}]1337;HighlightCursorLine=true\u{07}".utf8)
    let off = Data("\u{1b}]1337;HighlightCursorLine=false\u{07}".utf8)
    for _ in 0..<3 {
        handle.write(on)
        Thread.sleep(forTimeInterval: 0.4)
        handle.write(off)
        Thread.sleep(forTimeInterval: 0.3)
    }
    handle.closeFile()
}

final class Delegate: NSObject, UNUserNotificationCenterDelegate {
    // Lets the banner show even if this app were considered frontmost.
    func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let info = response.notification.request.content.userInfo
        let host = info["hostBundleId"] as? String ?? ""
        let shellPid = info["shellPid"] as? String ?? ""
        let tty = info["tty"] as? String ?? ""
        let itermSession = info["itermSessionId"] as? String ?? ""

        if host == vscodeBundleId, !shellPid.isEmpty {
            focusVSCodeTerminal(shellPid: shellPid)
        } else if host == itermBundleId, !itermSession.isEmpty {
            focusItermSession(sessionId: itermSession, tty: tty)
        } else if let appURL = NSWorkspace.shared.urlForApplication(withBundleIdentifier: host) {
            NSWorkspace.shared.openApplication(at: appURL, configuration: .init())
            log("click: activated \(host)")
        } else {
            log("click: nothing to focus (host \"\(host)\")")
        }
        completionHandler()
        finish(after: 0.5)
    }
}

let delegate = Delegate()
center.delegate = delegate

// MARK: - Posting

let arguments = CommandLine.arguments
if arguments.count < 2 {
    // Launched by a notification click: macOS passes no arguments; wait for didReceive.
    finish(after: 10)
    app.run()
    exit(0)
}

let message = arguments[1]
let visibleSeconds = arguments.count > 2 ? (Double(arguments[2]) ?? 1.5) : 1.5
let hostBundleId = arguments.count > 3 ? arguments[3] : ""
let shellPid = arguments.count > 4 ? arguments[4] : ""
let tty = arguments.count > 5 ? arguments[5] : ""
let itermSessionId = arguments.count > 6 ? arguments[6] : ""
let title = arguments.count > 7 && !arguments[7].isEmpty ? arguments[7] : "Claude Code"

let frontmost = NSWorkspace.shared.frontmostApplication?.bundleIdentifier ?? ""
let userIsInHostApp = !hostBundleId.isEmpty && frontmost == hostBundleId

center.requestAuthorization(options: [.alert, .sound]) { granted, error in
    guard granted else {
        log("not authorized: \(error?.localizedDescription ?? "denied in System Settings")")
        finish()
        return
    }
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = message
    content.sound = UNNotificationSound(named: UNNotificationSoundName("Glass.aiff"))
    content.userInfo = [
        "hostBundleId": hostBundleId, "shellPid": shellPid, "tty": tty,
        "itermSessionId": itermSessionId,
    ]
    let identifier = UUID().uuidString
    let request = UNNotificationRequest(identifier: identifier, content: content, trigger: nil)
    center.add(request) { error in
        if let error {
            log("post failed: \(error.localizedDescription)")
            finish()
            return
        }
        log("posted: \(message) (frontmost \(frontmost), \(userIsInHostApp ? "auto-hide" : "kept"))")
        guard userIsInHostApp else {
            // Stays in Notification Center; a later click relaunches this app.
            finish(after: 0.5)
            return
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + visibleSeconds) {
            center.removeDeliveredNotifications(withIdentifiers: [identifier])
            // Give Notification Center a moment to process the removal before exiting.
            finish(after: 0.3)
        }
    }
}

// Safety net: never linger if the permission prompt is left unanswered.
finish(after: 60)
app.run()
