import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, Building2, CalendarDays, CheckCircle2, Clock3, CreditCard, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest, displayDate, formatMoney, type Session } from "../lib/api";

interface OwnerSaasSubscriptionPageProps { session: Session }

interface OwnerSaasSubscription {
  plan: {
    id: string;
    name: string;
    description: string | null;
    price: string;
    durationDays: number;
  } | null;
  status: "FREE_TRIAL" | "ACTIVE" | "SUSPENDED" | "EXPIRED";
  startedAt: string;
  endsAt: string;
  daysRemaining: number;
  billing: {
    alias: string;
    cbu: string;
    contact: string;
  } | null;
}

const statusLabels: Record<OwnerSaasSubscription["status"], string> = {
  FREE_TRIAL: "Período de prueba",
  ACTIVE: "Activa",
  SUSPENDED: "Suspendida",
  EXPIRED: "Vencida",
};

export function OwnerSaasSubscriptionPage({ session }: OwnerSaasSubscriptionPageProps) {
  const [subscription, setSubscription] = useState<OwnerSaasSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSubscription = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSubscription(await apiRequest<OwnerSaasSubscription>("/api/saas/owner/subscription", session));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la suscripción SaaS.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { void loadSubscription(); }, [loadSubscription]);

  const hasBillingInstructions = Boolean(
    subscription?.billing &&
    [subscription.billing.alias, subscription.billing.cbu, subscription.billing.contact].some((value) => value.trim()),
  );

  return <div className="page-content owner-saas-page">
    <header className="page-header">
      <div>
        <span className="eyebrow">Cuenta del gimnasio</span>
        <h1>Suscripción AGOGUÉ</h1>
        <p>Consultá el plan SaaS de tu gimnasio y los datos para realizar el pago.</p>
      </div>
      <div className="header-actions">
        <Link className="button button-quiet" to="/dashboard"><ArrowLeft size={15} /> Volver al resumen</Link>
        <button className="button button-quiet" type="button" onClick={() => void loadSubscription()} disabled={loading}>
          <RefreshCw size={15} /> Actualizar
        </button>
      </div>
    </header>

    {error && <div className="inline-alert alert-error" role="alert"><AlertCircle size={16} />{error}<button className="button button-small button-quiet" type="button" onClick={() => void loadSubscription()}>Reintentar</button></div>}

    {loading ? <div className="owner-saas-state" role="status"><RefreshCw size={18} className="owner-saas-spin" />Cargando los datos de tu suscripción…</div>
      : subscription && <>
        <section className="owner-saas-summary">
          <div className="owner-saas-plan">
            <span className="metric-icon tone-lime"><Building2 size={19} /></span>
            <div>
              <span className="eyebrow">Plan contratado</span>
              <h2>{subscription.plan?.name ?? "Sin plan SaaS asignado"}</h2>
              {subscription.plan?.description && <p>{subscription.plan.description}</p>}
            </div>
          </div>
          <span className={`status-badge status-${subscription.status.toLowerCase()}`}><i />{statusLabels[subscription.status]}</span>
        </section>

        {subscription.plan ? <section className="owner-saas-metrics">
          <article className="owner-saas-card">
            <CreditCard size={17} />
            <span>Precio</span>
            <strong>{formatMoney(subscription.plan.price)}</strong>
            <small>por período de {subscription.plan.durationDays} días</small>
          </article>
          <article className="owner-saas-card">
            <CalendarDays size={17} />
            <span>Inicio de suscripción</span>
            <strong>{displayDate(subscription.startedAt)}</strong>
          </article>
          <article className="owner-saas-card">
            <CalendarDays size={17} />
            <span>Vencimiento</span>
            <strong>{displayDate(subscription.endsAt)}</strong>
          </article>
          <article className="owner-saas-card">
            <Clock3 size={17} />
            <span>Días restantes</span>
            <strong>{subscription.daysRemaining}</strong>
            <small>{subscription.daysRemaining === 1 ? "día" : "días"}</small>
          </article>
        </section> : <div className="owner-saas-notice" role="status">
          <AlertCircle size={17} />
          <span>Tu gimnasio todavía no tiene un plan SaaS asignado. Contactá a AGOGUÉ para consultar cómo continuar.</span>
        </div>}

        <section className="content-section owner-saas-billing">
          <div className="section-heading">
            <div><span className="eyebrow">Transferencia externa</span><h2>Datos de pago a AGOGUÉ</h2></div>
          </div>
          {hasBillingInstructions && subscription.billing ? <div className="owner-saas-billing-grid">
            {subscription.billing.alias.trim() && <article><span>Alias</span><strong>{subscription.billing.alias}</strong></article>}
            {subscription.billing.cbu.trim() && <article><span>CBU</span><strong>{subscription.billing.cbu}</strong></article>}
            {subscription.billing.contact.trim() && <article><span>Contacto</span><strong>{subscription.billing.contact}</strong></article>}
            <div className="owner-saas-billing-note"><CheckCircle2 size={16} />Una vez realizada la transferencia, enviá el comprobante al contacto indicado. La renovación se registra cuando AGOGUÉ verifica el pago.</div>
          </div> : <div className="owner-saas-notice" role="status">
            <AlertCircle size={17} />
            <span>AGOGUÉ todavía no configuró instrucciones de pago. Contactá al equipo de soporte para consultar cómo realizar el pago.</span>
          </div>}
        </section>
      </>
    }
  </div>;
}
