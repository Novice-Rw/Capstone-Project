import { useState } from "react";

type Props = {
  lang: "en" | "rw";
  onAuth: (role: "trainee" | "instructor" | "org") => void;
};

const copy = {
  en: {
    signin: "Sign in",
    register: "Register",
    role: "I am a",
    roles: { trainee: "Trainee", instructor: "Instructor", org: "Organisation" },
    method: "Sign in with",
    email: "Email address",
    phone: "Phone number",
    emailBtn: "Email",
    phoneBtn: "Phone / OTP",
    sendOtp: "Send code",
    otp: "Enter 6-digit code",
    verify: "Verify & continue",
    password: "Password",
    continue: "Continue",
    noAccount: "No account?",
    hasAccount: "Already registered?",
    name: "Full name",
    org: "Institution / Organisation name",
    instType: "Institution type",
    instTypes: ["Training body", "Employer (factory / construction)", "Hotel / Hospitality", "Transport & logistics", "Other"],
    disclaimer: "Novice is a training tool · Not a clinical medical device",
    otpSent: "Code sent to",
  },
  rw: {
    signin: "Injira",
    register: "Iyandikishe",
    role: "Ndi",
    roles: { trainee: "Umunyeshuri", instructor: "Umwarimu", org: "Umuryango" },
    method: "Injira na",
    email: "Imeyili",
    phone: "Numero ya telefoni",
    emailBtn: "Imeyili",
    phoneBtn: "Telefoni / OTP",
    sendOtp: "Ohereza kode",
    otp: "Injiza kode y'imibare 6",
    verify: "Emeza & komeza",
    password: "Ijambo ry'ibanga",
    continue: "Komeza",
    noAccount: "Nta konti?",
    hasAccount: "Usanzwe ufite konti?",
    name: "Amazina yuzuye",
    org: "Izina ry'ikigo / umuryango",
    instType: "Ubwoko bw'ikigo",
    instTypes: ["Ikigo cy'amahugurwa", "Umukoresha (ikariso / ubwubatsi)", "Hoteri / Ubushobozi bw'inkeragutabara", "Gutwara & logistike", "Ibindi"],
    disclaimer: "Novice ni igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
    otpSent: "Kode yoherejwe ku",
  },
};

type Role = "trainee" | "instructor" | "org";
type Method = "email" | "phone";
type Mode = "signin" | "register";

export default function Auth({ lang, onAuth }: Props) {
  const tr = copy[lang];
  const [mode, setMode] = useState<Mode>("signin");
  const [role, setRole] = useState<Role>("trainee");
  const [method, setMethod] = useState<Method>("email");
  const [step, setStep] = useState<"form" | "otp" | "register-detail">("form");
  const [emailVal, setEmailVal] = useState("");
  const [phoneVal, setPhoneVal] = useState("");
  const [otpVal, setOtpVal] = useState("");
  const [nameVal, setNameVal] = useState("");
  const [orgVal, setOrgVal] = useState("");
  const [instType, setInstType] = useState(0);

  const rolesArr: { key: Role; label: string; icon: string }[] = [
    { key: "trainee", label: tr.roles.trainee, icon: "🧑‍🏭" },
    { key: "instructor", label: tr.roles.instructor, icon: "🧑‍🏫" },
    { key: "org", label: tr.roles.org, icon: "🏢" },
  ];

  function handleSend() {
    if (mode === "register" && step === "form") {
      if (method === "phone") { setStep("otp"); return; }
      setStep("register-detail");
      return;
    }
    if (method === "phone") { setStep("otp"); return; }
    onAuth(role);
  }

  function handleVerify() {
    if (mode === "register") { setStep("register-detail"); return; }
    onAuth(role);
  }

  function handleRegisterComplete() {
    onAuth(role);
  }

  return (
    <div className="min-h-screen pt-14 flex items-center justify-center px-4 py-12"
      style={{ background: "var(--background)" }}>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center gap-2 justify-center mb-10">
          <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <HeartIcon />
          </div>
          <span className="font-display font-800 text-xl tracking-wider" style={{ color: "var(--foreground)" }}>NOVICE</span>
        </div>

        <div className="rounded-2xl border p-6 md:p-8 shadow-sm"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>

          {/* Mode toggle */}
          <div className="flex rounded-xl overflow-hidden border mb-8" style={{ borderColor: "var(--border)" }}>
            {(["signin", "register"] as Mode[]).map((m) => (
              <button key={m} onClick={() => { setMode(m); setStep("form"); }}
                className="flex-1 py-2.5 text-sm font-medium font-display transition-all"
                style={{
                  background: mode === m ? "var(--primary)" : "transparent",
                  color: mode === m ? "var(--primary-foreground)" : "var(--muted-foreground)",
                }}>
                {m === "signin" ? tr.signin : tr.register}
              </button>
            ))}
          </div>

          {/* Role picker */}
          <div className="mb-6">
            <p className="text-xs font-mono uppercase tracking-widest mb-3" style={{ color: "var(--muted-foreground)" }}>{tr.role}</p>
            <div className="grid grid-cols-3 gap-2">
              {rolesArr.map((r) => (
                <button key={r.key} onClick={() => setRole(r.key)}
                  className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-center transition-all"
                  style={{
                    background: role === r.key ? "var(--secondary)" : "transparent",
                    borderColor: role === r.key ? "var(--primary)" : "var(--border)",
                    color: role === r.key ? "var(--primary)" : "var(--muted-foreground)",
                  }}>
                  <span className="text-xl">{r.icon}</span>
                  <span className="text-xs font-medium">{r.label}</span>
                </button>
              ))}
            </div>
          </div>

          {step === "form" && (
            <>
              {/* Method toggle */}
              <div className="flex gap-2 mb-5">
                {(["email", "phone"] as Method[]).map((m) => (
                  <button key={m} onClick={() => setMethod(m)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg border text-sm font-medium transition-all"
                    style={{
                      background: method === m ? "var(--secondary)" : "transparent",
                      borderColor: method === m ? "var(--primary)" : "var(--border)",
                      color: method === m ? "var(--primary)" : "var(--muted-foreground)",
                    }}>
                    {m === "email" ? <EmailIcon /> : <PhoneIcon />}
                    {m === "email" ? tr.emailBtn : tr.phoneBtn}
                  </button>
                ))}
              </div>

              {method === "email" ? (
                <>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.email}</label>
                  <input type="email" value={emailVal} onChange={(e) => setEmailVal(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border px-4 py-3 text-sm mb-4 outline-none transition-colors"
                    style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }} />
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.password}</label>
                  <input type="password" placeholder="••••••••"
                    className="w-full rounded-xl border px-4 py-3 text-sm mb-6 outline-none"
                    style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }} />
                </>
              ) : (
                <>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.phone}</label>
                  <div className="flex gap-2 mb-6">
                    <div className="flex items-center px-3 rounded-xl border text-sm font-mono" style={{ background: "var(--muted)", borderColor: "var(--border)", color: "var(--muted-foreground)" }}>
                      +250
                    </div>
                    <input type="tel" value={phoneVal} onChange={(e) => setPhoneVal(e.target.value)}
                      placeholder="078 000 0000"
                      className="flex-1 rounded-xl border px-4 py-3 text-sm outline-none"
                      style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }} />
                  </div>
                </>
              )}

              <button onClick={handleSend}
                className="w-full py-3.5 rounded-xl font-display font-600 text-base transition-all hover:opacity-90"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                {method === "phone" ? tr.sendOtp : (mode === "register" ? tr.continue : tr.signin)}
              </button>
            </>
          )}

          {step === "otp" && (
            <>
              <div className="mb-6 p-3 rounded-xl text-sm" style={{ background: "var(--secondary)", color: "var(--secondary-foreground)" }}>
                {tr.otpSent} <strong>+250 {phoneVal}</strong>
              </div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.otp}</label>
              <input type="text" value={otpVal} onChange={(e) => setOtpVal(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000" maxLength={6}
                className="w-full rounded-xl border px-4 py-3 text-center text-xl font-mono tracking-widest mb-6 outline-none"
                style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)", letterSpacing: "0.5em" }} />
              <button onClick={handleVerify}
                className="w-full py-3.5 rounded-xl font-display font-600 text-base transition-all hover:opacity-90"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                {tr.verify}
              </button>
            </>
          )}

          {step === "register-detail" && (
            <>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.name}</label>
              <input type="text" value={nameVal} onChange={(e) => setNameVal(e.target.value)}
                placeholder={lang === "en" ? "e.g. Uwimana Jean" : "urug. Uwimana Jean"}
                className="w-full rounded-xl border px-4 py-3 text-sm mb-4 outline-none"
                style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }} />

              {role === "org" && (
                <>
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.org}</label>
                  <input type="text" value={orgVal} onChange={(e) => setOrgVal(e.target.value)}
                    placeholder={lang === "en" ? "e.g. Rwanda Construction Ltd" : "urug. Rwanda Construction Ltd"}
                    className="w-full rounded-xl border px-4 py-3 text-sm mb-4 outline-none"
                    style={{ background: "var(--background)", borderColor: "var(--border)", color: "var(--foreground)" }} />
                  <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--muted-foreground)" }}>{tr.instType}</label>
                  <div className="flex flex-col gap-2 mb-6">
                    {tr.instTypes.map((t, i) => (
                      <button key={i} onClick={() => setInstType(i)}
                        className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-sm text-left transition-all"
                        style={{
                          background: instType === i ? "var(--secondary)" : "transparent",
                          borderColor: instType === i ? "var(--primary)" : "var(--border)",
                          color: instType === i ? "var(--foreground)" : "var(--muted-foreground)",
                        }}>
                        <div className="w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                          style={{ borderColor: instType === i ? "var(--primary)" : "var(--border)" }}>
                          {instType === i && <div className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--primary)" }} />}
                        </div>
                        {t}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {role !== "org" && <div className="mb-6" />}

              <button onClick={handleRegisterComplete}
                className="w-full py-3.5 rounded-xl font-display font-600 text-base transition-all hover:opacity-90"
                style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}>
                {tr.continue}
              </button>
            </>
          )}

          {step === "form" && (
            <div className="mt-5 text-center text-sm" style={{ color: "var(--muted-foreground)" }}>
              {mode === "signin" ? tr.noAccount : tr.hasAccount}{" "}
              <button onClick={() => { setMode(mode === "signin" ? "register" : "signin"); setStep("form"); }}
                className="font-medium" style={{ color: "var(--primary)" }}>
                {mode === "signin" ? tr.register : tr.signin}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-xs mt-6" style={{ color: "var(--muted-foreground)" }}>{tr.disclaimer}</p>
      </div>
    </div>
  );
}

function HeartIcon() {
  return (
    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 10.8a19.79 19.79 0 01-3.07-8.67A2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 7.91a16 16 0 006.09 6.09l1.27-.82a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" />
    </svg>
  );
}
