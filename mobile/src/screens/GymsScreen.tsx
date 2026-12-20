import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { apiRequest } from "../lib/api";
import type { GymJoinRequest, GymSummary } from "../lib/types";
import { useAuth } from "../auth/AuthContext";
import { InlineMessage, Screen, SectionTitle } from "../components/UI";
import { colors } from "../theme";

export function GymsScreen() {
  const { profile, refreshProfile } = useAuth();
  const [query, setQuery] = useState("");
  const [gyms, setGyms] = useState<GymSummary[]>([]);
  const [requests, setRequests] = useState<GymJoinRequest[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [busyGymId, setBusyGymId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true);
    try { setRequests(await apiRequest<GymJoinRequest[]>("/api/mobile/gym-requests/me")); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo consultar el estado"); }
    finally { setLoadingRequests(false); }
  }, []);

  useFocusEffect(useCallback(() => { void loadRequests(); void refreshProfile(); }, [loadRequests, refreshProfile]));

  async function search() {
    if (query.trim().length < 2) { setError("Escribí al menos dos letras para buscar."); return; }
    setSearching(true);
    setError("");
    setNotice("");
    try { setGyms(await apiRequest<GymSummary[]>(`/api/mobile/gyms?name=${encodeURIComponent(query.trim())}`)); }
    catch (searchError) { setError(searchError instanceof Error ? searchError.message : "No se pudo buscar gimnasios"); }
    finally { setSearching(false); }
  }

  async function requestJoin(gym: GymSummary) {
    setBusyGymId(gym.id);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/mobile/gym-requests", { method: "POST", body: JSON.stringify({ gymId: gym.id }) });
      setNotice(`Solicitud enviada a ${gym.name}. El gimnasio debe aprobarla.`);
      await loadRequests();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "No se pudo enviar la solicitud"); }
    finally { setBusyGymId(""); }
  }

  const pendingRequest = requests.find((request) => request.status === "PENDING");
  const canRequest = !profile?.gymId && !pendingRequest;

  return <Screen>
    <SectionTitle eyebrow="Tu gimnasio" title="Encontrá tu lugar" detail="Buscá por nombre y enviá una solicitud de vinculación. La aprobación la realiza el gimnasio." />
    {profile?.gymId ? <InlineMessage tone="success">Ya estás vinculado a un gimnasio. Para el MVP solo se permite uno por socio.</InlineMessage> : null}
    {error ? <InlineMessage>{error}</InlineMessage> : null}
    {notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
    <View style={styles.searchRow}><TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => void search()} returnKeyType="search" placeholder="Ej. Iron Gym" placeholderTextColor="#9ba39a" style={styles.searchInput} autoCorrect={false} /><Pressable onPress={() => void search()} disabled={searching} style={styles.searchButton}>{searching ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.searchButtonText}>Buscar</Text>}</Pressable></View>
    {gyms.length > 0 ? <View style={styles.results}><Text style={styles.resultsHeading}>Resultados · {gyms.length}</Text>{gyms.map((gym) => {
      const request = requests.find((item) => item.gym.id === gym.id && item.status === "PENDING");
      return <View style={styles.gymCard} key={gym.id}><View style={[styles.gymMark, gym.color ? { backgroundColor: gym.color } : null]}><Text style={styles.gymMarkText}>{gym.name.slice(0, 1).toUpperCase()}</Text></View><View style={styles.gymInfo}><Text style={styles.gymName}>{gym.name}</Text><Text style={styles.gymAddress}>{gym.address}</Text></View>{request ? <Text style={styles.pendingTag}>Pendiente</Text> : <Pressable onPress={() => void requestJoin(gym)} disabled={!canRequest || busyGymId === gym.id} style={[styles.requestButton, (!canRequest || busyGymId === gym.id) && styles.requestDisabled]}><Text style={styles.requestButtonText}>{busyGymId === gym.id ? "…" : "Solicitar"}</Text></Pressable>}</View>;
    })}</View> : null}
    <View style={styles.statusSection}><Text style={styles.resultsHeading}>Mis solicitudes</Text>{loadingRequests ? <ActivityIndicator color={colors.forest} /> : requests.length === 0 ? <Text style={styles.emptyText}>Todavía no enviaste solicitudes.</Text> : requests.map((request) => <View style={styles.statusRow} key={request.id}><View style={styles.statusCopy}><Text style={styles.gymName}>{request.gym.name}</Text><Text style={styles.gymAddress}>{request.gym.address}</Text></View><Text style={[styles.statusLabel, request.status === "APPROVED" ? styles.approved : request.status === "REJECTED" ? styles.rejected : styles.pending]}>{request.status === "APPROVED" ? "Aprobada" : request.status === "REJECTED" ? "Rechazada" : "Pendiente"}</Text></View>)}</View>
  </Screen>;
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: { flex: 1, height: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.white, color: colors.ink, paddingHorizontal: 13, fontSize: 13 },
  searchButton: { width: 84, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.leaf },
  searchButtonText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  results: { gap: 8 },
  resultsHeading: { color: colors.ink, fontSize: 13, fontWeight: "800", marginBottom: 2 },
  gymCard: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, padding: 11 },
  gymMark: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: colors.greenWash },
  gymMarkText: { color: colors.forest, fontSize: 17, fontWeight: "900" },
  gymInfo: { flex: 1, gap: 4 },
  gymName: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  gymAddress: { color: colors.muted, fontSize: 10 },
  requestButton: { borderRadius: 7, backgroundColor: colors.forestDark, paddingVertical: 9, paddingHorizontal: 11 },
  requestButtonText: { color: colors.white, fontSize: 10, fontWeight: "800" },
  requestDisabled: { opacity: 0.45 },
  pendingTag: { color: "#82723c", borderRadius: 5, backgroundColor: "#f6f0dc", paddingVertical: 6, paddingHorizontal: 8, fontSize: 9, fontWeight: "800" },
  statusSection: { gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 16 },
  emptyText: { color: colors.muted, fontSize: 11, paddingVertical: 8 },
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line },
  statusCopy: { flex: 1, gap: 4 },
  statusLabel: { overflow: "hidden", borderRadius: 5, paddingVertical: 5, paddingHorizontal: 8, fontSize: 9, fontWeight: "800" },
  pending: { color: "#82723c", backgroundColor: "#f6f0dc" },
  approved: { color: colors.forest, backgroundColor: colors.greenWash },
  rejected: { color: colors.red, backgroundColor: colors.redWash },
});