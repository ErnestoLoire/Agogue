import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Dumbbell } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, type Session } from "../lib/api";

interface RegisterOwnerPageProps { onAuthenticated: (session: Session) => void }
interface RegistrationResult {
  accessToken: string | null;
  emailConfirmationRequired: boolean;
  user: Session["user"];
  gym: { name: string; trialEndsAt: string };
}

export function RegisterOwnerPage({ onAuthenticated }: RegisterOwnerPageProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<RegistrationResult>("/api/auth/register/owner", undefined, {
        method: "POST",
        body: JSON.stringify({
          firstName: formData.get("firstName"),
          lastName: formData.get("lastName"),
          email: formData.get("email"),
          password: formData.get("password"),
          gymName: formData.get("gymName"),
          address: formData.get("address"),
          logoUrl: formData.get("logoUrl") || undefined,
          color: formData.get("color") || undefined,
        }),
      });
      if (result.accessToken) onAuthenticated({ accessToken: result.accessToken, user: result.user });
      else setConfirmationEmail(String(formData.get("email")));
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : "No se pudo crear la cuenta");
    } finally { setBusy(false); }
  }

  if (confirmationEmail) return <main className="register-screen"><section className="register-panel register-confirmation"><span className="register-mark"><Dumbbell size={21} /></span><span className="eyebrow">Revisá tu correo</span><h1>Tu gimnasio ya está en preparación.</h1><p>Enviamos un enlace de confirmación a <strong>{confirmationEmail}</strong>. Confirmá la cuenta y luego ingresá para continuar.</p><Link className="button button-dark" to="/login">Ir al inicio de sesión<ArrowRight size={16} /></Link></section></main>;

  return <main className="register-screen">
    <header className="register-topbar"><Link to="/login" className="back-link"><ArrowLeft size={16} /> Volver al login</Link><span className="salon-brand"><Dumbbell size={17} /> AGOGUÉ</span></header>
    <section className="register-panel">
      <span className="register-mark"><Dumbbell size={21} /></span>
      <span className="eyebrow">Tu gimnasio empieza acá</span>
      <h1>Creá tu espacio</h1>
      <p className="register-intro">Un mes de prueba para organizar tu equipo, cuotas y rutinas.</p>
      {error && <div className="inline-alert alert-error" role="alert">{error}</div>}
      <form className="register-form" onSubmit={(event) => void submit(event)}>
        <div className="register-form-heading"><span>01</span><strong>Datos del responsable</strong></div>
        <div className="register-fields two-columns"><label>Nombre<input name="firstName" autoComplete="given-name" required maxLength={80} /></label><label>Apellido<input name="lastName" autoComplete="family-name" required maxLength={80} /></label></div>
        <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="nombre@gimnasio.com" /></label>
        <label>Contraseña<input name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="Mínimo 8 caracteres" /><small>Usá mayúscula, minúscula, número y símbolo.</small></label>
        <div className="register-form-heading"><span>02</span><strong>Datos del gimnasio</strong></div>
        <label>Nombre del gimnasio<input name="gymName" required minLength={2} maxLength={120} placeholder="Iron Gym" /></label>
        <label>Dirección en texto<input name="address" required minLength={3} maxLength={240} placeholder="Av. Colón 500, Córdoba" /></label>
        <label>Logo URL (opcional)<input name="logoUrl" type="url" placeholder="https://…" /></label>
        <label className="color-field">Color identificatorio<input name="color" type="color" defaultValue="#a9ca55" /></label>
        <button className="button button-primary register-submit" type="submit" disabled={busy}>{busy ? "Creando cuenta…" : "Crear gimnasio y comenzar trial"}<ArrowRight size={17} /></button>
      </form>
      <div className="register-footer">Al crear la cuenta aceptás recibir comunicaciones necesarias para verificar el acceso.</div>
    </section>
  </main>;
}