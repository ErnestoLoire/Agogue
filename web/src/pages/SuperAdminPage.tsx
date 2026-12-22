import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowUpRight,
  Banknote,
  Building2,
  CalendarClock,
  Check,
  Clock3,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  X,
} from "lucide-react";
import { apiRequest, formatMoney, type Session } from "../lib/api";

interface SuperAdminPageProps { session: Session }
interface SaasPlan {
  id: string;
  name: string;
  description: string | null;
  price: string;
  durationDays: number;
  isActive: boolean;
}
type SubscriptionStatus = "FREE_TRIAL" | "ACTIVE" | "SUSPENDED" | "EXPIRED";
interface SaasGym {
  id: string;
  name: string;
  slug: string;
  address: string;
  saasPlan: SaasPlan | null;
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartedAt: string;
  subscriptionEndsAt: string;
  daysRemaining: number;
}
interface BillingConfig {
  alias: string;
  cbu: string;
  contact: string;
}
interface SaasPayment {
  id: string;
  amount: string;
  paidAt: string;
  transferReference: string;
  note: string | null;
  appliedAt: string | null;
  periodStartedAt: string | null;
  periodEndsAt: string | null;
  saasPlan: { name: string };
  recordedBy: { firstName: string; lastName: string };
}
interface SaasEvent {
  id: string;
  eventType: string;
  previousStatus: SubscriptionStatus | null;
  newStatus: SubscriptionStatus | null;
  previousPlan: { name: string } | null;
  newPlan: { name: string } | null;
  note: string | null;
  createdAt: string;
  actor: { firstName: string; lastName: string };
}
interface GymHistory { payments: SaasPayment[]; events: SaasEvent[] }
interface PlanForm { name: string; description: string; price: string; durationDays: string }

const emptyPlanForm: PlanForm = { name: "", description: "", price: "", durationDays: "30" };

export function SuperAdminPage({ session }: SuperAdminPageProps) {
  const [gyms, setGyms] = useState<SaasGym[]>([]);
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [billing, setBilling] = useState<BillingConfig>({ alias: "", cbu: "", contact: "" });
  const [hasBillingConfig, setHasBillingConfig] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm);
  const [editingPlanId, setEditingPlanId] = useState("");
  const [busyKey, setBusyKey] = useState("");
  const [historyGymId, setHistoryGymId] = useState("");
  const [history, setHistory] = useState<GymHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadData = useCallback(async (showLoader = false) => {
    if (showLoader) setInitialLoading(true);
    setError("");
    try {
      const [nextGyms, nextPlans, billingResult] = await Promise.all([
        apiRequest<SaasGym[]>("/api/saas/gyms", session),
        apiRequest<SaasPlan[]>("/api/saas/plans", session),
        apiRequest<{ config: BillingConfig | null }>("/api/saas/billing-config", session),
      ]);
      setGyms(nextGyms);
      setPlans(nextPlans);
      setHasBillingConfig(Boolean(billingResult.config));
      setBilling(billingResult.config ?? { alias: "", cbu: "", contact: "" });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos SaaS");
    } finally {
      setInitialLoading(false);
    }
  }, [session]);

  useEffect(() => { void loadData(true); }, [loadData]);

  async function loadGymHistory(gymId: string) {
    setHistoryGymId(gymId);
    setHistory(null);
    setHistoryLoading(true);
    setError("");
    try {
      setHistory(await apiRequest<GymHistory>(`/api/saas/gyms/${gymId}/history`, session));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el historial");
      setHistoryGymId("");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function toggleGymHistory(gymId: string) {
    if (historyGymId === gymId) {
      setHistoryGymId("");
      setHistory(null);
      return;
    }
    await loadGymHistory(gymId);
  }

  function startEditing(plan: SaasPlan) {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      description: plan.description ?? "",
      price: String(Number(plan.price)),
      durationDays: String(plan.durationDays),
    });
    setError("");
    setNotice("");
  }

  function resetPlanForm() {
    setEditingPlanId("");
    setPlanForm(emptyPlanForm);
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = editingPlanId || "new-plan";
    setBusyKey(key);
    setError("");
    setNotice("");
    const body = {
      name: planForm.name.trim(),
      description: planForm.description.trim() || null,
      price: Number(planForm.price),
      durationDays: Number(planForm.durationDays),
    };
    try {
      if (editingPlanId) {
        await apiRequest(`/api/saas/plans/${editingPlanId}`, session, {
          method: "PATCH",
          body: JSON.stringify(body),
        });
        setNotice("Plan SaaS actualizado.");
      } else {
        await apiRequest("/api/saas/plans", session, {
          method: "POST",
          body: JSON.stringify(body),
        });
        setNotice("Plan SaaS creado.");
      }
      resetPlanForm();
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el plan");
    } finally {
      setBusyKey("");
    }
  }

  async function togglePlan(plan: SaasPlan) {
    setBusyKey(`plan-${plan.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/saas/plans/${plan.id}`, session, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      setNotice(`Plan ${plan.isActive ? "desactivado" : "activado"}: ${plan.name}.`);
      await loadData();
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "No se pudo cambiar el estado del plan");
    } finally {
      setBusyKey("");
    }
  }

  async function assignPlan(gymId: string, planId: string) {
    if (!planId) return;
    setBusyKey(`gym-${gymId}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/saas/gyms/${gymId}/plan`, session, {
        method: "PUT",
        body: JSON.stringify({ planId }),
      });
      setNotice("Plan asignado al gimnasio.");
      await loadData();
    } catch (assignError) {
      setError(assignError instanceof Error ? assignError.message : "No se pudo asignar el plan");
    } finally {
      setBusyKey("");
    }
  }

  async function changeGymStatus(gym: SaasGym) {
    const nextStatus = gym.subscriptionStatus === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    const action = nextStatus === "SUSPENDED" ? "suspender" : "reactivar";
    if (!window.confirm(`¿Querés ${action} la suscripción de ${gym.name}?`)) return;
    setBusyKey(`gym-${gym.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/saas/gyms/${gym.id}/status`, session, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(`Suscripción ${nextStatus === "SUSPENDED" ? "suspendida" : "reactivada"} para ${gym.name}.`);
      await loadData();
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "No se pudo cambiar el estado");
    } finally {
      setBusyKey("");
    }
  }

  async function saveBilling(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyKey("billing");
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ config: BillingConfig }>("/api/saas/billing-config", session, {
        method: "PUT",
        body: JSON.stringify(billing),
      });
      setBilling(result.config);
      setHasBillingConfig(true);
      setNotice("Datos de cobro de AGOGUÉ guardados.");
    } catch (billingError) {
      setError(billingError instanceof Error ? billingError.message : "No se pudieron guardar los datos de cobro");
    } finally {
      setBusyKey("");
    }
  }

  async function registerPayment(event: FormEvent<HTMLFormElement>, gym: SaasGym) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const paymentDate = String(formData.get("paidAt"));
    const body = {
      amount: Number(formData.get("amount")),
      paidAt: paymentDate ? new Date(`${paymentDate}T12:00:00.000Z`).toISOString() : undefined,
      transferReference: String(formData.get("transferReference")).trim(),
      note: String(formData.get("note")).trim() || undefined,
    };
    setBusyKey(`payment-${gym.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/saas/gyms/${gym.id}/payments`, session, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setNotice(`Pago registrado para ${gym.name}. Aplicá la renovación desde el historial.`);
      form.reset();
      await loadGymHistory(gym.id);
      await loadData();
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "No se pudo registrar el pago");
    } finally {
      setBusyKey("");
    }
  }

  async function applyRenewal(payment: SaasPayment, gym: SaasGym) {
    if (!window.confirm(`¿Aplicar la renovación de ${gym.name} usando la transferencia ${payment.transferReference}?`)) return;
    setBusyKey(`renew-${payment.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/saas/payments/${payment.id}/renew`, session, { method: "POST" });
      setNotice(`Renovación aplicada para ${gym.name}.`);
      await loadGymHistory(gym.id);
      await loadData();
    } catch (renewError) {
      setError(renewError instanceof Error ? renewError.message : "No se pudo aplicar la renovación");
    } finally {
      setBusyKey("");
    }
  }

  async function extendTrial(gym: SaasGym) {
    setBusyKey(`gym-${gym.id}`);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/api/admin/gyms/${gym.id}`, session, {
        method: "PATCH",
        body: JSON.stringify({ extendDays: 30 }),
      });
      setNotice(`Se agregaron 30 días al período de ${gym.name}.`);
      await loadData();
    } catch (extendError) {
      setError(extendError instanceof Error ? extendError.message : "No se pudo extender el período");
    } finally {
      setBusyKey("");
    }
  }

  const activeCount = gyms.filter((gym) => gym.subscriptionStatus === "ACTIVE").length;
  const trialCount = gyms.filter((gym) => gym.subscriptionStatus === "FREE_TRIAL").length;
  const suspendedCount = gyms.filter((gym) => gym.subscriptionStatus === "SUSPENDED").length;

  return <div className="page-content">
    <header className="page-header">
      <div>
        <span className="eyebrow">Control de plataforma</span>
        <h1>Suscripciones SaaS</h1>
        <p>Administrá planes B2B, transferencias y vigencias de los gimnasios.</p>
      </div>
      <div className="header-actions">
        <span className="live-indicator"><span /> Operaciones SaaS</span>
        <button className="button button-quiet" type="button" onClick={() => void loadData(true)} disabled={initialLoading}>
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>
    </header>

    {error && <div className="inline-alert alert-error" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
    {notice && <div className="inline-alert alert-success" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar"><X size={15} /></button></div>}

    <section className="metric-grid metric-grid-admin">
      <MetricCard icon={<Building2 size={19} />} label="Gimnasios" value={gyms.length} note="Cuentas registradas" tone="lime" />
      <MetricCard icon={<Check size={19} />} label="Activos" value={activeCount} note="Suscripción vigente" tone="green" />
      <MetricCard icon={<CalendarClock size={19} />} label="En prueba" value={trialCount} note="Período gratuito" tone="blue" />
      <MetricCard icon={<ShieldAlert size={19} />} label="Suspendidos" value={suspendedCount} note="Acceso suspendido" tone="red" />
    </section>

    <section className="content-section saas-admin-section">
      <div className="section-heading">
        <div><span className="eyebrow">Catálogo</span><h2>Planes SaaS</h2></div>
        <span className="count-pill">{plans.length} planes</span>
      </div>
      <form className="saas-plan-form" onSubmit={(event) => void savePlan(event)}>
        <label>Nombre<input value={planForm.name} onChange={(event) => setPlanForm((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={80} placeholder="Plan Pro" /></label>
        <label>Descripción<input value={planForm.description} onChange={(event) => setPlanForm((current) => ({ ...current, description: event.target.value }))} maxLength={500} placeholder="Incluye herramientas de gestión" /></label>
        <label>Precio (ARS)<input type="number" value={planForm.price} onChange={(event) => setPlanForm((current) => ({ ...current, price: event.target.value }))} required min="0.01" max="10000000" step="0.01" placeholder="25000" /></label>
        <label>Duración (días)<input type="number" value={planForm.durationDays} onChange={(event) => setPlanForm((current) => ({ ...current, durationDays: event.target.value }))} required min="1" max="3650" step="1" /></label>
        <div className="saas-form-actions">
          <button className="button button-primary" type="submit" disabled={busyKey === (editingPlanId || "new-plan")}>
            {editingPlanId ? <Save size={15} /> : <Plus size={15} />}
            {busyKey === (editingPlanId || "new-plan") ? "Guardando…" : editingPlanId ? "Guardar cambios" : "Crear plan"}
          </button>
          {editingPlanId && <button className="button button-quiet" type="button" onClick={resetPlanForm}>Cancelar</button>}
        </div>
      </form>
      <div className="table-frame">
        <table className="data-table">
          <thead><tr><th>Plan</th><th>Precio</th><th>Duración</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {initialLoading ? <tr><td className="table-message" colSpan={5}>Cargando planes…</td></tr>
              : plans.length === 0 ? <tr><td className="table-message" colSpan={5}>Todavía no hay planes SaaS configurados.</td></tr>
                : plans.map((plan) => <tr key={plan.id}>
                  <td><strong>{plan.name}</strong><div className="saas-secondary">{plan.description || "Sin descripción"}</div></td>
                  <td>{formatMoney(plan.price)}</td>
                  <td>{plan.durationDays} días</td>
                  <td><span className={`member-state ${plan.isActive ? "state-active" : "state-overdue"}`}><i />{plan.isActive ? "Activo" : "Inactivo"}</span></td>
                  <td><div className="row-actions">
                    <button className="button button-small button-quiet" type="button" onClick={() => startEditing(plan)}><Pencil size={13} /> Editar</button>
                    <button className={`button button-small ${plan.isActive ? "button-suspend" : "button-restore"}`} type="button" disabled={busyKey === `plan-${plan.id}`} onClick={() => void togglePlan(plan)}>
                      {plan.isActive ? <><X size={13} /> Desactivar</> : <><Check size={13} /> Activar</>}
                    </button>
                  </div></td>
                </tr>)}
          </tbody>
        </table>
      </div>
    </section>

    <section className="content-section saas-admin-section">
      <div className="section-heading">
        <div><span className="eyebrow">Cuentas B2B</span><h2>Gimnasios y suscripciones</h2></div>
        <span className="count-pill">{gyms.length}</span>
      </div>
      <div className="table-frame">
        <table className="data-table admin-table">
          <thead><tr><th>Gimnasio</th><th>Plan SaaS</th><th>Estado</th><th>Vencimiento</th><th>Restantes</th><th>Acciones</th></tr></thead>
          <tbody>
            {initialLoading ? <tr><td className="table-message" colSpan={6}>Cargando gimnasios…</td></tr>
              : gyms.length === 0 ? <tr><td className="table-message" colSpan={6}>No hay gimnasios para mostrar.</td></tr>
                : gyms.map((gym) => <GymRows
                  key={gym.id}
                  gym={gym}
                  plans={plans}
                  busyKey={busyKey}
                  historyGymId={historyGymId}
                  history={history}
                  historyLoading={historyLoading}
                  onAssign={assignPlan}
                  onStatus={changeGymStatus}
                  onExtendTrial={extendTrial}
                  onToggleHistory={toggleGymHistory}
                  onRegisterPayment={registerPayment}
                  onRenew={applyRenewal}
                />)}
          </tbody>
        </table>
      </div>
      <div className="admin-footnote"><Clock3 size={15} /> El vencimiento y los días restantes se obtienen de la suscripción registrada.</div>
    </section>

    <section className="content-section saas-admin-section">
      <div className="section-heading"><div><span className="eyebrow">Transferencia externa</span><h2>Datos de cobro de AGOGUÉ</h2></div></div>
      {!hasBillingConfig && <div className="inline-alert alert-error">Todavía no hay datos de cobro configurados. Completalos para que los propietarios puedan consultar cómo pagar.</div>}
      <form className="saas-billing-form" onSubmit={(event) => void saveBilling(event)}>
        <label>Alias<input value={billing.alias} onChange={(event) => setBilling((current) => ({ ...current, alias: event.target.value }))} required maxLength={100} placeholder="alias.de.agog ue" /></label>
        <label>CBU<input value={billing.cbu} onChange={(event) => setBilling((current) => ({ ...current, cbu: event.target.value }))} required maxLength={40} placeholder="CBU de AGOGUÉ" /></label>
        <label>Contacto<input value={billing.contact} onChange={(event) => setBilling((current) => ({ ...current, contact: event.target.value }))} required maxLength={160} placeholder="Correo o teléfono de contacto" /></label>
        <button className="button button-primary" type="submit" disabled={busyKey === "billing"}><Save size={15} />{busyKey === "billing" ? "Guardando…" : "Guardar datos de cobro"}</button>
      </form>
    </section>
  </div>;
}

function GymRows({
  gym,
  plans,
  busyKey,
  historyGymId,
  history,
  historyLoading,
  onAssign,
  onStatus,
  onExtendTrial,
  onToggleHistory,
  onRegisterPayment,
  onRenew,
}: {
  gym: SaasGym;
  plans: SaasPlan[];
  busyKey: string;
  historyGymId: string;
  history: GymHistory | null;
  historyLoading: boolean;
  onAssign: (gymId: string, planId: string) => Promise<void>;
  onStatus: (gym: SaasGym) => Promise<void>;
  onExtendTrial: (gym: SaasGym) => Promise<void>;
  onToggleHistory: (gymId: string) => Promise<void>;
  onRegisterPayment: (event: FormEvent<HTMLFormElement>, gym: SaasGym) => Promise<void>;
  onRenew: (payment: SaasPayment, gym: SaasGym) => Promise<void>;
}) {
  const expanded = historyGymId === gym.id;
  const activePlans = plans.filter((plan) => plan.isActive);
  return <>
    <tr>
      <td><div className="gym-cell"><span className="gym-avatar"><Building2 size={17} /></span><span><strong>{gym.name}</strong><small>{gym.address || gym.slug}</small></span></div></td>
      <td>
        <select
          className="plan-select"
          aria-label={`Plan SaaS de ${gym.name}`}
          value={gym.saasPlan?.id ?? ""}
          disabled={busyKey === `gym-${gym.id}` || activePlans.length === 0}
          onChange={(event) => void onAssign(gym.id, event.target.value)}
        >
          <option value="">Sin plan asignado</option>
          {activePlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {formatMoney(plan.price)}</option>)}
        </select>
      </td>
      <td><StatusBadge status={gym.subscriptionStatus} /></td>
      <td>{formatDate(gym.subscriptionEndsAt)}</td>
      <td><div className={`days-cell ${gym.daysRemaining <= 5 ? "days-warning" : ""}`}><strong>{gym.daysRemaining}</strong><span>días</span></div></td>
      <td><div className="row-actions saas-gym-actions">
        {gym.saasPlan && <button className="button button-small button-quiet" type="button" disabled={busyKey === `payment-${gym.id}`} onClick={() => expanded ? document.getElementById(`saas-payment-${gym.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }) : void onToggleHistory(gym.id)}><Banknote size={13} /> Registrar pago</button>}
        <button className="button button-small button-quiet" type="button" disabled={historyLoading && expanded} onClick={() => void onToggleHistory(expanded ? "" : gym.id)}><History size={13} /> {expanded ? "Cerrar historial" : "Historial"}</button>
        {gym.subscriptionStatus === "FREE_TRIAL" && <button className="button button-small button-quiet" type="button" disabled={busyKey === `gym-${gym.id}`} onClick={() => void onExtendTrial(gym)}><Plus size={13} /> 30 días trial</button>}
        {(gym.subscriptionStatus === "ACTIVE" || gym.subscriptionStatus === "SUSPENDED") && <button className={`button button-small ${gym.subscriptionStatus === "SUSPENDED" ? "button-restore" : "button-suspend"}`} type="button" disabled={busyKey === `gym-${gym.id}`} onClick={() => void onStatus(gym)}>{gym.subscriptionStatus === "SUSPENDED" ? <><Check size={13} /> Reactivar</> : <><ShieldAlert size={13} /> Suspender</>}</button>}
      </div></td>
    </tr>
    {expanded && <tr className="saas-expanded-row"><td colSpan={6}>
      {historyLoading ? <div className="saas-history-loading"><RefreshCw size={15} /> Cargando historial…</div> : history && <>
        {gym.saasPlan && <form id={`saas-payment-${gym.id}`} className="saas-payment-form" onSubmit={(event) => void onRegisterPayment(event, gym)}>
          <div className="saas-inline-heading"><strong>Registrar pago recibido · {gym.name}</strong><span>Plan actual: {gym.saasPlan.name}</span></div>
          <label>Importe (ARS)<input name="amount" type="number" min="0.01" max="10000000" step="0.01" defaultValue={Number(gym.saasPlan.price)} required /></label>
          <label>Fecha de pago<input name="paidAt" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
          <label>Referencia de transferencia<input name="transferReference" required minLength={1} maxLength={120} placeholder="Código único del comprobante" /></label>
          <label>Observación<input name="note" maxLength={500} placeholder="Opcional" /></label>
          <button className="button button-primary" type="submit" disabled={busyKey === `payment-${gym.id}`}><Banknote size={14} />{busyKey === `payment-${gym.id}` ? "Registrando…" : "Registrar pago"}</button>
        </form>}
        <div className="saas-history-grid">
          <div>
            <h3>Pagos y renovaciones</h3>
            <div className="table-frame"><table className="data-table">
              <thead><tr><th>Fecha</th><th>Plan</th><th>Importe</th><th>Referencia</th><th>Aplicación</th><th>Acción</th></tr></thead>
              <tbody>{history.payments.length === 0 ? <tr><td className="table-message" colSpan={6}>Todavía no hay pagos registrados.</td></tr> : history.payments.map((payment) => <tr key={payment.id}>
                <td>{formatDate(payment.paidAt)}</td><td>{payment.saasPlan.name}</td><td>{formatMoney(payment.amount)}</td><td>{payment.transferReference}</td>
                <td>{payment.appliedAt ? <span className="member-state state-active"><i />Aplicado · {formatDate(payment.periodEndsAt)}</span> : <span className="member-state state-overdue"><i />Pendiente</span>}</td>
                <td>{payment.appliedAt
                  ? <span className="saas-secondary">Ya aplicado</span>
                  : <button className="button button-small button-primary" type="button" disabled={busyKey === `renew-${payment.id}`} onClick={() => void onRenew(payment, gym)}>{busyKey === `renew-${payment.id}` ? "Aplicando…" : "Aplicar renovación"}</button>}</td>
              </tr>)}</tbody>
            </table></div>
          </div>
          <div>
            <h3>Eventos de suscripción</h3>
            <div className="saas-event-list">{history.events.length === 0 ? <p className="saas-secondary">Todavía no hay eventos registrados.</p> : history.events.map((item) => <article className="saas-event" key={item.id}>
              <span className="saas-event-mark"><Clock3 size={14} /></span>
              <div><strong>{eventLabel(item.eventType)}</strong><small>{formatDateTime(item.createdAt)} · {item.actor.firstName} {item.actor.lastName}</small>
                {(item.previousPlan || item.newPlan) && <small>Plan: {item.previousPlan?.name ?? "Sin plan"} → {item.newPlan?.name ?? "Sin plan"}</small>}
                {(item.previousStatus || item.newStatus) && <small>Estado: {item.previousStatus ? statusLabel(item.previousStatus) : "—"} → {item.newStatus ? statusLabel(item.newStatus) : "—"}</small>}
                {item.note && <small>{item.note}</small>}
              </div>
            </article>)}</div>
          </div>
        </div>
      </>}
    </td></tr>}
  </>;
}

function MetricCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: number; note: string; tone: string }) {
  return <article className="metric-card"><span className={`metric-icon tone-${tone}`}>{icon}</span><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div><ArrowUpRight className="metric-arrow" size={16} /></article>;
}

function StatusBadge({ status }: { status: SubscriptionStatus }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><i />{statusLabel(status)}</span>;
}

function statusLabel(status: SubscriptionStatus): string {
  return { FREE_TRIAL: "Free trial", ACTIVE: "Activo", SUSPENDED: "Suspendido", EXPIRED: "Vencido" }[status];
}

function eventLabel(type: string): string {
  return {
    PLAN_ASSIGNED: "Plan asignado",
    STATUS_CHANGED: "Estado actualizado",
    PAYMENT_RECORDED: "Pago recibido",
    RENEWED: "Suscripción renovada",
    BONUS_DAYS_GRANTED: "Días bonificados",
  }[type] ?? type;
}

function formatDate(value: string | null): string {
  return value ? new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value)) : "—";
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
