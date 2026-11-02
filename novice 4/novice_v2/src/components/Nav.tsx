import { useState } from "react";

type NavProps = {
  page: string;
  role: string | null;
  lang: "en" | "rw";
  dark: boolean;
  onNav: (page: string) => void;
  onLang: () => void;
  onDark: () => void;
  onSignOut: () => void;
};

const t = {
  en: {
    signout: "Sign out",
    dashboard: "Dashboard",
    courses: "Courses",
    retention: "Retention",
    disclaimer: "Training tool · Not a clinical device",
  },
  rw: {
    signout: "Sohoka",
    dashboard: "Ikibaho",
    courses: "Amasomo",
    retention: "Kugumana ubushobozi",
    disclaimer: "Igikoresho cy'amahugurwa · Si igikoresho cy'ubuvuzi",
  },
};

export default function Nav({ page, role, lang, dark, onNav, onLang, onDark, onSignOut }: NavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const tr = t[lang];
  const isAuthed = role !== null && page !== "landing" && page !== "auth";

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-4 md:px-8 border-b"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <button onClick={() => onNav(isAuthed ? (role === "trainee" ? "trainee-dashboard" : role === "instructor" ? "instructor-dashboard" : "org-dashboard") : "landing")}
        className="flex items-center gap-2 mr-auto">
        <div className="w-7 h-7 rounded-full flex items-center justify-center"
          style={{ background: "var(--primary)" }}>
          <HeartIcon className="w-4 h-4" style={{ color: "var(--primary-foreground)" }} />
        </div>
        <span className="font-display font-700 text-base tracking-wider" style={{ color: "var(--foreground)" }}>NOVICE</span>
      </button>

      {isAuthed && (
        <div className="hidden md:flex items-center gap-6 text-sm font-medium" style={{ color: "var(--muted-foreground)" }}>
          <button onClick={() => onNav(role === "trainee" ? "trainee-dashboard" : role === "instructor" ? "instructor-dashboard" : "org-dashboard")}
            className="hover:text-foreground transition-colors" style={{ color: page.includes("dashboard") ? "var(--primary)" : undefined }}>
            {tr.dashboard}
          </button>
          <button onClick={() => onNav("courses")} className="hover:text-foreground transition-colors"
            style={{ color: page === "courses" ? "var(--primary)" : undefined }}>
            {tr.courses}
          </button>
          {(role === "instructor" || role === "org") && (
            <button onClick={() => onNav("retention")} className="hover:text-foreground transition-colors"
              style={{ color: page === "retention" ? "var(--primary)" : undefined }}>
              {tr.retention}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 ml-4">
        <button onClick={onLang} className="text-xs font-mono px-2 py-1 rounded border transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--muted-foreground)", background: "var(--muted)" }}>
          {lang === "en" ? "RW" : "EN"}
        </button>
        <button onClick={onDark} className="w-8 h-8 rounded flex items-center justify-center transition-colors"
          style={{ color: "var(--muted-foreground)", background: "var(--muted)" }}>
          {dark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
        </button>
        {isAuthed && (
          <>
            <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden w-8 h-8 rounded flex items-center justify-center"
              style={{ color: "var(--muted-foreground)", background: "var(--muted)" }}>
              <MenuIcon className="w-4 h-4" />
            </button>
            <button onClick={onSignOut} className="hidden md:flex text-xs font-medium px-3 py-1.5 rounded transition-colors"
              style={{ background: "var(--secondary)", color: "var(--secondary-foreground)" }}>
              {tr.signout}
            </button>
          </>
        )}
      </div>

      {menuOpen && isAuthed && (
        <div className="absolute top-14 left-0 right-0 border-b p-4 flex flex-col gap-3"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <button onClick={() => { onNav(role === "trainee" ? "trainee-dashboard" : role === "instructor" ? "instructor-dashboard" : "org-dashboard"); setMenuOpen(false); }}
            className="text-left text-sm font-medium" style={{ color: "var(--foreground)" }}>{tr.dashboard}</button>
          <button onClick={() => { onNav("courses"); setMenuOpen(false); }}
            className="text-left text-sm font-medium" style={{ color: "var(--foreground)" }}>{tr.courses}</button>
          {(role === "instructor" || role === "org") && (
            <button onClick={() => { onNav("retention"); setMenuOpen(false); }}
              className="text-left text-sm font-medium" style={{ color: "var(--foreground)" }}>{tr.retention}</button>
          )}
          <button onClick={onSignOut} className="text-left text-sm font-medium" style={{ color: "var(--muted-foreground)" }}>{tr.signout}</button>
        </div>
      )}
    </nav>
  );
}

function HeartIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 21.593c-.525-.47-7.5-6.62-7.5-10.593 0-3.038 2.462-5.5 5.5-5.5 1.664 0 3.156.79 4 2.008C14.844 6.29 16.336 5.5 18 5.5c3.038 0 5.5 2.462 5.5 5.5 0 3.973-6.975 10.123-7.5 10.593l-2 1.407-2-1.407z" />
      <path d="M12 6.5c0 0-1-2-3.5-2C5.686 4.5 4 6.186 4 8.5 4 12 12 19.5 12 19.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}

function SunIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}
