import { UserRole } from "@prisma/client";
import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireGym, requireRoles } from "../middleware/auth";

export const mobileRouter = Router();

mobileRouter.get("/gyms", requireRoles(UserRole.SOCIO), async (request, response) => {
  const parsed = z.string().trim().min(1).max(80).safeParse(request.query.name);
  if (!parsed.success) {
    response.status(400).json({ error: "Indicá un nombre para buscar gimnasios" });
    return;
  }
  const gyms = await prisma.gym.findMany({
    where: {
      name: { contains: parsed.data, mode: "insensitive" },
      subscriptionStatus: { in: ["ACTIVE", "FREE_TRIAL"] },
    },
    select: { id: true, name: true, address: true, logoUrl: true, color: true },
    take: 20,
    orderBy: { name: "asc" },
  });
  response.json(gyms);
});

const requestGymJoin = async (request: Request, response: Response): Promise<void> => {
  if (!request.authUser) return;
  if (request.authUser.gymId) {
    response.status(409).json({ error: "Para el MVP, cada socio puede pertenecer a un solo gimnasio" });
    return;
  }
  const parsed = z.object({ gymId: z.string().min(1) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Gimnasio inválido" });
    return;
  }
  const gym = await prisma.gym.findFirst({
    where: { id: parsed.data.gymId, subscriptionStatus: { in: ["ACTIVE", "FREE_TRIAL"] } },
    select: { id: true, name: true },
  });
  if (!gym) {
    response.status(404).json({ error: "Gimnasio no disponible" });
    return;
  }
  const pendingRequest = await prisma.gymJoinRequest.findFirst({
    where: { userId: request.authUser.id, status: "PENDING" },
    select: { id: true },
  });
  if (pendingRequest) {
    response.status(409).json({ error: "Ya tenés una solicitud pendiente" });
    return;
  }
  const joinRequest = await prisma.gymJoinRequest.create({
    data: { gymId: gym.id, userId: request.authUser.id },
    select: { id: true, status: true, requestedAt: true, gym: { select: { id: true, name: true, address: true } } },
  });
  response.status(202).json({ request: joinRequest });
};

mobileRouter.post("/gym-requests", requireRoles(UserRole.SOCIO), requestGymJoin);
mobileRouter.post("/gym", requireRoles(UserRole.SOCIO), requestGymJoin);

mobileRouter.get("/gym-requests/me", requireRoles(UserRole.SOCIO), async (request, response) => {
  if (!request.authUser) return;
  const joinRequests = await prisma.gymJoinRequest.findMany({
    where: { userId: request.authUser.id },
    select: { id: true, status: true, requestedAt: true, reviewedAt: true, gym: { select: { id: true, name: true, address: true } } },
    orderBy: { requestedAt: "desc" },
    take: 10,
  });
  response.json(joinRequests);
});

mobileRouter.get("/membership", requireRoles(UserRole.SOCIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;
  const membership = await prisma.membership.findFirst({
    where: { gymId, userId: request.authUser.id },
    include: { plan: { select: { name: true, price: true, durationDays: true, gracePeriodDays: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (!membership) {
    response.json({ status: "SIN_MEMBRESIA", expiresAt: null, plan: null, withinGracePeriod: false });
    return;
  }
  const now = new Date();
  const graceEndsAt = new Date(membership.expiresAt.getTime() + membership.plan.gracePeriodDays * 86_400_000);
  const isExpired = membership.expiresAt < now || membership.status !== "ACTIVE";
  const daysUntilExpiry = Math.ceil((membership.expiresAt.getTime() - now.getTime()) / 86_400_000);
  response.json({
    status: isExpired ? "VENCIDA" : daysUntilExpiry <= 3 ? "PROXIMA_A_VENCER" : "AL_DIA",
    expiresAt: membership.expiresAt,
    withinGracePeriod: isExpired && graceEndsAt >= now,
    plan: membership.plan,
  });
});

mobileRouter.get("/routine", requireRoles(UserRole.SOCIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;
  const routine = await prisma.routine.findFirst({
    where: { gymId, assignedToId: request.authUser.id, isActive: true, isTemplate: false },
    include: {
      exercises: {
        orderBy: [{ dayLabel: "asc" }, { position: "asc" }],
        include: { exercise: { select: { id: true, name: true, description: true, mediaUrl: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  response.json({ routine });
});

mobileRouter.post("/workouts", requireRoles(UserRole.SOCIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;
  const parsed = z.object({ routineId: z.string().min(1), date: z.string().datetime().optional() }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Rutina o fecha inválida" });
    return;
  }
  const routine = await prisma.routine.findFirst({
    where: { id: parsed.data.routineId, gymId, assignedToId: request.authUser.id, isActive: true, isTemplate: false },
    select: { id: true },
  });
  if (!routine) {
    response.status(404).json({ error: "Rutina asignada no encontrada" });
    return;
  }
  const workout = await prisma.workoutLog.create({
    data: { gymId, userId: request.authUser.id, routineId: routine.id, date: parsed.data.date ? new Date(parsed.data.date) : new Date() },
    select: { id: true, routineId: true, date: true },
  });
  response.status(201).json(workout);
});