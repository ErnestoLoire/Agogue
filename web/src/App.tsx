import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { PanelLayout } from "./components/PanelLayout";
import type { Session, UserRole } from "./lib/api";
import { getStoredSession, storeSession } from "./lib/session";
import { LoginPage } from "./pages/LoginPage";
import { OwnerDashboard } from "./pages/OwnerDashboard";
import { OwnerSaasSubscriptionPage } from "./pages/OwnerSaasSubscriptionPage";
import { RegisterOwnerPage } from "./pages/RegisterOwnerPage";
import { SalonPlaceholder } from "./pages/SalonPlaceholder";
import { SuperAdminPage } from "./pages/SuperAdminPage";
import { RoutinesPage } from "./pages/RoutinesPage";
import { TrainerManagementPage } from "./pages/TrainerManagementPage";

const salonLockKey = "agogue.salonActive";

function roleHome(role: UserRole): string {
  return role === "SUPER_ADMIN" ? "/admin" : "/dashboard";
}

function homeFor(session: Session): string {
  return localStorage.getItem(salonLockKey) === "true" ? "/salon" : roleHome(session.user.role);
}

function canManageGym(role: UserRole): boolean {
  return role === "PROPIETARIO" || role === "ENTRENADOR";
}

function AppRoutes() {
  const [session, setSession] = useState<Session | null>(() => getStoredSession());

  function authenticate(nextSession: Session) {
    storeSession(nextSession);
    setSession(nextSession);
  }

  function logout() { setSession(null); }

  return <Routes>
    <Route path="/login" element={session ? <Navigate to={homeFor(session)} replace /> : <LoginPage onAuthenticated={authenticate} />} />
    <Route path="/register" element={session ? <Navigate to={homeFor(session)} replace /> : <RegisterOwnerPage onAuthenticated={authenticate} />} />
    <Route path="/salon" element={session && canManageGym(session.user.role) ? <SalonPlaceholder session={session} onExited={() => setSession({ ...session })} /> : <Navigate to={session ? roleHome(session.user.role) : "/login"} replace />} />
    <Route element={session && localStorage.getItem(salonLockKey) !== "true" ? <PanelLayout user={session.user} onLogout={logout} /> : <Navigate to={session ? "/salon" : "/login"} replace />}>
      <Route path="/admin" element={session?.user.role === "SUPER_ADMIN" ? <SuperAdminPage session={session} /> : <Navigate to={roleHome(session?.user.role ?? "SOCIO")} replace />} />
      <Route path="/dashboard" element={session && canManageGym(session.user.role) ? <OwnerDashboard session={session} /> : <Navigate to={roleHome(session?.user.role ?? "SOCIO")} replace />} />
      <Route path="/subscription" element={session?.user.role === "PROPIETARIO" ? <OwnerSaasSubscriptionPage session={session} /> : <Navigate to={roleHome(session?.user.role ?? "SOCIO")} replace />} />
      <Route path="/routines" element={session && canManageGym(session.user.role) ? <RoutinesPage session={session} /> : <Navigate to={roleHome(session?.user.role ?? "SOCIO")} replace />} />
      <Route path="/trainers" element={session?.user.role === "PROPIETARIO" ? <TrainerManagementPage session={session} /> : <Navigate to={roleHome(session?.user.role ?? "SOCIO")} replace />} />
    </Route>
    <Route path="/" element={<Navigate to={session ? homeFor(session) : "/login"} replace />} />
    <Route path="*" element={<Navigate to={session ? homeFor(session) : "/login"} replace />} />
  </Routes>;
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
