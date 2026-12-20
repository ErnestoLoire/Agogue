import { UserRole } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireGym, requireRoles } from "../middleware/auth";

export const trainersRouter = Router();

trainersRouter.get("/", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const trainers = await prisma.user.findMany({
    where: { gymId, role: UserRole.ENTRENADOR },
    select: { id: true, email: true, firstName: true, lastName: true, isActive: true, createdAt: true },
    orderBy: [{ isActive: "desc" }, { firstName: "asc" }],
  });
  response.json(trainers);
});

const trainerSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
});

trainersRouter.post("/", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const parsed = trainerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos del entrenador inválidos", details: parsed.error.flatten() });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (existing) {
    response.status(409).json({ error: "Ya existe un usuario con ese correo" });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    response.status(503).json({ error: "La invitación requiere configurar SUPABASE_SERVICE_ROLE_KEY en el backend" });
    return;
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: invited, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(parsed.data.email, {
    data: { first_name: parsed.data.firstName, last_name: parsed.data.lastName, role: UserRole.ENTRENADOR },
  });
  if (inviteError || !invited.user) {
    response.status(502).json({ error: inviteError?.message ?? "No se pudo enviar la invitación" });
    return;
  }

  try {
    const trainer = await prisma.user.create({
      data: {
        gymId,
        authUserId: invited.user.id,
        email: parsed.data.email,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        role: UserRole.ENTRENADOR,
      },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true, isActive: true },
    });
    response.status(201).json({ trainer, invitationSent: true });
  } catch (error) {
    await supabaseAdmin.auth.admin.deleteUser(invited.user.id);
    throw error;
  }
});