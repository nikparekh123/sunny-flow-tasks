// The login: the email, then the 6-digit code sent to it, then Face ID. The words never say whether an email is a client's.
// A code works for 10 minutes and once, five wrong ones and he starts again, 30 seconds before it can be sent again.
import SwiftUI

struct LoginPage: View {
    enum Step: String { case email, code, face, denied, new }
    @State private var step = Step(rawValue: Debug.login ?? "") ?? .email
    @State private var email = ""
    @State private var code = ""
    @State private var er = ""
    @State private var busy = false
    @State private var left = 0
    @State private var wrong = 0
    @State private var asked = 0
    @FocusState private var at: Step?
    @State private var sky = Sky.shared
    private static let N = 6, WAIT = 30
    private static func say(_ a: Answer) -> String { switch a { case .wrong: "That code isn’t right. Try again."; case .network: "We can’t reach Sunny. Check your internet and try again."; case .many: "Too many tries. Wait a few minutes and try again."; default: "Something went wrong on our side. Try again in a few minutes." } }
    var body: some View {
        LoginFrame(open: open) { Group { switch step { case .email: first; case .code: second; case .face: face; case .denied: denied; case .new: NewPhone(no: Debug.login == nil ? "" : "82") } }.transition(.opacity) }
            .onAppear { Lock.shared.drop() }
            .task(id: left) { if left > 0 { try? await Task.sleep(for: .seconds(1)); if !Task.isCancelled { left -= 1 } } }
    }
    /** The logo opens with every step and with every digit of the code. */
    private var open: Double { switch step { case .email, .denied: 0.14; case .code: 0.2 + 0.035 * Double(code.count); case .new: 0.52; case .face: 1 } }
    private func to(_ s: Step, _ say: String = "") { code = ""; er = say; withAnimation(Move.go(Move.fade)) { step = s }; at = s == .code ? .code : nil }

    // ---- the email ----
    private var first: some View {
        VStack(alignment: .leading, spacing: 0) {
            LoginHead(t: "Log in", s: "We’ll email you a code.")
            Text("Email").f(.text, C.ink2).padding(.top, 32).accessibilityHidden(true)
            TextField("", text: $email, prompt: Text(verbatim: "name@example.com").foregroundStyle(Color(0x74777E))).font(Size.name.font(.r)).foregroundStyle(C.ink).padding(.horizontal, 16).frame(height: 54)
                .textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled().submitLabel(.continue).focused($at, equals: .email).onSubmit(send)
                .background(C.card, in: RoundedRectangle(cornerRadius: 14)).overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(at == .email ? Shine.line(sky.night) : .white.opacity(0.1), lineWidth: at == .email ? 1.5 : 1)).contentShape(Rectangle()).onTapGesture { at = .email }
                .padding(.top, 8).accessibilityLabel("Email").onChange(of: email) { er = "" }
            Oops(t: er); BigButton(t: "Email me a code", go: send).padding(.top, 12)
            Spacer(minLength: 0)
        }
    }
    private func send() {
        let e = email.trimmingCharacters(in: .whitespaces)
        guard e.wholeMatch(of: /\S+@\S+\.\S{2,}/) != nil else { er = "Enter your email address."; at = .email; return }
        email = e; wrong = 0; to(.code); Task { await mail() }
    }
    /** The code page shows at once. Only a code that could not be sent brings him back. */
    private func mail() async {
        asked += 1; let n = asked; left = Self.WAIT
        let a = Debug.fx == nil ? await API.shared.sendCode(email) : .ok
        if n == asked, a != .ok { left = 0; to(.email, Self.say(a == .wrong ? .unknown : a)) }
    }
    // ---- the code ----
    private var second: some View {
        VStack(alignment: .leading, spacing: 0) {
            LoginHead(t: "Enter your code", s: "If this email is a client’s, a 6 digit code is on its way. It works for 10 minutes.")
            ZStack {
                HStack(spacing: 8) { ForEach(0..<Self.N, id: \.self) { i in let c = Array(code), on = i == min(Self.N - 1, c.count)
                    Text(i < c.count ? String(c[i]) : "").font(Size.num.font()).foregroundStyle(C.ink).frame(maxWidth: .infinity).frame(height: 58).background(C.card, in: RoundedRectangle(cornerRadius: 14)).overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(on ? Shine.line(sky.night) : .white.opacity(0.1), lineWidth: on ? 1.5 : 1))
                } }.accessibilityHidden(true)
                TextField("", text: Binding(get: { code }, set: typed)).keyboardType(.numberPad).textContentType(.oneTimeCode).focused($at, equals: .code).foregroundStyle(.clear).tint(.clear).frame(height: 58).contentShape(Rectangle()).onTapGesture { at = .code }.accessibilityLabel("6 digit code")
            }.padding(.top, 32)
            Oops(t: busy ? "Checking your code" : er, color: busy ? C.ink2 : C.loss)
            HStack {
                Quiet(t: left > 0 ? "Send again in 0:\(left < 10 ? "0" : "")\(left)" : "Send again") { if left == 0, !busy { wrong = 0; code = ""; er = ""; at = .code; Task { await mail() } } }
                Spacer(minLength: 12); Quiet(t: "Use another email") { if !busy { asked += 1; to(.email) } }
            }.padding(.top, 4)
            Spacer(minLength: 24)
            Even { Text("Never share your code. Nobody at Sunny will ask you for it.").f(.text, C.mute) }
        }.onAppear { at = .code }
    }
    private func typed(_ t: String) {
        guard !busy else { return }; let v = String(t.filter { $0.isASCII && $0.isNumber }.prefix(Self.N)); guard v != code else { return }
        code = v; er = ""; if v.count == Self.N { Task { try? await Task.sleep(for: .seconds(0.32)); if code == v { await check(v) } } }
    }
    private func check(_ v: String) async {
        guard !busy, step == .code else { return }; busy = true
        let a = Debug.fx == nil ? await API.shared.checkCode(email, v) : .wrong; busy = false
        switch a {
        case .ok: await inside()
        case .wrong: wrong += 1; if wrong >= 5 { to(.email, "Too many wrong codes. Please start again.") } else { code = ""; er = Self.say(.wrong); at = .code }
        default: er = Self.say(a); at = .code   // not the code's fault: it stays, to try again
        }
    }
    /** The code was right. A login without an account stops here, everyone else is offered Face ID when the phone has it. */
    private func inside() async {
        if let s = await API.shared.current(), let d = try? await API.shared.get("book_members?select=book_id&user_id=eq.\(s.uid)"), let j = J(data: d), j.a.isEmpty { to(.denied); return }
        if Lock.kind() != nil { to(.face) } else { await Session.shared.look() }
    }
    // ---- Face ID ----
    private var face: some View {
        let k = Lock.kind() ?? "Face ID"
        return VStack(alignment: .leading, spacing: 0) {
            LoginHead(t: "Open with \(k)", s: "You stay logged in on this phone. We’ll email you a new code every two weeks.")
            Spacer(minLength: 24)
            BigButton(t: "Turn on \(k)", face: k == "Face ID") { guard !busy, Debug.fx == nil else { return }; busy = true; Task { let r = await Lock.shared.turnOn(); busy = false; if r != .no { await Session.shared.look() } } }
        }
    }
    private var denied: some View {
        VStack(alignment: .leading, spacing: 0) {
            LoginHead(t: "No account yet", s: "This login isn’t linked to an account. Contact Sunny and we’ll look into it.")
            BigButton(t: "Sign out") { Task { await API.shared.signOut(); to(.email) } }.padding(.top, 32); Spacer(minLength: 0)
        }
    }
}
/** A phone Sunny has not seen: he approves it on the old phone or on his computer, which show the same number. Finished, and it
    waits for the server: nothing there can approve a phone yet, so no login opens it. The number comes from the server. */
struct NewPhone: View {
    let no: String
    @State private var help = false
    var body: some View {
        VStack(spacing: 0) {
            LoginHead(t: "This phone is new", s: "Approve it on your old phone, or on your computer with Touch\u{00A0}ID. It shows the same number.")
            Text(no).f(.big).glowing().frame(maxWidth: .infinity).frame(height: 132).background(C.card, in: RoundedRectangle(cornerRadius: 18)).padding(.top, 32).accessibilityLabel("The number is \(no)")
            Text("Waiting for your approval").f(.text, C.ink2).padding(.top, 20)
            Spacer(minLength: 24)
            Quiet(t: "I don’t have either") { withAnimation(Move.go(Move.fade)) { help.toggle() } }
            if help { Even { Text("Contact Sunny. We check that it’s you, then let you back in.").f(.text, C.mute).multilineTextAlignment(.center) }.transition(.opacity) }
        }
    }
}

// ---- the parts of these pages ----
struct LoginFrame<V: View>: View {
    let open: Double
    @ViewBuilder let v: V
    var body: some View {
        GeometryReader { g in
            let keys = g.safeAreaInsets.bottom > 60
            ScrollView { VStack(alignment: .leading, spacing: 0) { OpenLogo(size: 64, open: open).padding(.bottom, 40).accessibilityHidden(false).accessibilityLabel("Sunny"); v }.padding(.horizontal, 24).padding(.top, 76 - g.safeAreaInsets.top).padding(.bottom, keys ? 16 : max(0, 48 - g.safeAreaInsets.bottom)).frame(maxWidth: .infinity, minHeight: g.size.height, alignment: .topLeading) }
                .scrollBounceBehavior(.basedOnSize).scrollIndicators(.hidden).scrollDismissesKeyboard(.interactively)
        }.background(C.page.ignoresSafeArea())
    }
}
struct LoginHead: View { let t: String; var s = ""; var body: some View { VStack(alignment: .leading, spacing: 10) { Text(t).f(.title).accessibilityAddTraits(.isHeader); if !s.isEmpty { Even { Text(s).f(.text, C.ink2) } } }.frame(maxWidth: .infinity, alignment: .leading) } }
/** The one button of a step, in the colors of the logo. */
struct BigButton: View { let t: String; var face = false; let go: () -> Void; var body: some View { Button(action: go) { HStack(spacing: 10) { if face { FaceMark() }; Text(t).f(.name, C.page) }.frame(maxWidth: .infinity).frame(minHeight: 54).background { Gleam().clipShape(RoundedRectangle(cornerRadius: 14)) } }.buttonStyle(Press(to: 0.85)) } }
private struct Quiet: View { let t: String; let go: () -> Void; var body: some View { Button(action: go) { Text(t).f(.text, C.ink2).frame(minHeight: 44) }.buttonStyle(Press()) } }
private struct Oops: View { let t: String; var color = C.loss; var body: some View { Text(t).f(.text, color).wraps().frame(maxWidth: .infinity, minHeight: 20, alignment: .leading).padding(.top, 8).accessibilityHidden(t.isEmpty).onChange(of: t) { _, x in if !x.isEmpty { AccessibilityNotification.Announcement(x).post() } } } }
struct FaceMark: View {
    private static let p = SVG.path("M4 18V10a6 6 0 0 1 6-6h8M46 4h8a6 6 0 0 1 6 6v8M60 46v8a6 6 0 0 1-6 6h-8M18 60h-8a6 6 0 0 1-6-6v-8M21 23v5M43 23v5M33 23v11a3 3 0 0 1-3 3M22 44c5.5 5 14.5 5 20 0")
    var body: some View { Canvas { g, z in g.scaleBy(x: z.width / 64, y: z.width / 64); g.stroke(Self.p, with: .color(C.page), style: StrokeStyle(lineWidth: 5, lineCap: .round, lineJoin: .round)) }.frame(width: 22, height: 22).accessibilityHidden(true) }
}
/** Lines of about the same length: the narrowest width that needs no more lines than the full one. */
struct Even: Layout {
    private func w(_ full: CGFloat, _ s: LayoutSubview) -> CGFloat { let h = s.sizeThatFits(ProposedViewSize(width: full, height: nil)).height; var a = full * 0.4, b = full; while b - a > 2 { let m = (a + b) / 2; if s.sizeThatFits(ProposedViewSize(width: m, height: nil)).height > h + 1 { a = m } else { b = m } }; return min(full, b + 1) }
    func sizeThatFits(proposal p: ProposedViewSize, subviews: Subviews, cache: inout CGFloat) -> CGSize { guard let s = subviews.first else { return .zero }; let f = p.width ?? 354; guard f > 1, f < 5000 else { return s.sizeThatFits(p) }; cache = w(f, s); return s.sizeThatFits(ProposedViewSize(width: cache, height: nil)) }
    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout CGFloat) { subviews.first?.place(at: b.origin, proposal: ProposedViewSize(width: max(b.width, cache), height: nil)) }
    func makeCache(subviews: Subviews) -> CGFloat { 0 }
}
