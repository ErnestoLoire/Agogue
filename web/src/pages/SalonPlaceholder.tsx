import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Clock3, Dumbbell, KeyRound, RefreshCw, ShieldCheck, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiRequest, type Session } from "../lib/api";

interface SalonRoutine {
  id: string;
  title: string;
  description: string | null;
  exercises: Array<{
    dayLabel: string;
    sets: number;
    repetitions: string;
    restSeconds: number | null;
    load: string | null;
    exercise: { name: string; description: string | null; mediaUrl: string | null };
  }>;
}
interface Presence { sessionId: string; firstName: string }
interface CheckIn { sessionId: string; firstName: string; routine: SalonRoutine | null }

const salonLockKey = "agogue.salonActive";

export function SalonPlaceholder({ session, onExited }: { session: Session; onExited: () => void }) {
  const navigate = useNavigate();
  const [presence, setPresence] = useState<Presence[]>([]);
  const [current, setCurrent] = useState<CheckIn | null>(null);
  const [dni, setDni] = useState("");
  const [exitPassword, setExitPassword] = useState("");
  const [showExit, setShowExit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadPresence = useCallback(async () => {
    try { setPresence(await apiRequest<Presence[]>("/api/salon/presence", session)); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo actualizar la lista"); }
  }, [session]);

  useEffect(() => {
    localStorage.setItem(salonLockKey, "true");
    void loadPresence();
    const timer = window.setInterval(() => { void loadPresence(); }, 20_000);
    return () => window.clearInterval(timer);
  }, [loadPresence]);

  async function checkIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const checkInResult = await apiRequest<CheckIn>("/api/salon/check-in", session, {
        method: "POST",
        body: JSON.stringify({ dni }),
      });
      setCurrent(checkInResult);
      setDni("");
      await loadPresence();
    } catch (checkInError) { setError(checkInError instanceof Error ? checkInError.message : "No se pudo registrar la asistencia"); }
    finally { setBusy(false); }
  }

  async function openRoutine(item: Presence) {
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{ routine: SalonRoutine | null }>(`/api/salon/sessions/${item.sessionId}/routine`, session);
      setCurrent({ sessionId: item.sessionId, firstName: item.firstName, routine: result.routine });
    } catch (routineError) {
      setError(routineError instanceof Error ? routineError.message : "La asistencia ya no está activa");
      await loadPresence();
    } finally { setBusy(false); }
  }

  async function exitSalon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/salon/exit", session, { method: "POST", body: JSON.stringify({ password: exitPassword }) });
      localStorage.removeItem(salonLockKey);
      if (document.fullscreenElement) await document.exitFullscreen();
      onExited();
      navigate("/dashboard", { replace: true });
    } catch (exitError) { setError(exitError instanceof Error ? exitError.message : "No se pudo validar la contraseña"); }
    finally { setBusy(false); }
  }

  return <main className="salon-terminal">
    <header className="salon-topbar"><span className="salon-brand"><Dumbbell size={18} /> AGOGUÉ <i /> Modo Salón</span><button type="button" className="salon-exit-button" onClick={() => { setShowExit(true); setError(""); }}><ShieldCheck size={16} /> Salir del modo</button></header>
    {error && <div className="salon-error" role="alert">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
    <div className={`salon-workspace ${current ? "showing-routine" : ""}`}>
      <section className="salon-main-panel">
        {current ? <>
          <button type="button" className="salon-back" onClick={() => { setCurrent(null); void loadPresence(); }}><ArrowLeft size={16} /> Volver al salón</button>
          <div className="salon-member-heading"><span className="salon-symbol"><Dumbbell size={23} /></span><div><span className="eyebrow">Rutina del socio</span><h1>Hola, {current.firstName}</h1></div></div>
          {current.routine ? <div className="salon-routine"><div className="salon-routine-title"><div><span className="eyebrow">Plan de entrenamiento</span><h2>{current.routine.title}</h2></div><span className="read-only-tag">Solo lectura</span></div>{current.routine.exercises.map((item, index) => <article className="salon-exercise" key={`${item.dayLabel}-${index}`}><div className="salon-exercise-order">{String(index + 1).padStart(2, "0")}</div><div className="salon-exercise-info"><span>{item.dayLabel}</span><strong>{item.exercise.name}</strong><small>{item.exercise.description}</small></div><div className="salon-exercise-dose"><strong>{item.sets} × {item.repetitions}</strong><small>{item.restSeconds ?? 0}s descanso{item.load ? ` · ${item.load} kg` : ""}</small></div></article>)}</div> : <div className="salon-no-routine"><Dumbbell size={23} /><strong>Aún no hay rutina asignada</strong><span>Consultá con tu entrenador.</span></div>}
        </> : <>
          <div className="salon-entry-heading"><span className="eyebrow">Terminal compartida</span><h1>Ingresá tu DNI</h1><p>Consultá tu rutina y registrá tu asistencia.</p></div>
          <form onSubmit={(event) => void checkIn(event)} className="salon-form"><label htmlFor="salon-dni">Documento</label><input id="salon-dni" inputMode="numeric" autoComplete="off" pattern="[0-9]{7,10}" value={dni} onChange={(event) => setDni(event.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="Ej. 38456123" required disabled={busy} /><button className="button button-dark" type="submit" disabled={busy || dni.length < 7}>{busy ? "Registrando…" : "Ver mi rutina"}<ArrowLeft className="salon-submit-arrow" size={16} /></button></form>
          <div className="salon-note"><Clock3 size={15} /> La lista de presentes se actualiza y vence automáticamente a las 3 horas.</div>
        </>}
      </section>
      <aside className="salon-presence-panel"><div className="presence-heading"><div><span className="eyebrow">En el salón ahora</span><h2>Presentes <span>{presence.length}</span></h2></div><button className="icon-button" type="button" title="Actualizar presentes" aria-label="Actualizar presentes" onClick={() => void loadPresence()}><RefreshCw size={15} /></button></div>
        <div className="presence-list">{presence.map((item, index) => <button type="button" key={item.sessionId} className={`presence-person presence-color-${index % 4}`} disabled={busy} onClick={() => void openRoutine(item)}><span className="presence-initial">{item.firstName.slice(0, 1)}</span><strong>{item.firstName}</strong><ArrowLeft className="presence-open" size={15} /></button>)}{presence.length === 0 && <div className="presence-empty">Todavía no hay socios registrados en este turno.</div>}</div>
        <div className="presence-privacy"><ShieldCheck size={14} /> Solo nombres de pila visibles</div>
      </aside>
    </div>
    <footer className="salon-foot">IRON GYM DEMO <i /> TERMINAL COMPARTIDA</footer>
    {showExit && <div className="exit-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowExit(false); }}><section className="exit-dialog" role="dialog" aria-modal="true" aria-labelledby="exit-title"><button className="exit-close icon-button" type="button" aria-label="Cerrar" onClick={() => setShowExit(false)}><X size={17} /></button><span className="exit-dialog-icon"><KeyRound size={20} /></span><span className="eyebrow">Acceso administrativo</span><h2 id="exit-title">Confirmá tu identidad</h2><p>Ingresá la contraseña del propietario o entrenador para volver al panel.</p><form onSubmit={(event) => void exitSalon(event)} className="salon-form"><label htmlFor="salon-exit-password">Contraseña</label><input id="salon-exit-password" type="password" autoComplete="current-password" value={exitPassword} onChange={(event) => setExitPassword(event.target.value)} required /><button className="button button-dark" type="submit" disabled={busy}>{busy ? "Verificando…" : "Salir del Modo Salón"}</button></form></section></div>}
  </main>;
}