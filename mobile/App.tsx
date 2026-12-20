import { useEffect } from "react";
import * as Linking from "expo-linking";
import { AuthProvider } from "./src/auth/AuthContext";
import { AppNavigator } from "./src/navigation/AppNavigator";
import { supabase } from "./src/lib/supabase";

async function handleAuthLink(url: string | null): Promise<void> {
  if (!url) return;
  const parsed = Linking.parse(url);
  const params = parsed.queryParams ?? {};
  const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
  const hashParams = new URLSearchParams(hash);
  const code = typeof params.code === "string" ? params.code : hashParams.get("code");
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : hashParams.get("token_hash");
  const accessToken = typeof params.access_token === "string" ? params.access_token : hashParams.get("access_token");
  const refreshToken = typeof params.refresh_token === "string" ? params.refresh_token : hashParams.get("refresh_token");
  const type = typeof params.type === "string" ? params.type : hashParams.get("type");

  if (code) {
    await supabase.auth.exchangeCodeForSession(code);
    return;
  }
  if (accessToken && refreshToken) {
    await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return;
  }
  if (tokenHash && (type === "recovery" || type === "signup" || type === "email")) {
    await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  }
}

function AuthDeepLinks() {
  useEffect(() => {
    void Linking.getInitialURL().then((url) => handleAuthLink(url)).catch(() => undefined);
    const subscription = Linking.addEventListener("url", ({ url }) => { void handleAuthLink(url).catch(() => undefined); });
    return () => subscription.remove();
  }, []);
  return null;
}

export default function App() {
  return <AuthProvider><AuthDeepLinks /><AppNavigator /></AuthProvider>;
}
