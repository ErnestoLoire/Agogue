import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { apiRequest } from "../lib/api";
import type { GymJoinRequest, MembershipInfo } from "../lib/types";
import type { RootStackParamList } from "../navigation/types";
import { useAuth } from "../auth/AuthContext";
import { InlineMessage, Screen } from "../components/UI";
import { colors } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { profile, signOut, refreshProfile } = useAuth();
  const [membership, setMembership] = useState<MembershipInfo | null>(null);
  const [requests, setRequests] = useState<GymJoinRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const requestPromise = apiRequest<GymJoinRequest[]>("/api/mobile/gym-requests/me");
      const membershipPromise = apiRequest<MembershipInfo>("/api/mobile/membership").catch(() => null);
      const [nextRequests, nextMembership] = await Promise.all([requestPromise, membershipPromise]);
      setRequests(nextRequests);
      setMembership(nextMembership);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo actualizar tu información"); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void refreshProfile(); void load(); }, [load, refreshProfile]));

  return <Screen scroll={false}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.forest} />}>
      <View style={styles.header}><View><Text style={styles.eyebrow}>TU ESPACIO</Text><Text style={styles.title}>Hola, {profile?.firstName ?? "socio"}</Text></View><Pressable onPress={() => void signOut()} style={styles.signOut}><Text style={styles.signOutText}>Salir</Text></Pressable></View>
      {error ? <InlineMessage>{error}</InlineMessage> : null}
      {profile?.gymId ? <View style={styles.gymPill}><View style={styles.liveDot} /><Text style={styles.gymPillText}>Vinculado a un gimnasio</Text></View> : <View style={styles.noGymCard}><Text style={styles.cardEyebrow}>PRÓXIMO PASO</Text><Text style={styles.noGymTitle}>Encontrá tu gimnasio</Text><Text style={styles.bodyText}>Buscalo por nombre y enviá una solicitud para vincular tu cuenta.</Text>{requests[0]?.status === "PENDING" ? <InlineMessage tone="info">Solicitud pendiente para {requests[0].gym.name}.</InlineMessage> : requests[0]?.status === "REJECTED" ? <InlineMessage>Tu solicitud a {requests[0].gym.name} fue rechazada. Podés buscar otro gimnasio.</InlineMessage> : null}<Pressable onPress={() => navigation.navigate("Gyms")} style={styles.darkButton}><Text style={styles.darkButtonText}>Buscar gimnasios</Text><Text style={styles.buttonArrow}>›</Text></Pressable></View>}
      {profile?.gymId ? <>
        <Text style={styles.sectionTitle}>Tu membresía</Text>
        <Pressable onPress={() => navigation.navigate("Membership")} style={styles.membershipCard}>
          {loading && !membership ? <ActivityIndicator color={colors.forest} /> : <>
            <View style={styles.membershipTop}><Text style={styles.cardEyebrow}>ESTADO ACTUAL</Text><Text style={[styles.statusPill, membership?.status === "AL_DIA" ? styles.goodStatus : membership?.status === "PROXIMA_A_VENCER" ? styles.warningStatus : styles.badStatus]}>{membership?.status?.replaceAll("_", " ") ?? "SIN MEMBRESIA"}</Text></View>
            <Text style={styles.membershipName}>{membership?.plan?.name ?? "Sin plan asignado"}</Text>
            <Text style={styles.bodyText}>{membership?.expiresAt ? `Vence el ${new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" }).format(new Date(membership.expiresAt))}` : "Consultá con tu gimnasio para activar tu membresía."}</Text>
            {membership?.withinGracePeriod ? <Text style={styles.graceText}>Estás dentro del período de gracia.</Text> : null}
          </>}
        </Pressable>
        <Text style={styles.sectionTitle}>Entrenamiento</Text>
        <View style={styles.actionGrid}>
          <ActionCard title="Mi rutina" description="Ejercicios y guías" symbol="R" onPress={() => navigation.navigate("Routine")} />
          <ActionCard title="Membresía" description="Estado y vencimiento" symbol="M" onPress={() => navigation.navigate("Membership")} />
        </View>
      </> : null}
      {requests.length > 0 ? <View style={styles.requestHistory}><Text style={styles.sectionTitle}>Solicitudes recientes</Text>{requests.slice(0, 3).map((joinRequest) => <View style={styles.requestRow} key={joinRequest.id}><Text style={styles.requestGym}>{joinRequest.gym.name}</Text><Text style={styles.requestStatus}>{joinRequest.status === "PENDING" ? "Pendiente" : joinRequest.status === "APPROVED" ? "Aprobada" : "Rechazada"}</Text></View>)}</View> : null}
      <View style={styles.footer}><Text style={styles.footerText}>AGOGUÉ · Tu entrenamiento, más organizado.</Text></View>
    </ScrollView>
  </Screen>;
}

function ActionCard({ title, description, symbol, onPress }: { title: string; description: string; symbol: string; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}><View style={styles.actionIcon}><Text style={styles.actionIconText}>{symbol}</Text></View><Text style={styles.actionTitle}>{title}</Text><Text style={styles.actionDescription}>{description}</Text><Text style={styles.actionChevron}>›</Text></Pressable>;
}

const styles = StyleSheet.create({
  content: { padding: 21, paddingBottom: 38, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 2 },
  eyebrow: { color: "#87927e", fontSize: 10, fontWeight: "800" },
  title: { color: colors.ink, fontSize: 27, fontWeight: "800", marginTop: 4 },
  signOut: { paddingVertical: 9, paddingHorizontal: 11 },
  signOutText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  gymPill: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, borderRadius: 30, paddingVertical: 8, paddingHorizontal: 12 },
  liveDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: "#6e9a47" },
  gymPillText: { color: colors.forest, fontSize: 11, fontWeight: "700" },
  noGymCard: { gap: 10, borderRadius: 15, backgroundColor: colors.white, padding: 18, borderWidth: 1, borderColor: colors.line },
  cardEyebrow: { color: "#849078", fontSize: 9, fontWeight: "800" },
  noGymTitle: { color: colors.ink, fontSize: 20, fontWeight: "800" },
  bodyText: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  darkButton: { height: 45, borderRadius: 9, backgroundColor: colors.forestDark, flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 3 },
  darkButtonText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  buttonArrow: { position: "absolute", right: 14, color: colors.white, fontSize: 23 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "800", marginTop: 6 },
  membershipCard: { gap: 9, borderRadius: 14, backgroundColor: colors.white, padding: 16, borderWidth: 1, borderColor: colors.line },
  membershipTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusPill: { overflow: "hidden", borderRadius: 5, paddingVertical: 4, paddingHorizontal: 7, fontSize: 8, fontWeight: "800" },
  goodStatus: { color: "#557540", backgroundColor: colors.greenWash },
  warningStatus: { color: "#88743c", backgroundColor: "#f6f0dc" },
  badStatus: { color: colors.red, backgroundColor: colors.redWash },
  membershipName: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  graceText: { color: "#88743c", fontSize: 10, fontWeight: "700" },
  actionGrid: { flexDirection: "row", gap: 10 },
  actionCard: { position: "relative", flex: 1, minHeight: 126, justifyContent: "flex-end", gap: 5, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.white, padding: 13 },
  actionIcon: { position: "absolute", top: 12, left: 12, width: 29, height: 29, alignItems: "center", justifyContent: "center", borderRadius: 8, backgroundColor: colors.greenWash },
  actionIconText: { color: colors.forest, fontSize: 14, fontWeight: "900" },
  actionTitle: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  actionDescription: { color: colors.muted, fontSize: 10 },
  actionChevron: { position: "absolute", right: 11, bottom: 11, color: colors.muted, fontSize: 20 },
  pressed: { opacity: 0.75 },
  requestHistory: { gap: 8 },
  requestRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 10 },
  requestGym: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  requestStatus: { color: colors.muted, fontSize: 10 },
  footer: { alignItems: "center", paddingTop: 15 },
  footerText: { color: "#a0a79e", fontSize: 9, fontWeight: "700" },
});