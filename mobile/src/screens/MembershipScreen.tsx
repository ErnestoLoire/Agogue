import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as WebBrowser from "expo-web-browser";
import { apiRequest } from "../lib/api";
import type { MembershipInfo } from "../lib/types";
import { InlineMessage, PrimaryButton, Screen, SectionTitle } from "../components/UI";
import { colors } from "../theme";

interface PayResponse {
  mock?: boolean;
  status?: string;
  initPoint?: string;
}

export function MembershipScreen() {
  const [membership, setMembership] = useState<MembershipInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try { setMembership(await apiRequest<MembershipInfo>("/api/mobile/membership")); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la membresía"); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function payQuota() {
    setPaying(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<PayResponse>("/api/mobile/payments/pay", { method: "POST", body: JSON.stringify({}) });
      if (result.initPoint) {
        await WebBrowser.openBrowserAsync(result.initPoint);
        await load();
        setNotice("Si completaste el pago en Mercado Pago, tu membresía se actualiza automáticamente.");
        return;
      }
      await load();
      setNotice(result.mock ? "Pago simulado aprobado. Tu membresía quedó activa." : "Pago aprobado. Tu membresía quedó activa.");
    } catch (payError) { setError(payError instanceof Error ? payError.message : "No se pudo iniciar el pago"); }
    finally { setPaying(false); }
  }

  const statusLabel = membership?.status === "AL_DIA" ? "Al día" : membership?.status === "PROXIMA_A_VENCER" ? "Próxima a vencer" : membership?.status === "VENCIDA" ? "Vencida" : "Sin membresía";
  const statusColor = membership?.status === "AL_DIA" ? colors.forest : membership?.status === "PROXIMA_A_VENCER" ? "#897643" : colors.red;

  return <Screen scroll={false}>
    <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={colors.forest} />}>
      <SectionTitle eyebrow="Tu cuenta" title="Mi membresía" detail="Consultá la vigencia de tu plan en el gimnasio." />
      {error ? <InlineMessage>{error}</InlineMessage> : null}
      {notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
      {loading ? <ActivityIndicator color={colors.forest} /> : membership ? <View style={styles.card}>
        <View style={styles.cardHeader}><Text style={styles.eyebrow}>ESTADO</Text><Text style={[styles.status, { color: statusColor }]}>{statusLabel}</Text></View>
        <Text style={styles.planName}>{membership.plan?.name ?? "Sin plan asignado"}</Text>
        {membership.plan ? <Text style={styles.price}>${Number(membership.plan.price).toLocaleString("es-AR")} <Text style={styles.period}>/ {membership.plan.durationDays} días</Text></Text> : null}
        <View style={styles.divider} />
        <View style={styles.infoRow}><Text style={styles.infoLabel}>Vencimiento</Text><Text style={styles.infoValue}>{membership.expiresAt ? new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(membership.expiresAt)) : "Sin fecha"}</Text></View>
        {membership.withinGracePeriod ? <InlineMessage tone="info">Tu membresía está vencida, pero seguís dentro del período de gracia del gimnasio.</InlineMessage> : null}
        {membership.status === "SIN_MEMBRESIA" ? <InlineMessage tone="info">Pedile al personal del gimnasio que te asigne un plan.</InlineMessage> : null}
        {membership.plan ? <PrimaryButton title={paying ? "Procesando pago…" : "Pagar cuota"} onPress={() => void payQuota()} loading={paying} /> : null}
      </View> : null}
      <Text style={styles.note}>Si tu gimnasio habilitó Mercado Pago, podés renovar tu cuota desde acá.</Text>
    </ScrollView>
  </Screen>;
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, padding: 21, gap: 16 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: 15, backgroundColor: colors.white, padding: 17, gap: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eyebrow: { color: "#87927e", fontSize: 9, fontWeight: "800" },
  status: { fontSize: 10, fontWeight: "800" },
  planName: { color: colors.ink, fontSize: 21, fontWeight: "800" },
  price: { color: colors.forest, fontSize: 18, fontWeight: "800" },
  period: { color: colors.muted, fontSize: 11, fontWeight: "500" },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 2 },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  infoLabel: { color: colors.muted, fontSize: 11 },
  infoValue: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  note: { color: colors.muted, fontSize: 10, lineHeight: 16 },
});