import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MailPlus, RefreshCw, ShieldCheck, UserRound, X } from "lucide-react";
import { apiRequest, type Session, type TrainerSummary } from "../lib/api";

export function TrainerManagementPage({ session }: { session: Session }) {
  const [trainers, setTrainers] = useState<TrainerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTrainers = useCallback(async () => {
    setLoading(true);
    try { setTrainers(await apiRequest<TrainerSummary[]>("/api/trainers", session)); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el equipo"); }
    finally { setLoading(false); }
  }, [session]);

  useEffect(() => { void loadTrainers(); }, [loadTrainers]);

  async function addTrainer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/trainers", session, {
        method: "POST",
        body: JSON.stringify({ email: formData.get("email"), firstName: formData.get("firstName"), lastName: formData.get("lastName") }),
      });
      event.currentTarget.reset();
      setNotice("Invitación enviada. El entrenador podrá activar su acceso desde el correo.");
      await loadTrainers();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudo invitar al entrenador"); }
    finally { setSaving(false); }
  }

  return <div className="page-content">
    <header className="page-header"><div><span className="eyebrow">Equipo del gimnasio</span><h1>Entrenadores</h1><p>Invitá a tu equipo para que gestione rutinas y cobros junto a vos.</p></div><button className="button button-quiet" type="button" onClick={() => void loadTrainers()}><RefreshCw size={15} /> Actualizar</button></header>
    {error && <div className="inline-alert alert-error">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
    {notice && <div className="inline-alert alert-success">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar"><X size={15} /></button></div>}
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Nuevo acceso</span><h2>Invitar entrenador</h2></div></div>
      <form className="trainer-form" onSubmit={(event) => void addTrainer(event)}>
        <label>Nombre<input name="firstName" autoComplete="given-name" required maxLength={80} placeholder="Lucía" /></label>
        <label>Apellido<input name="lastName" autoComplete="family-name" required maxLength={80} placeholder="Díaz" /></label>
        <label>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="entrenador@gimnasio.com" /></label>
        <button className="button button-primary" type="submit" disabled={saving}><MailPlus size={16} />{saving ? "Enviando…" : "Enviar invitación"}</button>
      </form>
      <div className="trainer-permissions"><ShieldCheck size={16} /><span>El acceso queda ligado a este gimnasio. Entrenadores pueden crear y asignar rutinas, consultar socios y registrar cobros en efectivo.</span></div>
    </section>
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Accesos del gimnasio</span><h2>Equipo actual <span className="count-pill">{trainers.length}</span></h2></div></div>
      <div className="table-frame"><table className="data-table"><thead><tr><th>Entrenador</th><th>Correo</th><th>Estado</th><th>Desde</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={4} className="table-message">Cargando equipo…</td></tr> : trainers.length === 0 ? <tr><td colSpan={4} className="table-message">Todavía no hay entrenadores invitados.</td></tr> : trainers.map((trainer) => <tr key={trainer.id}>
          <td><div className="person-cell"><span className="person-avatar"><UserRound size={15} /></span><span><strong>{trainer.firstName} {trainer.lastName}</strong></span></div></td>
          <td>{trainer.email}</td><td><span className={`member-state ${trainer.isActive ? "state-active" : "state-overdue"}`}><i />{trainer.isActive ? "Activo" : "Desactivado"}</span></td>
          <td>{new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(trainer.createdAt))}</td>
        </tr>)}
      </tbody></table></div>
    </section>
  </div>;
}