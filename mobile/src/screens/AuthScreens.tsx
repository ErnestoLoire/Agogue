import { useState, type PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import * as Linking from "expo-linking";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { publicApiRequest } from "../lib/api";
import { supabase, supabaseConfigMissing } from "../lib/supabase";
import type { RootStackParamList } from "../navigation/types";
import { colors } from "../theme";
import { Brand, Field, InlineMessage, PrimaryButton, Screen, SectionTitle } from "../components/UI";

type SignInProps = NativeStackScreenProps<RootStackParamList, "SignIn">;
type RegisterProps = NativeStackScreenProps<RootStackParamList, "Register">;
type ForgotProps = NativeStackScreenProps<RootStackParamList, "ForgotPassword">;
type ResetProps = NativeStackScreenProps<RootStackParamList, "ResetPassword">;

function AuthFrame({ children }: PropsWithChildren) {
  return <Screen><KeyboardAvoidingView style={styles.authFrame} behavior={Platform.OS === "ios" ? "padding" : undefined}><Brand />{children}</KeyboardAvoidingView></Screen>;
}

export function SignInScreen({ navigation }: SignInProps) {
  const { authError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (signInError) setError("No pudimos iniciar sesión. Revisá tu correo y contraseña.");
    setBusy(false);
  }

  return <AuthFrame>
    <SectionTitle eyebrow="Tu espacio de entrenamiento" title="Ingresá a AGOGUÉ" detail="Consultá tu rutina, membresía y progreso desde el salón o donde estés." />
    {supabaseConfigMissing ? <InlineMessage tone="info">Completá EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en mobile/.env para habilitar el acceso.</InlineMessage> : null}
    {error || authError ? <InlineMessage>{error || authError}</InlineMessage> : null}
    <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" placeholder="vos@correo.com" />
    <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry textContentType="password" placeholder="Tu contraseña" />
    <Pressable onPress={() => navigation.navigate("ForgotPassword")} style={styles.textButton}><Text style={styles.linkText}>Olvidé mi contraseña</Text></Pressable>
    <PrimaryButton title="Iniciar sesión" onPress={() => void submit()} loading={busy} disabled={supabaseConfigMissing || !email || !password} />
    <View style={styles.switchRow}><Text style={styles.mutedText}>¿Sos nuevo?</Text><Pressable onPress={() => navigation.navigate("Register")}><Text style={styles.linkText}>Crear cuenta de socio</Text></Pressable></View>
  </AuthFrame>;
}

export function RegisterScreen({ navigation }: RegisterProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dni, setDni] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmationRequired, setConfirmationRequired] = useState(false);

  async function submit() {
    if (!/^\d{7,10}$/.test(dni)) { setError("El DNI debe tener entre 7 y 10 números."); return; }
    setBusy(true);
    setError("");
    try {
      const result = await publicApiRequest<{ accessToken: string | null; emailConfirmationRequired: boolean }>("/api/auth/register/member", {
        method: "POST",
        body: JSON.stringify({
          firstName,
          lastName,
          dni,
          phone: phone || undefined,
          email: email.trim().toLowerCase(),
          password,
          redirectTo: Linking.createURL("auth/callback"),
        }),
      });
      if (result.emailConfirmationRequired) {
        setConfirmationRequired(true);
        return;
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (signInError) setError("La cuenta se creó. Iniciá sesión para continuar.");
    } catch (registerError) { setError(registerError instanceof Error ? registerError.message : "No se pudo crear la cuenta"); }
    finally { setBusy(false); }
  }

  if (confirmationRequired) return <AuthFrame><SectionTitle eyebrow="Verificación" title="Confirmá tu correo" detail={`Te enviamos un enlace a ${email}. Abrilo desde este dispositivo para activar tu cuenta.`} /><InlineMessage tone="success">Al confirmar, vas a volver a AGOGUÉ y podrás buscar tu gimnasio.</InlineMessage><PrimaryButton title="Volver al inicio de sesión" variant="secondary" onPress={() => navigation.replace("SignIn")} /></AuthFrame>;

  return <AuthFrame>
    <SectionTitle eyebrow="Cuenta de socio" title="Empezá a entrenar" detail="Registrate con los mismos datos que usarás para ingresar al gimnasio." />
    {supabaseConfigMissing ? <InlineMessage tone="info">Completá EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en mobile/.env para crear la cuenta.</InlineMessage> : null}
    {error ? <InlineMessage>{error}</InlineMessage> : null}
    <View style={styles.twoFields}><Field label="Nombre" value={firstName} onChangeText={setFirstName} autoCapitalize="words" textContentType="givenName" /><Field label="Apellido" value={lastName} onChangeText={setLastName} autoCapitalize="words" textContentType="familyName" /></View>
    <Field label="DNI" value={dni} onChangeText={(value) => setDni(value.replace(/\D/g, "").slice(0, 10))} keyboardType="number-pad" textContentType="none" placeholder="38456123" />
    <Field label="Teléfono (opcional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" textContentType="telephoneNumber" placeholder="351 555 1234" />
    <Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" placeholder="vos@correo.com" />
    <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" placeholder="Mínimo 8 caracteres" />
    <Text style={styles.hint}>Usá mayúscula, minúscula, número y símbolo.</Text>
    <PrimaryButton title="Crear cuenta" onPress={() => void submit()} loading={busy} disabled={supabaseConfigMissing || !firstName || !lastName || !dni || !email || password.length < 8} />
    <View style={styles.switchRow}><Text style={styles.mutedText}>¿Ya tenés cuenta?</Text><Pressable onPress={() => navigation.navigate("SignIn")}><Text style={styles.linkText}>Iniciar sesión</Text></Pressable></View>
  </AuthFrame>;
}

export function ForgotPasswordScreen({ navigation }: ForgotProps) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    const redirectTo = Linking.createURL("auth/callback");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
    if (resetError) setError("No se pudo enviar el enlace. Revisá el correo ingresado e intentá de nuevo.");
    else setSent(true);
    setBusy(false);
  }

  return <AuthFrame><SectionTitle eyebrow="Recuperación segura" title={sent ? "Revisá tu correo" : "Restablecer contraseña"} detail={sent ? `Enviamos un enlace de recuperación a ${email}.` : "Te enviamos un enlace para crear una contraseña nueva."} />{supabaseConfigMissing ? <InlineMessage tone="info">Completá EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en mobile/.env.</InlineMessage> : null}{error ? <InlineMessage>{error}</InlineMessage> : null}{!sent ? <><Field label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="emailAddress" placeholder="vos@correo.com" /><PrimaryButton title="Enviar enlace" onPress={() => void submit()} loading={busy} disabled={supabaseConfigMissing || !email} /></> : <InlineMessage tone="success">Abrí el enlace desde este dispositivo para volver a la app.</InlineMessage>}<PrimaryButton title="Volver al inicio de sesión" variant="ghost" onPress={() => navigation.navigate("SignIn")} /></AuthFrame>;
}

export function ResetPasswordScreen({ navigation }: ResetProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError("Usá 8 caracteres como mínimo, con mayúscula, minúscula, número y símbolo.");
      return;
    }
    if (password !== confirm) { setError("Las contraseñas no coinciden."); return; }
    setBusy(true);
    setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) setError("No se pudo actualizar la contraseña. Volvé a solicitar el enlace.");
    else {
      await supabase.auth.signOut();
      navigation.replace("SignIn");
    }
    setBusy(false);
  }

  return <AuthFrame><SectionTitle eyebrow="Recuperación" title="Elegí otra contraseña" detail="La nueva clave debe cumplir los requisitos de seguridad." />{error ? <InlineMessage>{error}</InlineMessage> : null}<Field label="Nueva contraseña" value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" placeholder="Nueva contraseña" /><Field label="Repetir contraseña" value={confirm} onChangeText={setConfirm} secureTextEntry textContentType="newPassword" placeholder="Repetí la contraseña" /><PrimaryButton title="Guardar contraseña" onPress={() => void submit()} loading={busy} disabled={!password || !confirm} /></AuthFrame>;
}

const styles = StyleSheet.create({
  authFrame: { flex: 1, justifyContent: "center", gap: 15 },
  textButton: { alignSelf: "flex-end", paddingVertical: 3 },
  linkText: { color: colors.forest, fontSize: 12, fontWeight: "800" },
  mutedText: { color: colors.muted, fontSize: 12 },
  switchRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, paddingVertical: 6 },
  twoFields: { flexDirection: "row", gap: 10 },
  hint: { marginTop: -10, color: colors.muted, fontSize: 10 },
});