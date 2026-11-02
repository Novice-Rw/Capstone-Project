import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import App from "./App"
import { AuthProvider } from "./lib/auth"
import SignIn from "./routes/SignIn"
import AcceptInvite from "./routes/AcceptInvite"
import TraineeHub from "./routes/TraineeHub"
import AppShell, { RequireAuth } from "./routes/AppShell"
import "./index.css"

/**
 * The marketing site and the signed-in product share one deployment and one
 * bundle. The CPR session itself still runs in the Flutter app at /app/,
 * which Vercel serves from the same origin — see vercel.json.
 */
function NotBuiltYet({ title, note }: { title: string; note: string }) {
  return (
    <AppShell>
      <h1 className="app-h1">{title}</h1>
      <p className="app-muted">{note}</p>
    </AppShell>
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignIn initialMode="signup" />} />
          <Route path="/accept" element={<AcceptInvite />} />
          <Route
            path="/hub"
            element={
              <RequireAuth>
                <TraineeHub />
              </RequireAuth>
            }
          />
          <Route
            path="/team"
            element={
              <RequireAuth>
                <NotBuiltYet
                  title="Team"
                  note="The roster, live competence and who is expiring. Being built next."
                />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <NotBuiltYet
                  title="Admin"
                  note="Cross-tenant overview, organisations awaiting verification, plans and trials. Being built next."
                />
              </RequireAuth>
            }
          />
          {/* Unknown paths belong to the marketing site, not a 404 page. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
