import { UserRole } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { panelRoles, requireGym, requireRoles } from "../middleware/auth";

export const salonRouter = Router();
const salonExitRoles = panelRoles;

async function findCurrentRoutine(gymId: string, userId: string) {
  return prisma.routine.findFirst({
    where: { gymId, assignedToId: userId, isTemplate: false, isActive: true },
    include: {
      exercises: {
        orderBy: [{ dayLabel: "asc" }, { position: "asc" }],
        include: { exercise: { select: { name: true, description: true, mediaUrl: true } } },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

function routineForSalon(routine: Awaited<ReturnType<typeof findCurrentRoutine>>) {
  if (!routine) return null;
  return {
    id: routine.id,
    title: routine.title,
    description: routine.description,
    exercises: routine.exercises.map((item) => ({
      dayLabel: item.dayLabel,
      position: item.position,
      sets: item.sets,
      repetitions: item.repetitions,
      load: item.load,
      restSeconds: item.restSeconds,
      exercise: item.exercise,
    })),
  };
}

salonRouter.post("/check-in", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const parsed = z.object({ dni: z.string().trim().regex(/^\d{7,10}$/) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Ingresá un DNI válido" });
    return;
  }
  const member = await prisma.user.findFirst({
    where: { gymId, dni: parsed.data.dni, role: UserRole.SOCIO, isActive: true },
    select: { id: true, firstName: true },
  });
  if (!member) {
    response.status(404).json({ error: "No encontramos un socio activo con ese DNI" });
    return;
  }
  const checkedInAt = new Date();
  const salonSession = await prisma.salonSession.create({
    data: { gymId, userId: member.id, checkedInAt, expiresAt: new Date(checkedInAt.getTime() + 3 * 60 * 60 * 1000) },
    select: { id: true, expiresAt: true },
  });
  const routine = await findCurrentRoutine(gymId, member.id);
  response.status(201).json({
    sessionId: salonSession.id,
    firstName: member.firstName,
    expiresAt: salonSession.expiresAt,
    routine: routineForSalon(routine),
  });
});

salonRouter.get("/presence", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const activeSessions = await prisma.salonSession.findMany({
    where: { gymId, expiresAt: { gt: new Date() } },
    select: { id: true, userId: true, expiresAt: true, user: { select: { firstName: true } } },
    orderBy: { checkedInAt: "desc" },
  });
  const latestByUser = new Map<string, { sessionId: string; firstName: string }>();
  for (const activeSession of activeSessions) {
    if (!latestByUser.has(activeSession.userId)) {
      latestByUser.set(activeSession.userId, {
        sessionId: activeSession.id,
        firstName: activeSession.user.firstName,
      });
    }
  }
  response.json([...latestByUser.values()]);
});

salonRouter.get("/sessions/:id/routine", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const sessionId = request.params.id;
  if (typeof sessionId !== "string") {
    response.status(400).json({ error: "Sesión inválida" });
    return;
  }
  const salonSession = await prisma.salonSession.findFirst({
    where: { id: sessionId, gymId, expiresAt: { gt: new Date() } },
    select: { userId: true },
  });
  if (!salonSession) {
    response.status(404).json({ error: "La asistencia ya expiró" });
    return;
  }
  response.json({ routine: routineForSalon(await findCurrentRoutine(gymId, salonSession.userId)) });
});

const exitSchema = z.object({ password: z.string().min(1).max(256) });

salonRouter.post("/exit", requireRoles(...salonExitRoles), async (request, response) => {
  if (!request.authUser) return;
  const parsed = exitSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Ingresá la contraseña del responsable" });
    return;
  }

  if (process.env.NODE_ENV !== "production" && process.env.DEV_AUTH_ENABLED === "true") {
    const expected = process.env.DEV_SALON_EXIT_PASSWORD;
    if (!expected) {
      response.status(503).json({ error: "Configurá DEV_SALON_EXIT_PASSWORD para probar la salida del salón" });
      return;
    }
    const suppliedBuffer = Buffer.from(parsed.data.password);
    const expectedBuffer = Buffer.from(expected);
    if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
      response.status(403).json({ error: "Contraseña incorrecta" });
      return;
    }
    response.json({ canExit: true });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    response.status(503).json({ error: "Supabase Auth no está configurado" });
    return;
  }
  const linkedUser = await prisma.user.findUnique({
    where: { id: request.authUser.id },
    select: { authUserId: true },
  });
  if (!linkedUser?.authUserId) {
    response.status(403).json({ error: "No hay una cuenta de autenticación asociada" });
    return;
  }
  const supabase = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInWithPassword({ email: request.authUser.email, password: parsed.data.password });
  if (error || data.user?.id !== linkedUser.authUserId) {
    response.status(403).json({ error: "Contraseña incorrecta" });
    return;
  }
  response.json({ canExit: true });
});