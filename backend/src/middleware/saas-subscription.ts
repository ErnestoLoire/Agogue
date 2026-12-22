import { GymSubscriptionStatus, UserRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";

interface SubscriptionFields {
  subscriptionStatus: GymSubscriptionStatus;
  trialEndsAt: Date;
  subscriptionEndsAt: Date | null;
}

export function isGymSubscriptionEnabled(subscription: SubscriptionFields, now: Date): boolean {
  if (
    subscription.subscriptionStatus === GymSubscriptionStatus.SUSPENDED
    || subscription.subscriptionStatus === GymSubscriptionStatus.EXPIRED
  ) {
    return false;
  }

  const periodEndsAt = subscription.subscriptionStatus === GymSubscriptionStatus.FREE_TRIAL
    ? subscription.trialEndsAt
    : subscription.subscriptionEndsAt ?? subscription.trialEndsAt;
  return periodEndsAt > now;
}

export function isOwnerSubscriptionRequest(request: Pick<Request, "method" | "originalUrl">): boolean {
  if (request.method !== "GET") return false;
  const pathname = new URL(request.originalUrl, "http://localhost").pathname;
  return pathname === "/api/saas/owner/subscription";
}

function deny(response: Response, code: string, error: string): void {
  response.status(403).json({ code, error });
}

export async function requireActiveGymSubscription(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const user = request.authUser;
  if (!user) {
    response.status(401).json({ error: "Autenticación requerida" });
    return;
  }
  if (user.role === UserRole.SUPER_ADMIN) {
    next();
    return;
  }
  if (
    user.role === UserRole.PROPIETARIO
    && isOwnerSubscriptionRequest(request)
  ) {
    next();
    return;
  }
  if (!user.gymId) {
    if (user.role === UserRole.SOCIO) {
      next();
      return;
    }
    deny(response, "GYM_NOT_ASSOCIATED", "El usuario no tiene un gimnasio asociado");
    return;
  }

  try {
    const gym = await prisma.gym.findUnique({
      where: { id: user.gymId },
      select: {
        subscriptionStatus: true,
        trialEndsAt: true,
        subscriptionEndsAt: true,
      },
    });
    if (!gym || !isGymSubscriptionEnabled(gym, new Date())) {
      deny(response, "GYM_SUBSCRIPTION_INACTIVE", "La suscripción del gimnasio no está activa");
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}
