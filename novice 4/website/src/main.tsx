import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import App from "./App"
import { AuthProvider } from "./lib/auth"
import SignIn from "./routes/SignIn"
import AcceptInvite from "./routes/AcceptInvite"
import TraineeHub from "./routes/TraineeHub"
import { RequireAuth } from "./routes/AppShell"
import TeamDashboard from "./routes/TeamDashboard"
import AdminConsole from "./routes/AdminConsole"
import RoleLanding from "./routes/RoleLanding"
import TeamPage from "./routes/TeamPage"
import StartOrganisation from "./routes/StartOrganisation"
import Readiness from "./routes/Readiness"
import DemoWorkspace from "./routes/DemoWorkspace"
import "./index.css"

/**
 * The marketing site and the signed-in product share one deployment and one
 * bundle. The CPR session itself still runs in the Flutter app at /app/,
 * which Vercel serves from the same origin — see vercel.json.
 */
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<App />} />
          {/* Marketing pages. /team belongs to the signed-in product, so the
              public team page lives at /our-team. */}
          <Route path="/our-team" element={<TeamPage />} />
          <Route path="/start-organisation" element={<StartOrganisation />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignIn initialMode="signup" />} />
          <Route path="/accept" element={<AcceptInvite />} />
          {/* Reviewer access: an anonymous session with its own sample organisation. */}
          <Route path="/try" element={<DemoWorkspace />} />
          <Route path="/readiness" element={<RequireAuth><Readiness /></RequireAuth>} />
          <Route
            path="/hub"
            element={
              <RequireAuth>
                <TraineeHub />
              </RequireAuth>
            }
          />
          <Route path="/team" element={<RequireAuth><TeamDashboard /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth><AdminConsole /></RequireAuth>} />
          {/* Sends a signed-in person to the screen their role actually uses,
              for links that cannot know it — an email, a bookmark, the shell. */}
          <Route path="/go" element={<RequireAuth><RoleLanding /></RequireAuth>} />
          {/* Unknown paths belong to the marketing site, not a 404 page. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
