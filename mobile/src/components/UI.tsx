import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { colors } from "../theme";

export function Screen({ children, scroll = true, ...props }: ViewProps & { children: React.ReactNode; scroll?: boolean }) {
  return <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
    <StatusBar style="dark" />
    {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} {...props}>{children}</ScrollView> : <View style={[styles.content, props.style]}>{children}</View>}
  </SafeAreaView>;
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return <View style={styles.brandRow}><View style={styles.brandMark}><Text style={styles.brandMarkText}>A</Text></View><View><Text style={styles.brandName}>agog<Text style={styles.brandAccent}>ué</Text></Text>{!compact && <Text style={styles.brandCaption}>ENTRENÁ A TU MANERA</Text>}</View></View>;
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return <View style={styles.fieldWrap}><Text style={styles.label}>{label}</Text><TextInput placeholderTextColor="#9ba39a" style={[styles.input, error ? styles.inputError : null]} {...props} />{error ? <Text style={styles.fieldError}>{error}</Text> : null}</View>;
}

export function PrimaryButton({ title, onPress, loading = false, disabled = false, variant = "primary" }: {
  title: string; onPress: () => void; loading?: boolean; disabled?: boolean; variant?: "primary" | "secondary" | "ghost";
}) {
  return <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [styles.button, styles[`button_${variant}`], pressed && styles.buttonPressed, (disabled || loading) && styles.buttonDisabled]}>
    {loading ? <ActivityIndicator color={variant === "primary" ? colors.ink : colors.forest} /> : <Text style={[styles.buttonText, styles[`buttonText_${variant}`]]}>{title}</Text>}
  </Pressable>;
}

export function InlineMessage({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "success" | "info" }) {
  return <View style={[styles.message, styles[`message_${tone}`]]}><Text style={[styles.messageText, styles[`messageText_${tone}`]]}>{children}</Text></View>;
}

export function SectionTitle({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  return <View style={styles.sectionTitle}>{eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}<Text style={styles.heading}>{title}</Text>{detail ? <Text style={styles.detail}>{detail}</Text> : null}</View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 36, gap: 18 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  brandMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  brandName: { color: colors.ink, fontSize: 22, fontWeight: "800", letterSpacing: 0 },
  brandAccent: { color: "#789940" },
  brandCaption: { color: colors.muted, fontSize: 8, fontWeight: "800", letterSpacing: 1.1, marginTop: 1 },
  fieldWrap: { gap: 7 },
  label: { color: "#4e594d", fontSize: 12, fontWeight: "700" },
  input: { height: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.white, color: colors.ink, paddingHorizontal: 13, fontSize: 14 },
  inputError: { borderColor: colors.red },
  fieldError: { color: colors.red, fontSize: 10 },
  button: { minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  button_primary: { backgroundColor: colors.leaf },
  button_secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  button_ghost: { backgroundColor: "transparent" },
  buttonText: { fontSize: 13, fontWeight: "800" },
  buttonText_primary: { color: colors.ink },
  buttonText_secondary: { color: colors.forest },
  buttonText_ghost: { color: colors.forest },
  buttonPressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  buttonDisabled: { opacity: 0.55 },
  message: { borderWidth: 1, borderRadius: 9, padding: 12 },
  message_error: { borderColor: "#efd3cd", backgroundColor: colors.redWash },
  message_success: { borderColor: "#dce8c8", backgroundColor: colors.greenWash },
  message_info: { borderColor: "#dce5eb", backgroundColor: colors.blue },
  messageText: { fontSize: 12, lineHeight: 18 },
  messageText_error: { color: colors.red },
  messageText_success: { color: colors.forest },
  messageText_info: { color: "#526979" },
  sectionTitle: { gap: 5 },
  eyebrow: { color: "#829075", fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
  heading: { color: colors.ink, fontSize: 26, fontWeight: "800" },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});