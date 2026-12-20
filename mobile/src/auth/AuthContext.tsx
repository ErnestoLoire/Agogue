import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import type { Session } from "@supabase/supabase-js";
import { apiRequest } from "../lib/api";
import { supabase } from "../lib/supabase";
import type { AuthProfile } from "../lib/types";

interface AuthContextValue {
  session: Session | null;
  profile: AuthProfile | null;
  loading: boolean;
  recoveryPending: boolean;
  authError: string;
  clearRecovery: () => void;
  refreshProfile: () => Promise<AuthProfile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [authError, setAuthError] = useState("");

  const refreshProfile = useCallback(async (): Promise<AuthProfile | null> => {
    try {
      const result = await apiRequest<{ user: AuthProfile }>("/api/auth/me");
      if (result.user.role !== "SOCIO") {
        setAuthError("Esta aplicación es exclusiva para socios.");
        setProfile(null);
        await supabase.auth.signOut();
        return null;
      }
      setAuthError("");
      setProfile(result.user);
      return result.user;
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "No se pudo validar tu perfil.");
      setProfile(null);
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession) {
        setProfile(null);
        setRecoveryPending(false);
        setLoading(false);
        return;
      }
      if (event === "PASSWORD_RECOVERY") setRecoveryPending(true);
      setTimeout(() => {
        if (active) void refreshProfile().catch(() => undefined).finally(() => { if (active) setLoading(false); });
      }, 0);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError("No se pudo restaurar la sesión.");
      setSession(data.session);
      if (!data.session) {
        setLoading(false);
        return;
      }
      void refreshProfile().catch(() => undefined).finally(() => { if (active) setLoading(false); });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const value = useMemo<AuthContextValue>(() => ({
    session,
    profile,
    loading,
    recoveryPending,
    authError,
    clearRecovery: () => setRecoveryPending(false),
    refreshProfile,
    signOut: async () => { await supabase.auth.signOut(); setProfile(null); },
  }), [session, profile, loading, recoveryPending, authError, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return context;
}