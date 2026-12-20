import { useState, type FormEvent } from "react";
import { ArrowRight, Dumbbell, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, type Session, type UserRole } from "../lib/api";

interface LoginPageProps { onAuthenticated: (session: Session) => void }

const demoUsers: Array<{ label: string; email: string; role: UserRole }> = [
  { label: "Super Admin", email: "admin@agogue.local", role: "SUPER_ADMIN" },
  { label: "Propietario", email: "propietario@iron-gym.local", role: "PROPIETARIO" },
  { label: "Entrenador", email: "entrenador@iron-gym.local", role: "ENTRENADOR" },
];
const devAuthEnabled = import.meta.env.VITE_DEV_AUTH_ENABLED === "true";

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(loginEmail: string, loginPassword?: string) {
    setError("");
    setBusy(true);
    try {
      const session = await apiRequest<Session>(devAuthEnabled ? "/api/auth/dev-login" : "/api/auth/login", undefined, {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, ...(loginPassword ? { password: loginPassword } : {}) }),
      });
      onAuthenticated(session);
    } catch (loginError) { setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión"); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void signIn(email, password);
  }

  return <main className="login-screen">
    <section className="login-visual">
      <div className="login-visual-top"><a className="brand-lockup brand-lockup-light" href="/login"><span className="brand-mark"><Dumbbell size={21} /></span><span>agog<span className="brand-accent">ué</span></span></a><span className="version-tag"><span /> Panel de gestión</span></div>
      <div className="visual-content"><div className="visual-kicker"><Sparkles size={15} /> Gimnasios en movimiento</div><h1>Tu gimnasio,<br /><em>en su mejor</em><br />ritmo.</h1><p>Socios, rutinas y gestión diaria conectados en un solo lugar.</p><div className="visual-stats"><div><strong>01</strong><span>Un espacio<br />para todo</span></div><div><strong>24/7</strong><span>Tu operación<br />siempre visible</span></div></div></div>
      <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" /><div className="visual-caption"><ShieldCheck size={15} /> Acceso seguro por rol</div>
    </section>
    <section className="login-form-side"><div className="login-form-wrap">
      <div className="mobile-brand brand-lockup"><span className="brand-mark"><Dumbbell size={21} /></span><span>agog<span className="brand-accent">ué</span></span></div>
      <div className="form-heading"><span className="eyebrow">Bienvenido de vuelta</span><h2>Ingresar al panel</h2><p>Usá tu correo y contraseña para continuar.</p></div>
      <form onSubmit={submit} className="login-form"><label htmlFor="email">Correo electrónico</label><input id="email" type="email" autoComplete="username" placeholder="nombre@gimnasio.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
        {!devAuthEnabled && <><label htmlFor="password">Contraseña</label><input id="password" type="password" autoComplete="current-password" placeholder="Ingresá tu contraseña" value={password} onChange={(event) => setPassword(event.target.value)} required /></>}
        {error && <div className="form-error" role="alert">{error}</div>}<button className="button button-primary login-submit" type="submit" disabled={busy}>{busy ? "Ingresando…" : devAuthEnabled ? "Ingresar con correo" : "Ingresar"}<ArrowRight size={17} /></button>
      </form>
      <div className="login-register">¿Tenés un gimnasio? <Link to="/register">Registrar mi gimnasio</Link></div>
      {devAuthEnabled && <div className="demo-login"><div className="demo-divider"><span>o probá un perfil demo</span></div><div className="demo-buttons">{demoUsers.map((demo) => <button key={demo.email} type="button" disabled={busy} onClick={() => void signIn(demo.email)}><span className={`demo-role-dot role-${demo.role.toLowerCase()}`} />{demo.label}<ArrowRight size={14} /></button>)}</div><p className="dev-note">Modo de desarrollo: solo disponible con <code>DEV_AUTH_ENABLED=true</code> en el backend.</p></div>}
      <div className="login-foot">© 2026 AGOGUÉ <span>•</span> Gestión simple, entrenamiento mejor.</div>
    </div></section>
  </main>;
}