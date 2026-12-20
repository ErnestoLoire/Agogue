import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Banknote, Check, CircleAlert, Clock3, Dumbbell, History, Plus, RefreshCw, UserRoundCheck, Users, WalletCards, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest, displayDate, formatMoney, type DashboardMetrics, type JoinRequestSummary, type MemberSummary, type PaymentSummary, type PlanSummary, type Session } from "../lib/api";

interface OwnerDashboardProps { session: Session }
const emptyMetrics: DashboardMetrics = { totalMembers: 0, activeMembers: 0, overdueMembers: 0, withinGracePeriod: 0 };

export function OwnerDashboard({ session }: OwnerDashboardProps) {
  const location = useLocation();
  const [metrics, setMetrics] = useState(emptyMetrics);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [cashBusyId, setCashBusyId] = useState("");
  const [assignBusyId, setAssignBusyId] = useState("");
  const [selectedPlans, setSelectedPlans] = useState<Record<string, string>>({});
  const [historyMember, setHistoryMember] = useState<MemberSummary | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentSummary[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [mpConfigured, setMpConfigured] = useState(false);
  const [paymentsMock, setPaymentsMock] = useState(false);
  const [mpWebhookUrl, setMpWebhookUrl] = useState("");
  const [mpToken, setMpToken] = useState("");
  const [savingMp, setSavingMp] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextMetrics, nextMembers, nextPlans, nextRequests, nextMpConfig] = await Promise.all([
        apiRequest<DashboardMetrics>("/api/dashboard/metrics", session),
        apiRequest<MemberSummary[]>("/api/members", session),
        apiRequest<PlanSummary[]>("/api/plans", session),
        apiRequest<JoinRequestSummary[]>("/api/join-requests", session),
        session.user.role === "PROPIETARIO"
          ? apiRequest<{ mpConfigured: boolean; paymentsMock: boolean; webhookUrl?: string }>("/api/payments/mp-config", session)
          : Promise.resolve(null),
      ]);
      setMetrics(nextMetrics);
      setMembers(nextMembers);
      setPlans(nextPlans);
      setJoinRequests(nextRequests);
      if (nextMpConfig) {
        setMpConfigured(nextMpConfig.mpConfigured);
        setPaymentsMock(nextMpConfig.paymentsMock);
        setMpWebhookUrl(nextMpConfig.webhookUrl ?? "");
      }
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el panel"); }
    finally { setLoading(false); }
  }, [session]);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  useEffect(() => {
    if (!location.hash) return;
    const targetId = location.hash.slice(1);
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [location.hash, loading]);

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSavingPlan(true);
    setError("");
    try {
      await apiRequest("/api/plans", session, { method: "POST", body: JSON.stringify({ name: formData.get("name"), price: Number(formData.get("price")), durationDays: Number(formData.get("durationDays")), gracePeriodDays: 3 }) });
      setNotice("Plan creado correctamente.");
      setShowPlanForm(false);
      await loadDashboard();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudo crear el plan"); }
    finally { setSavingPlan(false); }
  }

  async function saveMpConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mpToken.trim()) {
      setError("Pegá tu Access Token de Mercado Pago.");
      return;
    }
    setSavingMp(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/payments/mp-config", session, { method: "PUT", body: JSON.stringify({ accessToken: mpToken.trim() }) });
      setMpToken("");
      setMpConfigured(true);
      setNotice("Mercado Pago configurado para este gimnasio.");
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el token de Mercado Pago"); }
    finally { setSavingMp(false); }
  }

  async function registerCashPayment(member: MemberSummary) {
    if (!member.planName || !window.confirm(`¿Confirmás el cobro en efectivo de la membresía ${member.planName} para ${member.firstName} ${member.lastName}?`)) return;
    setCashBusyId(member.id);
    setError("");
    try {
      await apiRequest(`/api/members/${member.id}/payments/cash`, session, { method: "POST", body: JSON.stringify({}) });
      setNotice(`Cobro registrado para ${member.firstName} ${member.lastName}.`);
      await loadDashboard();
    } catch (paymentError) { setError(paymentError instanceof Error ? paymentError.message : "No se pudo registrar el cobro"); }
    finally { setCashBusyId(""); }
  }

  async function reviewJoinRequest(joinRequest: JoinRequestSummary, action: "APPROVE" | "REJECT") {
    setError("");
    try {
      await apiRequest(`/api/join-requests/${joinRequest.id}/review`, session, { method: "POST", body: JSON.stringify({ action }) });
      setNotice(action === "APPROVE" ? `${joinRequest.user.firstName} ya está vinculado al gimnasio.` : `Se rechazó la solicitud de ${joinRequest.user.firstName}.`);
      await loadDashboard();
    } catch (reviewError) { setError(reviewError instanceof Error ? reviewError.message : "No se pudo revisar la solicitud"); }
  }

  async function assignPlanAndCollect(member: MemberSummary) {
    const planId = selectedPlans[member.id];
    const plan = plans.find((item) => item.id === planId);
    if (!plan || !window.confirm(`¿Asignar ${plan.name} y registrar el primer cobro en efectivo para ${member.firstName} ${member.lastName}?`)) return;
    setAssignBusyId(member.id);
    setError("");
    try {
      await apiRequest(`/api/members/${member.id}/membership`, session, { method: "POST", body: JSON.stringify({ planId }) });
      setNotice(`${plan.name} asignado y cobrado para ${member.firstName}.`);
      await loadDashboard();
    } catch (assignError) { setError(assignError instanceof Error ? assignError.message : "No se pudo asignar el plan"); }
    finally { setAssignBusyId(""); }
  }

  async function openPaymentHistory(member: MemberSummary) {
    setHistoryLoading(true);
    setHistoryMember(member);
    try { setPaymentHistory(await apiRequest<PaymentSummary[]>(`/api/members/${member.id}/payments`, session)); }
    catch (historyError) { setError(historyError instanceof Error ? historyError.message : "No se pudo cargar el historial"); setHistoryMember(null); }
    finally { setHistoryLoading(false); }
  }

  return <div className="page-content">
    <header className="page-header owner-header"><div><span className="eyebrow">Gestión diaria</span><h1>Buen día, {session.user.firstName}</h1><p>Así está Iron Gym hoy. Acá tenés lo importante para seguir en marcha.</p></div><div className="header-actions"><span className="gym-status"><span /> Gimnasio activo</span><Link className="button button-dark" to="/salon" onClick={() => { void document.documentElement.requestFullscreen?.().catch(() => undefined); }}><Dumbbell size={16} /> Abrir Modo Salón</Link></div></header>
    {error && <div className="inline-alert alert-error"><CircleAlert size={16} />{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
    {notice && <div className="inline-alert alert-success">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar"><X size={15} /></button></div>}
    <section className="metric-grid owner-metrics">
      <article className="metric-card owner-metric-primary"><span className="metric-icon tone-lime"><Users size={19} /></span><div className="metric-copy"><span>Socios activos</span><strong>{loading ? "—" : metrics.activeMembers}</strong><small>Con membresía vigente</small></div><span className="metric-trend"><ArrowRight size={14} /></span></article>
      <article className="metric-card"><span className="metric-icon tone-red"><CircleAlert size={19} /></span><div className="metric-copy"><span>Cuotas vencidas</span><strong>{loading ? "—" : metrics.overdueMembers}</strong><small>{metrics.withinGracePeriod} dentro del período de gracia</small></div></article>
      <article className="metric-card"><span className="metric-icon tone-blue"><WalletCards size={19} /></span><div className="metric-copy"><span>Planes disponibles</span><strong>{loading ? "—" : plans.length}</strong><small>Cuotas configuradas</small></div></article>
    </section>
    <section className="content-section join-requests-section">
      <div className="section-heading"><div><span className="eyebrow">Nuevos vínculos</span><h2>Solicitudes pendientes <span className="count-pill">{joinRequests.length}</span></h2></div></div>
      {joinRequests.length > 0 ? <div className="join-request-list">{joinRequests.map((joinRequest) => <article className="join-request-row" key={joinRequest.id}>
        <span className="join-request-avatar"><UserRoundCheck size={18} /></span><span className="join-request-person"><strong>{joinRequest.user.firstName} {joinRequest.user.lastName}</strong><small>{joinRequest.user.email}</small></span><span className="join-request-date">Solicitó el {displayDate(joinRequest.requestedAt)}</span>
        <span className="join-request-actions"><button className="button button-small button-quiet" type="button" onClick={() => void reviewJoinRequest(joinRequest, "REJECT")}>Rechazar</button><button className="button button-small button-primary" type="button" onClick={() => void reviewJoinRequest(joinRequest, "APPROVE")}><Check size={14} /> Aprobar</button></span>
      </article>)}</div> : <div className="empty-inline">No hay solicitudes pendientes de aprobación.</div>}
    </section>
    <section className="content-section member-section" id="socios">
      <div className="section-heading"><div><span className="eyebrow">Personas</span><h2>Socios <span className="count-pill">{metrics.totalMembers}</span></h2></div><button type="button" className="button button-quiet" onClick={() => void loadDashboard()}><RefreshCw size={15} /> Actualizar</button></div>
      <div className="table-frame"><table className="data-table member-table"><thead><tr><th>Socio</th><th>Plan</th><th>Vencimiento</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={5} className="table-message">Cargando socios…</td></tr> : members.length === 0 ? <tr><td colSpan={5} className="table-message">Todavía no hay socios para mostrar.</td></tr> : members.map((member, index) => <tr key={member.id}>
          <td><div className="person-cell"><span className={`person-avatar person-${index % 4}`}>{member.firstName.slice(0, 1)}{member.lastName.slice(0, 1)}</span><span><strong>{member.firstName} {member.lastName}</strong><small>{member.email}</small></span></div></td>
          <td>{member.planName ?? <span className="muted-cell">Sin plan</span>}</td><td>{displayDate(member.expiresAt)}</td>
          <td><span className={`member-state state-${member.membershipStatus.toLowerCase()}`}><i />{member.membershipStatus === "ACTIVE" ? "Al día" : member.membershipStatus === "OVERDUE" ? "Vencida" : "Sin membresía"}{member.withinGracePeriod && <small className="grace-label"> · período de gracia</small>}</span></td>
          <td><div className="member-action-cell">
            {member.planName ? <button className="button button-small button-quiet" type="button" disabled={cashBusyId === member.id} onClick={() => void registerCashPayment(member)}><Banknote size={14} />{cashBusyId === member.id ? "Registrando…" : "Cobro"}</button> : session.user.role === "PROPIETARIO" ? <div className="assign-membership-control"><select aria-label={`Plan inicial para ${member.firstName}`} value={selectedPlans[member.id] ?? ""} onChange={(event) => setSelectedPlans((current) => ({ ...current, [member.id]: event.target.value }))}><option value="">Asignar plan</option>{plans.filter((plan) => plan.isActive).map((plan) => <option value={plan.id} key={plan.id}>{plan.name} · {formatMoney(plan.price)}</option>)}</select><button className="button button-small button-primary" type="button" disabled={!selectedPlans[member.id] || assignBusyId === member.id} onClick={() => void assignPlanAndCollect(member)}>{assignBusyId === member.id ? "…" : "Asignar y cobrar"}</button></div> : <span className="muted-cell">Sin plan</span>}
            <button className="button button-small button-quiet history-button" type="button" title="Historial de pagos" aria-label={`Historial de pagos de ${member.firstName}`} onClick={() => void openPaymentHistory(member)}><History size={14} /></button>
          </div></td>
        </tr>)}
      </tbody></table></div>
    </section>
    <section className="content-section plans-section" id="planes">
      <div className="section-heading"><div><span className="eyebrow">Membresías</span><h2>Planes del gimnasio</h2></div><button type="button" className="button button-dark" onClick={() => setShowPlanForm((visible) => !visible)}>{showPlanForm ? <X size={16} /> : <Plus size={16} />}{showPlanForm ? "Cerrar" : "Nuevo plan"}</button></div>
      {showPlanForm && <form className="plan-form" onSubmit={(event) => void createPlan(event)}><label>Nombre<input name="name" placeholder="Pase libre mensual" required minLength={2} maxLength={80} /></label><label>Precio (ARS)<input name="price" type="number" placeholder="25000" min="1" step="1" required /></label><label>Duración (días)<input name="durationDays" type="number" placeholder="30" min="1" max="3650" defaultValue="30" required /></label><button className="button button-primary" type="submit" disabled={savingPlan}>{savingPlan ? "Guardando…" : "Crear plan"}<ArrowRight size={15} /></button></form>}
      <div className="plan-grid">{loading ? <div className="empty-inline">Cargando planes…</div> : plans.map((plan) => <article className="plan-item" key={plan.id}><div className="plan-item-top"><span className="plan-icon"><WalletCards size={17} /></span><span className={`plan-active ${plan.isActive ? "" : "is-paused"}`}>{plan.isActive ? "Activo" : "Pausado"}</span></div><h3>{plan.name}</h3><div className="plan-price">{formatMoney(plan.price)}<small> / {plan.durationDays} días</small></div><div className="plan-meta"><span><Clock3 size={14} /> {plan.gracePeriodDays} días de gracia</span><span>{members.filter((member) => member.planName === plan.name).length} socios</span></div></article>)}{!loading && plans.length === 0 && <div className="empty-inline">Todavía no hay planes. Creá el primero para asignarlo a tus socios.</div>}</div>
    </section>
    {session.user.role === "PROPIETARIO" && <section className="content-section" id="pagos">
      <div className="section-heading"><div><span className="eyebrow">Cobros online</span><h2>Mercado Pago <span className="count-pill">{mpConfigured ? "Configurado" : "Sin configurar"}</span></h2></div></div>
      {paymentsMock && <div className="inline-alert alert-success">Modo demo activo (PAYMENTS_MOCK): los pagos desde la app se aprueban automáticamente.</div>}
      <form className="plan-form" onSubmit={(event) => void saveMpConfig(event)}>
        <label>Access Token de Mercado Pago<input type="password" autoComplete="off" value={mpToken} onChange={(event) => setMpToken(event.target.value)} placeholder={mpConfigured ? "Pegá uno nuevo para reemplazarlo" : "APP_USR-..."} required /></label>
        <button className="button button-primary" type="submit" disabled={savingMp}>{savingMp ? "Guardando…" : mpConfigured ? "Actualizar token" : "Guardar token"}</button>
      </form>
      <div className="empty-inline">El token se guarda cifrado con AES-256 y nunca se devuelve a la web ni a la app.{mpWebhookUrl ? ` Webhook: ${mpWebhookUrl}` : ""}</div>
    </section>}
    <footer className="panel-footer">AGOGUÉ <span>·</span> Los cambios se guardan en tiempo real.</footer>
    {historyMember && <div className="exit-overlay payment-history-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistoryMember(null); }}><section className="payment-history-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-history-title"><button className="exit-close icon-button" type="button" aria-label="Cerrar historial" onClick={() => setHistoryMember(null)}><X size={17} /></button><span className="eyebrow">Cuenta del socio</span><h2 id="payment-history-title">Pagos de {historyMember.firstName} {historyMember.lastName}</h2><div className="table-frame"><table className="data-table"><thead><tr><th>Fecha</th><th>Plan</th><th>Método</th><th>Importe</th><th>Estado</th></tr></thead><tbody>{historyLoading ? <tr><td className="table-message" colSpan={5}>Cargando historial…</td></tr> : paymentHistory.length === 0 ? <tr><td className="table-message" colSpan={5}>Todavía no hay pagos registrados.</td></tr> : paymentHistory.map((payment) => <tr key={payment.id}><td>{displayDate(payment.paidAt ?? payment.createdAt)}</td><td>{payment.membership.plan.name}</td><td>{payment.method === "CASH" ? "Efectivo" : "Mercado Pago"}</td><td>{formatMoney(payment.amount)}</td><td>{payment.status === "APPROVED" ? "Aprobado" : payment.status}</td></tr>)}</tbody></table></div></section></div>}
  </div>;
}