import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowDownUp, ArrowUpRight, Building2, CalendarClock, Check, Clock3, MoreHorizontal, Plus, RefreshCw, ShieldAlert, X } from "lucide-react";
import { apiRequest, type GymSummary, type Session } from "../lib/api";

interface SuperAdminPageProps { session: Session }

export function SuperAdminPage({ session }: SuperAdminPageProps) {
  const [gyms, setGyms] = useState<GymSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [filter, setFilter] = useState("TODOS");

  const loadGyms = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setGyms(await apiRequest<GymSummary[]>("/api/admin/gyms", session)); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los gimnasios"); }
    finally { setLoading(false); }
  }, [session]);

  useEffect(() => { void loadGyms(); }, [loadGyms]);

  async function patchGym(id: string, body: Record<string, unknown>, success: string) {
    setBusyId(id);
    setNotice("");
    try {
      await apiRequest(`/api/admin/gyms/${id}`, session, { method: "PATCH", body: JSON.stringify(body) });
      setNotice(success);
      await loadGyms();
    } catch (patchError) { setError(patchError instanceof Error ? patchError.message : "No se pudo actualizar el gimnasio"); }
    finally { setBusyId(""); }
  }

  const activeCount = gyms.filter((gym) => gym.subscriptionStatus === "ACTIVE").length;
  const trialCount = gyms.filter((gym) => gym.subscriptionStatus === "FREE_TRIAL").length;
  const suspendedCount = gyms.filter((gym) => gym.subscriptionStatus === "SUSPENDED").length;
  const visibleGyms = gyms.filter((gym) => filter === "TODOS" || gym.subscriptionStatus === filter);

  return <div className="page-content">
    <header className="page-header"><div><span className="eyebrow">Control de plataforma</span><h1>Gimnasios</h1><p>Administrá planes, períodos de prueba y acceso de cada cuenta.</p></div><div className="header-actions"><span className="live-indicator"><span /> Plataforma activa</span><button className="button button-quiet" type="button" onClick={() => void loadGyms()}><RefreshCw size={16} /> Actualizar</button></div></header>
    <section className="metric-grid metric-grid-admin">
      <MetricCard icon={<Building2 size={19} />} label="Gimnasios registrados" value={gyms.length} note="Cuentas en la plataforma" tone="lime" />
      <MetricCard icon={<Check size={19} />} label="Activos" value={activeCount} note="Con acceso habilitado" tone="green" />
      <MetricCard icon={<CalendarClock size={19} />} label="En período de prueba" value={trialCount} note="Free trial vigente" tone="blue" />
      <MetricCard icon={<ShieldAlert size={19} />} label="Suspendidos" value={suspendedCount} note="Acceso restringido" tone="red" />
    </section>
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Cuentas B2B</span><h2>Todos los gimnasios <span className="count-pill">{gyms.length}</span></h2></div><div className="table-tools"><label className="select-wrap"><ArrowDownUp size={14} /><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrar gimnasios"><option value="TODOS">Todos los estados</option><option value="FREE_TRIAL">Free trial</option><option value="ACTIVE">Activos</option><option value="SUSPENDED">Suspendidos</option></select></label></div></div>
      {error && <div className="inline-alert alert-error">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
      {notice && <div className="inline-alert alert-success">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar"><X size={15} /></button></div>}
      <div className="table-frame"><table className="data-table admin-table">
        <thead><tr><th>Gimnasio</th><th>Estado SaaS</th><th>Plan</th><th>Vigencia</th><th>Acciones</th></tr></thead>
        <tbody>{loading ? <tr><td className="table-message" colSpan={5}>Cargando gimnasios…</td></tr> : visibleGyms.length === 0 ? <tr><td className="table-message" colSpan={5}>No hay gimnasios para este filtro.</td></tr> : visibleGyms.map((gym) => <tr key={gym.id}>
          <td><div className="gym-cell"><span className="gym-avatar"><Building2 size={17} /></span><span><strong>{gym.name}</strong><small>{gym.address || gym.slug}</small></span></div></td>
          <td><StatusBadge status={gym.subscriptionStatus} /></td>
          <td><select className="plan-select" aria-label={`Cambiar plan de ${gym.name}`} value={gym.subscriptionPlan} disabled={busyId === gym.id} onChange={(event) => void patchGym(gym.id, { subscriptionPlan: event.target.value }, `Plan actualizado para ${gym.name}.`)}><option value="FREE_TRIAL">Free trial</option><option value="BASICO">Básico</option><option value="PRO">Pro</option><option value="FULL">Full</option></select></td>
          <td><div className={`days-cell ${gym.daysRemaining <= 5 ? "days-warning" : ""}`}><strong>{gym.daysRemaining}</strong><span>días restantes</span></div></td>
          <td><div className="row-actions">
            <button className="button button-small button-quiet" type="button" disabled={busyId === gym.id} onClick={() => void patchGym(gym.id, { extendDays: 30 }, `Se agregaron 30 días a ${gym.name}.`)}><Plus size={14} /> 30 días</button>
            <button className={`button button-small ${gym.subscriptionStatus === "SUSPENDED" ? "button-restore" : "button-suspend"}`} type="button" disabled={busyId === gym.id} onClick={() => void patchGym(gym.id, { status: gym.subscriptionStatus === "SUSPENDED" ? gym.subscriptionPlan === "FREE_TRIAL" ? "FREE_TRIAL" : "ACTIVE" : "SUSPENDED" }, gym.subscriptionStatus === "SUSPENDED" ? `${gym.name} reactivado.` : `${gym.name} suspendido.`)}>{gym.subscriptionStatus === "SUSPENDED" ? <><Check size={14} /> Reactivar</> : <><ShieldAlert size={14} /> Suspender</>}</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>
      <div className="table-footer"><span>La gestión de suscripciones SaaS es manual en esta etapa.</span><span><MoreHorizontal size={15} /> {visibleGyms.length} resultados</span></div>
    </section>
    <div className="admin-footnote"><Clock3 size={15} /> Los días restantes se calculan sobre la fecha de fin del período configurado.</div>
  </div>;
}

function MetricCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: number; note: string; tone: string }) {
  return <article className="metric-card"><span className={`metric-icon tone-${tone}`}>{icon}</span><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div><ArrowUpRight className="metric-arrow" size={16} /></article>;
}

function StatusBadge({ status }: { status: GymSummary["subscriptionStatus"] }) {
  const labels = { FREE_TRIAL: "Free trial", ACTIVE: "Activo", SUSPENDED: "Suspendido", EXPIRED: "Vencido" };
  return <span className={`status-badge status-${status.toLowerCase()}`}><i />{labels[status]}</span>;
}