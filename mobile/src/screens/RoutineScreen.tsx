import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as WebBrowser from "expo-web-browser";
import { apiRequest } from "../lib/api";
import type { AssignedRoutine, RoutineExercise } from "../lib/types";
import { InlineMessage, PrimaryButton, Screen, SectionTitle } from "../components/UI";
import { colors } from "../theme";

export function RoutineScreen() {
  const [routine, setRoutine] = useState<AssignedRoutine | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const result = await apiRequest<{ routine: AssignedRoutine | null }>("/api/mobile/routine");
      setRoutine(result.routine);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu rutina"); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const exercisesByDay = useMemo(() => {
    const groups = new Map<string, RoutineExercise[]>();
    for (const item of routine?.exercises ?? []) groups.set(item.dayLabel, [...(groups.get(item.dayLabel) ?? []), item]);
    return [...groups.entries()];
  }, [routine]);

  async function logWorkout() {
    if (!routine) return;
    setLogging(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/mobile/workouts", { method: "POST", body: JSON.stringify({ routineId: routine.id, date: new Date().toISOString() }) });
      setNotice("Entrenamiento registrado. ¡Buen trabajo!");
    } catch (logError) { setError(logError instanceof Error ? logError.message : "No se pudo registrar el entrenamiento"); }
    finally { setLogging(false); }
  }

  return <Screen scroll={false}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.forest} />}>
      <SectionTitle eyebrow="Plan de entrenamiento" title="Mi rutina" detail="Tu plan vigente, organizado por sesión." />
      {error ? <InlineMessage>{error}</InlineMessage> : null}
      {notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
      {loading ? <ActivityIndicator color={colors.forest} /> : routine ? <>
        <View style={styles.routineHeader}><Text style={styles.routineTitle}>{routine.title}</Text>{routine.description ? <Text style={styles.routineDescription}>{routine.description}</Text> : null}</View>
        {exercisesByDay.map(([day, items]) => <View style={styles.daySection} key={day}>
          <Text style={styles.dayTitle}>{day}</Text>
          {items.map((item, index) => <ExerciseCard key={item.id} item={item} index={index} />)}
        </View>)}
        <PrimaryButton title={logging ? "Registrando…" : "Registrar entrenamiento"} onPress={() => void logWorkout()} loading={logging} />
      </> : <View style={styles.emptyCard}><Text style={styles.emptyTitle}>Todavía no tenés una rutina</Text><Text style={styles.emptyDetail}>Cuando el gimnasio te asigne un plan, va a aparecer acá.</Text></View>}
    </ScrollView>
  </Screen>;
}

function ExerciseCard({ item, index }: { item: RoutineExercise; index: number }) {
  return <View style={styles.exerciseCard}><View style={styles.order}><Text style={styles.orderText}>{String(index + 1).padStart(2, "0")}</Text></View><View style={styles.exerciseInfo}><Text style={styles.exerciseName}>{item.exercise.name}</Text>{item.exercise.description ? <Text style={styles.exerciseDescription}>{item.exercise.description}</Text> : null}<View style={styles.exerciseMeta}><Text style={styles.exerciseDose}>{item.sets} × {item.repetitions}</Text><Text style={styles.exerciseRest}>{item.restSeconds ?? 0}s descanso{item.load ? ` · ${item.load} kg` : ""}</Text></View>{item.exercise.mediaUrl ? <Pressable onPress={() => void WebBrowser.openBrowserAsync(item.exercise.mediaUrl!)}><Text style={styles.guideLink}>Ver guía de ejecución ›</Text></Pressable> : null}</View></View>;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 21, paddingBottom: 35, gap: 14 },
  routineHeader: { gap: 5, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 12 },
  routineTitle: { color: colors.ink, fontSize: 21, fontWeight: "800" },
  routineDescription: { color: colors.muted, fontSize: 11, lineHeight: 17 },
  daySection: { gap: 8 },
  dayTitle: { color: colors.forest, fontSize: 12, fontWeight: "900", marginTop: 2 },
  exerciseCard: { flexDirection: "row", alignItems: "flex-start", gap: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, padding: 12 },
  order: { width: 31, height: 31, alignItems: "center", justifyContent: "center", borderRadius: 9, backgroundColor: colors.greenWash },
  orderText: { color: colors.forest, fontSize: 10, fontWeight: "900" },
  exerciseInfo: { flex: 1, gap: 5 },
  exerciseName: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  exerciseDescription: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  exerciseMeta: { flexDirection: "row", alignItems: "center", gap: 9, flexWrap: "wrap", marginTop: 2 },
  exerciseDose: { color: colors.forest, fontSize: 12, fontWeight: "900" },
  exerciseRest: { color: colors.muted, fontSize: 9 },
  guideLink: { color: "#5c793e", fontSize: 10, fontWeight: "800", paddingTop: 3 },
  emptyCard: { alignItems: "center", gap: 7, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, padding: 25 },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  emptyDetail: { color: colors.muted, fontSize: 11, textAlign: "center", lineHeight: 17 },
});