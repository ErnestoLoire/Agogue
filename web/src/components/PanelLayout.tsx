import { Activity, ArrowUpRight, CreditCard, Dumbbell, LogOut, Users, WalletCards } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import type { AuthUser } from "../lib/api";
import { clearSession } from "../lib/session";

interface PanelLayoutProps { user: AuthUser; onLogout: () => void }

export function PanelLayout({ user, onLogout }: PanelLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = user.role === "SUPER_ADMIN";
  function logout() {
    clearSession();
    onLogout();
    navigate("/login", { replace: true });
  }
  function dashboardSectionClass(hash: string): string {
    const active = location.pathname === "/dashboard" && location.hash === hash;
    return `nav-item ${active ? "active" : ""}`;
  }
  const dashboardHomeActive = location.pathname === "/dashboard" && !location.hash;

  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/" className="brand-lockup" aria-label="AGOGUÉ inicio"><span className="brand-mark"><Dumbbell size={21} /></span><span>agog<span className="brand-accent">ué</span></span></NavLink>
      <div className="sidebar-label">Espacio de trabajo</div>
      <nav className="side-nav">
        {isAdmin ? <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Activity size={18} /><span>Gimnasios</span></NavLink> : <>
          <NavLink to="/dashboard" className={`nav-item ${dashboardHomeActive ? "active" : ""}`}><Activity size={18} /><span>Resumen</span></NavLink>
          <NavLink to="/dashboard#socios" className={dashboardSectionClass("#socios")}><Users size={18} /><span>Socios</span></NavLink>
          <NavLink to="/dashboard#planes" className={dashboardSectionClass("#planes")}><WalletCards size={18} /><span>Planes</span></NavLink>
          {user.role === "PROPIETARIO" && <NavLink to="/dashboard#pagos" className={dashboardSectionClass("#pagos")}><CreditCard size={18} /><span>Cobros</span></NavLink>}
          {user.role === "PROPIETARIO" && <NavLink to="/subscription" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><CreditCard size={18} /><span>Suscripción SaaS</span></NavLink>}
          <NavLink to="/routines" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Dumbbell size={18} /><span>Rutinas</span></NavLink>
          {user.role === "PROPIETARIO" && <NavLink to="/trainers" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Users size={18} /><span>Entrenadores</span></NavLink>}
          <NavLink to="/salon" onClick={() => { void document.documentElement.requestFullscreen?.().catch(() => undefined); }} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}><Dumbbell size={18} /><span>Modo Salón</span></NavLink>
        </>}
      </nav>
      <div className="sidebar-bottom">
        <div className="workspace-chip"><span className="workspace-dot" /><span>{isAdmin ? "Operaciones SaaS" : "Iron Gym Demo"}</span><ArrowUpRight size={14} /></div>
        <div className="profile-row"><span className="avatar">{user.firstName.slice(0, 1)}{user.lastName.slice(0, 1)}</span><span className="profile-copy"><strong>{user.firstName} {user.lastName}</strong><small>{roleLabel(user.role)}</small></span><button type="button" className="icon-button" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={logout}><LogOut size={17} /></button></div>
      </div>
    </aside>
    <main className="main-area"><Outlet /></main>
  </div>;
}

function roleLabel(role: AuthUser["role"]): string {
  return { SUPER_ADMIN: "Super administrador", PROPIETARIO: "Propietario", ENTRENADOR: "Entrenador", SOCIO: "Socio" }[role];
}