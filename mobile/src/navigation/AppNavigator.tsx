import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { InlineMessage, PrimaryButton } from "../components/UI";
import { ForgotPasswordScreen, RegisterScreen, ResetPasswordScreen, SignInScreen } from "../screens/AuthScreens";
import { GymsScreen } from "../screens/GymsScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { MembershipScreen } from "../screens/MembershipScreen";
import { RoutineScreen } from "../screens/RoutineScreen";
import { colors } from "../theme";
import type { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

const screenOptions = {
  headerStyle: { backgroundColor: colors.paper },
  headerShadowVisible: false,
  headerTintColor: colors.ink,
  headerTitleStyle: { fontWeight: "800" as const, fontSize: 15 },
  contentStyle: { backgroundColor: colors.paper },
};

export function AppNavigator() {
  const { session, profile, loading, recoveryPending, authError } = useAuth();

  if (loading) return <LoadingScreen />;

  return <NavigationContainer>
    <Stack.Navigator key={session ? profile?.role ?? "profile-check" : recoveryPending ? "recovery" : "signed-out"} screenOptions={screenOptions}>
      {recoveryPending ? <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: "Nueva contraseña" }} /> : !session ? <>
        <Stack.Screen name="SignIn" component={SignInScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "Crear cuenta" }} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: "Recuperar acceso" }} />
      </> : profile?.role === "SOCIO" ? <>
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Gyms" component={GymsScreen} options={{ title: "Gimnasios" }} />
        <Stack.Screen name="Membership" component={MembershipScreen} options={{ title: "Mi membresía" }} />
        <Stack.Screen name="Routine" component={RoutineScreen} options={{ title: "Mi rutina" }} />
      </> : <Stack.Screen name="ProfileGate" options={{ title: "Verificando cuenta" }}>{() => <ProfileGate message={authError} />}</Stack.Screen>}
    </Stack.Navigator>
  </NavigationContainer>;
}

function LoadingScreen() {
  return <View style={styles.loading}><ActivityIndicator color={colors.forest} /><Text style={styles.loadingText}>Preparando tu espacio…</Text></View>;
}

function ProfileGate({ message }: { message: string }) {
  const { refreshProfile, signOut } = useAuth();
  const [error, setError] = useState(message);
  const [checking, setChecking] = useState(false);
  async function retry() {
    setChecking(true);
    try { await refreshProfile(); setError(""); }
    catch (refreshError) { setError(refreshError instanceof Error ? refreshError.message : "No se pudo validar tu perfil"); }
    finally { setChecking(false); }
  }
  return <View style={styles.gate}><Text style={styles.gateTitle}>No pudimos validar tu perfil</Text><Text style={styles.gateDetail}>El acceso a esta app está reservado a socios con perfil activo en AGOGUÉ.</Text>{error ? <InlineMessage>{error}</InlineMessage> : null}<PrimaryButton title="Reintentar" onPress={() => void retry()} loading={checking} /><PrimaryButton title="Cerrar sesión" variant="secondary" onPress={() => void signOut()} /></View>;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: colors.paper },
  loadingText: { color: colors.muted, fontSize: 12 },
  gate: { flex: 1, justifyContent: "center", padding: 22, gap: 13, backgroundColor: colors.paper },
  gateTitle: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  gateDetail: { color: colors.muted, fontSize: 13, lineHeight: 19 },
});