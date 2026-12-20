export type UserRole = "SUPER_ADMIN" | "PROPIETARIO" | "ENTRENADOR" | "SOCIO";

export interface AuthProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  gymId: string | null;
}

export interface GymSummary {
  id: string;
  name: string;
  address: string;
  logoUrl: string | null;
  color: string | null;
}

export interface GymJoinRequest {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedAt: string;
  reviewedAt: string | null;
  gym: { id: string; name: string; address: string };
}

export interface MembershipInfo {
  status: "SIN_MEMBRESIA" | "AL_DIA" | "PROXIMA_A_VENCER" | "VENCIDA";
  expiresAt: string | null;
  withinGracePeriod: boolean;
  plan: { name: string; price: string; durationDays: number; gracePeriodDays: number } | null;
}

export interface ExerciseDetails {
  id: string;
  name: string;
  description: string | null;
  mediaUrl: string | null;
}

export interface RoutineExercise {
  id: string;
  dayLabel: string;
  position: number;
  sets: number;
  repetitions: string;
  load: string | null;
  restSeconds: number | null;
  exercise: ExerciseDetails;
}

export interface AssignedRoutine {
  id: string;
  title: string;
  description: string | null;
  exercises: RoutineExercise[];
}