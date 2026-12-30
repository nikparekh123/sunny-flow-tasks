// The first time on this Mac: his email, then he says yes on his phone, where the same number stands. Nothing to type and no code.
import SwiftUI
import Security

@Observable final class Enter {
    static let shared = Enter()
    enum Step { case email, phone }
    private(set) var step = Step.email
    private(set) var no = ""
    private(set) var say = ""
    private(set) var busy = false
    /** Approved: the logo opens all the way, then the page is there. */
    private(set) var yes = false
    @ObservationIgnored private var run: Task<Void, Never>?
    private static let far = "We can\u{2019}t reach Sunny. Check your internet and try again.", late = "That took too long. Start again.", odd = "Something went wrong on our side. Try again in a few minutes."

    func go(_ mail: String) {
        let m = mail.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(); guard !busy else { return }
        guard m.count > 4, m.contains("@"), m.split(separator: "@").last?.contains(".") ?? false else { say = "That is not an email address."; return }
        busy = true; say = ""; var b = [UInt8](repeating: 0, count: 32); _ = SecRandomCopyBytes(kSecRandomDefault, 32, &b); let key = b.map { String(format: "%02x", $0) }.joined()
        run?.cancel(); run = Task {
            let (st, j) = await API.shared.knock(["do": "ask", "email": m, "key": key]); busy = false; guard !Task.isCancelled else { return }
            guard st == 200, let id = j["id"].str, let n = j["no"].n else { say = st == 0 ? Self.far : st == 429 ? "Too many tries. Wait a few minutes and try again." : Self.odd; return }
            no = "\(Int(n))"; withAnimation(Move.go(Move.lock)) { step = .phone }; let end = Date().addingTimeInterval(j["secs"].n ?? 120)
            while !Task.isCancelled, Date() < end {
                try? await Task.sleep(for: .seconds(2)); if Task.isCancelled { return }
                let (s, a) = await API.shared.knock(["do": "poll", "id": id, "key": key]); if s != 200 { continue }
                if a["st"].s == "yes", let t = a["token"].str { let r = await API.shared.enter(t); if r == .ok { UserDefaults.standard.set(m, forKey: "mail"); if !Move.less { yes = true; try? await Task.sleep(for: .seconds(Lock.first)) }; await Session.shared.look(); step = .email; no = ""; yes = false } else { back(r == .network ? Self.far : Self.odd) }; return }
            }
            if !Task.isCancelled { back(Self.late) }
        }
    }
    func back(_ w: String = "") { run?.cancel(); busy = false; say = w; withAnimation(Move.go(Move.lock)) { step = .email } }
    #if DEBUG
    func test() { no = "47"; step = .phone }
    #endif
}
struct SignIn: View {
    @State private var e = Enter.shared
    @State private var mail = UserDefaults.standard.string(forKey: "mail") ?? ""
    @FocusState private var on: Bool
    @State private var sky = Sky.shared
    var body: some View {
        let first = e.step == .email
        // one page for both steps, so the logo stays and only opens further
        Calm(t: first ? "Welcome to Sunny" : "Approve on your phone", s: first ? "Only the first time on this Mac." : "Open Sunny on your phone and check that it shows this number.", open: e.yes ? 1 : first ? 0.14 : 0.3) {
            if first {
                VStack(spacing: 0) {
                    TextField("", text: $mail, prompt: Text("Email").foregroundStyle(C.mute)).textFieldStyle(.plain).textContentType(.emailAddress).font(Size.text.font()).foregroundStyle(C.ink).focused($on).onSubmit { e.go(mail) }
                        .padding(.horizontal, 18).frame(width: 320, height: 48).background(C.low, in: RoundedRectangle(cornerRadius: 14, style: .continuous)).overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(on ? Shine.line(sky.night) : .white.opacity(0.08), lineWidth: on ? 1.5 : 1)).padding(.top, 28).accessibilityLabel("Your email")
                    Light(t: "Continue", w: 320, busy: e.busy) { e.go(mail) }.keyboardShortcut(.defaultAction).padding(.top, 12)
                    Text(e.say.isEmpty ? " " : e.say).f(.note, C.loss).multilineTextAlignment(.center).frame(maxWidth: 320).wraps().padding(.top, 14)
                }.onAppear { on = true }.transition(.opacity)
            } else {
                VStack(spacing: 0) {
                    Text(e.no).f(.big, nil, .s).glowing().padding(.top, 28).accessibilityLabel("The number is \(e.no)")
                    Text("Waiting for your phone").f(.text, Color(0x161616), .s).oneLine().padding(.horizontal, 22).frame(minWidth: 220).frame(height: 44).background { Gleam().clipShape(Capsule()) }.padding(.top, 24)
                    Button { e.back() } label: { Text("Start again").f(.note, C.ink2, .m).padding(.horizontal, 12).frame(height: 28).contentShape(Rectangle()) }.buttonStyle(Press()).keyboardShortcut(.cancelAction).padding(.top, 10)
                    Text("After this, Touch ID is enough.").f(.note, C.mute).padding(.top, 8)
                }.transition(.opacity)
            }
        }
        #if DEBUG
        .onAppear { if Debug.login == "phone" { e.test() } }
        #endif
    }
}
