export const apiBaseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

export type UserRole = "SUPER_ADMIN" | "PROPIETARIO" | "ENTRENADOR" | "SOCIO";
export interface AuthUser { id: string; email: string; firstName: string; lastName: string; role: UserRole; gymId: string | null }
export interface Session { accessToken: string; user: AuthUser }
export interface GymSummary {
  id: string; name: string; slug: string; address: string;
  subscriptionPlan: "FREE_TRIAL" | "BASICO" | "PRO" | "FULL";
  subscriptionStatus: "FREE_TRIAL" | "ACTIVE" | "SUSPENDED" | "EXPIRED";
  daysRemaining: number; bonusDays: number;
}
export interface MemberSummary {
  id: string; firstName: string; lastName: string; email: string;
  membershipStatus: "ACTIVE" | "OVERDUE" | "NO_MEMBERSHIP";
  expiresAt: string | null; planName: string | null; withinGracePeriod: boolean;
}
export interface DashboardMetrics { totalMembers: number; activeMembers: number; overdueMembers: number; withinGracePeriod: number }
export interface PlanSummary { id: string; name: string; description: string | null; price: string; durationDays: number; gracePeriodDays: number; isActive: boolean }
export interface JoinRequestSummary {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  user: { id: string; firstName: string; lastName: string; email: string; createdAt: string };
}
export interface PaymentSummary {
  id: string;
  amount: string;
  method: "CASH" | "MERCADO_PAGO";
  status: "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED";
  planDurationDays: number;
  paidAt: string | null;
  createdAt: string;
  membership: { plan: { name: string } };
}
export interface TrainerSummary { id: string; email: string; firstName: string; lastName: string; isActive: boolean; createdAt: string }
export interface ExerciseSummary { id: string; name: string; description: string | null; mediaUrl: string | null; isCustom: boolean }
export interface RoutineExerciseInput { exerciseId: string; dayLabel: string; position: number; sets: number; repetitions: string; load?: number; restSeconds?: number }
export interface RoutineSummary {
  id: string; title: string; description: string | null; isTemplate: boolean; assignedToId: string | null; sourceRoutineId: string | null;
  assignedTo?: { id: string; firstName: string; lastName: string } | null;
  exercises: Array<RoutineExerciseInput & { id: string; load: string | null; exercise: ExerciseSummary }>;
}

export async function apiRequest<T>(path: string, session?: Session, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (session) headers.set("Authorization", `Bearer ${session.accessToken}`);
  const response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers });
  const body = await response.json().catch(() => null) as { error?: string } | T | null;
  if (!response.ok) {
    const message = body && typeof body === "object" && "error" in body ? body.error : `Error HTTP ${response.status}`;
    throw new Error(message || `Error HTTP ${response.status}`);
  }
  return body as T;
}

export function displayDate(date: string | null): string {
  return date ? new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(date)) : "Sin membresía";
}

export function formatMoney(amount: string | number): string {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(amount));
}