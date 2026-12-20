import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowDownRight, CopyPlus, Dumbbell, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { apiRequest, type ExerciseSummary, type MemberSummary, type RoutineExerciseInput, type RoutineSummary, type Session } from "../lib/api";

interface DraftExercise { exerciseId: string; dayLabel: string; sets: number; repetitions: string; restSeconds: number }

export function RoutinesPage({ session }: { session: Session }) {
  const [exercises, setExercises] = useState<ExerciseSummary[]>([]);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([{ exerciseId: "", dayLabel: "Día 1", sets: 3, repetitions: "8-12", restSeconds: 90 }]);
  const [cloneTargets, setCloneTargets] = useState<Record<string, { memberId: string; title: string }>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextExercises, nextMembers, nextRoutines] = await Promise.all([
        apiRequest<ExerciseSummary[]>("/api/exercises", session),
        apiRequest<MemberSummary[]>("/api/members", session),
        apiRequest<RoutineSummary[]>("/api/routines", session),
      ]);
      setExercises(nextExercises);
      setMembers(nextMembers);
      setRoutines(nextRoutines);
      setDraftExercises((current) => current.map((item, index) => ({ ...item, exerciseId: item.exerciseId || nextExercises[index % Math.max(nextExercises.length, 1)]?.id || "" })));
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el catálogo"); }
    finally { setLoading(false); }
  }, [session]);

  useEffect(() => { void loadData(); }, [loadData]);

  async function createExercise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/exercises", session, { method: "POST", body: JSON.stringify({ name: formData.get("name"), description: formData.get("description"), mediaUrl: formData.get("mediaUrl") || undefined }) });
      form.reset();
      setNotice("Ejercicio agregado al catálogo.");
      await loadData();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el ejercicio"); }
    finally { setSaving(false); }
  }

  async function createTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    if (draftExercises.some((item) => !item.exerciseId)) {
      setError("Elegí un ejercicio para cada fila de la rutina.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const routineItems: RoutineExerciseInput[] = draftExercises.map((item, position) => ({ ...item, position }));
      await apiRequest("/api/routines", session, { method: "POST", body: JSON.stringify({ title: formData.get("title"), description: formData.get("description"), isTemplate: true, exercises: routineItems }) });
      form.reset();
      setDraftExercises([{ exerciseId: exercises[0]?.id ?? "", dayLabel: "Día 1", sets: 3, repetitions: "8-12", restSeconds: 90 }]);
      setNotice("Plantilla guardada. Ya se puede clonar y asignar a un socio.");
      await loadData();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "No se pudo crear la plantilla"); }
    finally { setSaving(false); }
  }

  async function deleteRoutine(routine: RoutineSummary) {
    const label = routine.isTemplate ? "plantilla" : "rutina";
    const extra = routine.isTemplate ? "\n\nLas rutinas ya clonadas y asignadas a socios se conservan, pero dejan de estar vinculadas a esta plantilla." : "";
    if (!window.confirm(`¿Eliminar la ${label} "${routine.title}"?${extra}`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ message?: string }>(`/api/routines/${routine.id}`, session, { method: "DELETE" });
      setRoutines((current) => current.filter((item) => item.id !== routine.id));
      setNotice(result?.message ?? `Se eliminó la ${label} "${routine.title}".`);
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar la rutina"); }
    finally { setSaving(false); }
  }

  async function cloneRoutine(template: RoutineSummary) {
    const target = cloneTargets[template.id];
    if (!target?.memberId || !target.title.trim()) {
      setError("Elegí un socio y un nombre para clonar la plantilla.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await apiRequest(`/api/routines/${template.id}/clone`, session, { method: "POST", body: JSON.stringify({ title: target.title, assignedToId: target.memberId }) });
      setNotice(`Rutina clonada y asignada a ${members.find((member) => member.id === target.memberId)?.firstName ?? "socio"}.`);
      await loadData();
    } catch (cloneError) { setError(cloneError instanceof Error ? cloneError.message : "No se pudo clonar la plantilla"); }
    finally { setSaving(false); }
  }

  const templates = routines.filter((routine) => routine.isTemplate);
  const assignedRoutines = routines.filter((routine) => !routine.isTemplate);

  return <div className="page-content">
    <header className="page-header"><div><span className="eyebrow">Entrenamiento</span><h1>Rutinas y ejercicios</h1><p>Prepará plantillas, ajustá volúmenes y asigná una copia a cada socio.</p></div><button className="button button-quiet" type="button" onClick={() => void loadData()}><RefreshCw size={15} /> Actualizar</button></header>
    {error && <div className="inline-alert alert-error">{error}<button type="button" onClick={() => setError("")} aria-label="Cerrar"><X size={15} /></button></div>}
    {notice && <div className="inline-alert alert-success">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Cerrar"><X size={15} /></button></div>}
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Biblioteca</span><h2>Catálogo de ejercicios <span className="count-pill">{exercises.length}</span></h2></div></div>
      <form className="exercise-form" onSubmit={(event) => void createExercise(event)}><label>Nombre<input name="name" required minLength={2} maxLength={100} placeholder="Peso muerto rumano" /></label><label>Descripción<input name="description" maxLength={1000} placeholder="Indicaciones técnicas" /></label><label>Guía URL<input name="mediaUrl" type="url" placeholder="https://…" /></label><button className="button button-quiet" type="submit" disabled={saving}><Plus size={15} /> Agregar ejercicio</button></form>
      <div className="exercise-chips">{loading ? <span className="muted-cell">Cargando catálogo…</span> : exercises.map((exercise) => <span className="exercise-chip" key={exercise.id}><Dumbbell size={13} />{exercise.name}{exercise.isCustom && <small>propio</small>}</span>)}</div>
    </section>
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Diseño</span><h2>Nueva plantilla</h2></div></div>
      <form className="routine-builder" onSubmit={(event) => void createTemplate(event)}>
        <div className="routine-title-fields"><label>Nombre de rutina<input name="title" required minLength={2} maxLength={100} placeholder="Fuerza inicial" /></label><label>Descripción<input name="description" maxLength={1000} placeholder="Frecuencia y notas del plan" /></label></div>
        <div className="builder-labels"><span>Ejercicio y día</span><span>Series</span><span>Repeticiones</span><span>Descanso (seg)</span><span /></div>
        {draftExercises.map((item, index) => <div className="routine-exercise-row" key={`routine-exercise-${index}`}>
          <div className="exercise-pick"><select aria-label={`Ejercicio ${index + 1}`} required value={item.exerciseId} onChange={(event) => setDraftExercises((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, exerciseId: event.target.value } : row))}><option value="">Elegir ejercicio</option>{exercises.map((exercise) => <option value={exercise.id} key={exercise.id}>{exercise.name}</option>)}</select><input aria-label="Día de entrenamiento" value={item.dayLabel} onChange={(event) => setDraftExercises((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, dayLabel: event.target.value } : row))} /></div>
          <input aria-label="Series" type="number" min="1" max="30" value={item.sets} onChange={(event) => setDraftExercises((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, sets: Number(event.target.value) } : row))} />
          <input aria-label="Repeticiones" value={item.repetitions} onChange={(event) => setDraftExercises((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, repetitions: event.target.value } : row))} />
          <input aria-label="Descanso en segundos" type="number" min="0" max="3600" value={item.restSeconds} onChange={(event) => setDraftExercises((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, restSeconds: Number(event.target.value) } : row))} />
          <button type="button" className="icon-button remove-exercise" title="Quitar ejercicio" aria-label="Quitar ejercicio" disabled={draftExercises.length === 1} onClick={() => setDraftExercises((current) => current.filter((_, rowIndex) => rowIndex !== index))}><X size={15} /></button>
        </div>)}
        <div className="routine-builder-actions"><button className="button button-quiet" type="button" disabled={!exercises.length} onClick={() => setDraftExercises((current) => [...current, { exerciseId: exercises[0]?.id ?? "", dayLabel: "Día 1", sets: 3, repetitions: "8-12", restSeconds: 90 }])}><Plus size={15} /> Añadir ejercicio</button><button className="button button-primary" type="submit" disabled={saving || !exercises.length}>{saving ? "Guardando…" : "Guardar plantilla"}<ArrowDownRight size={15} /></button></div>
      </form>
    </section>
    <section className="content-section">
      <div className="section-heading"><div><span className="eyebrow">Reutilizables</span><h2>Plantillas <span className="count-pill">{templates.length}</span></h2></div></div>
      <div className="routine-card-grid">{templates.map((template) => <article className="routine-card" key={template.id}>
        <div className="routine-card-head"><span className="routine-card-icon"><Dumbbell size={17} /></span><span style={{ display: "flex", alignItems: "center", gap: 6 }}><span className="template-tag">Plantilla</span><button type="button" className="icon-button" title="Eliminar plantilla" aria-label={`Eliminar plantilla ${template.title}`} disabled={saving} onClick={() => void deleteRoutine(template)}><Trash2 size={14} /></button></span></div><h3>{template.title}</h3><p>{template.description || "Rutina estándar reutilizable."}</p>
        <div className="routine-exercise-list">{template.exercises.map((item) => <div key={item.id}><span>{item.dayLabel}</span><strong>{item.exercise.name}</strong><small>{item.sets} × {item.repetitions} · {item.restSeconds ?? 0}s</small></div>)}</div>
        <div className="clone-controls"><select aria-label={`Socio para ${template.title}`} value={cloneTargets[template.id]?.memberId ?? ""} onChange={(event) => { const memberId = event.target.value; const member = members.find((item) => item.id === memberId); setCloneTargets((current) => ({ ...current, [template.id]: { memberId, title: current[template.id]?.title || `${template.title} - ${member?.firstName ?? ""}` } })); }}><option value="">Asignar a socio</option>{members.map((member) => <option value={member.id} key={member.id}>{member.firstName} {member.lastName}</option>)}</select><input aria-label={`Nombre de copia de ${template.title}`} placeholder="Nombre de la copia" value={cloneTargets[template.id]?.title ?? ""} onChange={(event) => setCloneTargets((current) => ({ ...current, [template.id]: { memberId: current[template.id]?.memberId ?? "", title: event.target.value } }))} /><button className="button button-dark" type="button" disabled={saving || !cloneTargets[template.id]?.memberId} onClick={() => void cloneRoutine(template)}><CopyPlus size={15} /> Clonar y asignar</button></div>
      </article>)}{!loading && templates.length === 0 && <div className="empty-inline">Todavía no hay plantillas para clonar.</div>}</div>
    </section>
    <section className="content-section"><div className="section-heading"><div><span className="eyebrow">Socios</span><h2>Rutinas asignadas <span className="count-pill">{assignedRoutines.length}</span></h2></div></div><div className="table-frame"><table className="data-table"><thead><tr><th>Rutina</th><th>Socio</th><th>Ejercicios</th><th>Origen</th></tr></thead><tbody>
      {assignedRoutines.map((routine) => <tr key={routine.id}><td><strong>{routine.title}</strong></td><td>{routine.assignedTo ? `${routine.assignedTo.firstName} ${routine.assignedTo.lastName}` : "—"}</td><td>{routine.exercises.length}</td><td>{routine.sourceRoutineId ? "Clonada" : "Personalizada"}</td></tr>)}
      {!loading && assignedRoutines.length === 0 && <tr><td className="table-message" colSpan={4}>Todavía no hay rutinas asignadas.</td></tr>}
    </tbody></table></div></section>
  </div>;
}