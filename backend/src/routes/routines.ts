import { UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { panelRoles, requireGym, requireRoles } from "../middleware/auth";

export const routinesRouter = Router();

const exerciseFields = z.object({
  exerciseId: z.string().min(1),
  dayLabel: z.string().trim().min(1).max(40),
  position: z.number().int().min(0),
  sets: z.number().int().min(1).max(30),
  repetitions: z.string().trim().min(1).max(30),
  load: z.number().positive().max(1000).optional(),
  restSeconds: z.number().int().min(0).max(3600).optional(),
});

const routineSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  isTemplate: z.boolean().default(true),
  assignedToId: z.string().min(1).optional(),
  exercises: z.array(exerciseFields).min(1).max(100),
}).refine((value) => value.isTemplate ? !value.assignedToId : Boolean(value.assignedToId), {
  message: "Las plantillas no se asignan directamente y una rutina individual requiere un socio",
  path: ["assignedToId"],
}).refine((value) => value.isTemplate || !value.assignedToId || true);

const routineInclude = {
  exercises: {
    orderBy: [{ dayLabel: "asc" as const }, { position: "asc" as const }],
    include: { exercise: { select: { id: true, name: true, description: true, mediaUrl: true } } },
  },
  assignedTo: { select: { id: true, firstName: true, lastName: true } },
};

routinesRouter.get("/exercises", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const exercises = await prisma.exercise.findMany({
    where: { gymId },
    select: { id: true, name: true, description: true, mediaUrl: true, isCustom: true },
    orderBy: { name: "asc" },
  });
  response.json(exercises);
});

const createExerciseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  mediaUrl: z.string().url().optional().or(z.literal("")),
});

routinesRouter.post("/exercises", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const parsed = createExerciseSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos de ejercicio inválidos", details: parsed.error.flatten() });
    return;
  }
  const exercise = await prisma.exercise.create({
    data: { gymId, ...parsed.data, mediaUrl: parsed.data.mediaUrl || null, isCustom: true },
    select: { id: true, name: true, description: true, mediaUrl: true, isCustom: true },
  });
  response.status(201).json(exercise);
});

routinesRouter.get("/routines", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const routines = await prisma.routine.findMany({
    where: { gymId, isActive: true },
    include: routineInclude,
    orderBy: { updatedAt: "desc" },
  });
  response.json(routines);
});

routinesRouter.post("/routines", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;
  const parsed = routineSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos de rutina inválidos", details: parsed.error.flatten() });
    return;
  }

  const { exercises, assignedToId, ...routineFields } = parsed.data;
  if (!routineFields.isTemplate && assignedToId) {
    const member = await prisma.user.findFirst({ where: { id: assignedToId, gymId, role: UserRole.SOCIO, isActive: true } });
    if (!member) {
      response.status(404).json({ error: "Socio no encontrado en este gimnasio" });
      return;
    }
  }
  const exerciseIds = [...new Set(exercises.map((item) => item.exerciseId))];
  const exerciseCount = await prisma.exercise.count({ where: { gymId, id: { in: exerciseIds } } });
  if (exerciseCount !== exerciseIds.length) {
    response.status(400).json({ error: "Uno o más ejercicios no pertenecen a este gimnasio" });
    return;
  }

  const routine = await prisma.routine.create({
    data: {
      gymId,
      createdById: request.authUser.id,
      assignedToId: assignedToId ?? null,
      title: routineFields.title,
      description: routineFields.description,
      isTemplate: routineFields.isTemplate,
      exercises: {
        create: exercises.map((item) => ({ ...item })),
      },
    },
    include: routineInclude,
  });
  response.status(201).json(routine);
});

routinesRouter.delete("/routines/:id", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const routineId = request.params.id;
  if (typeof routineId !== "string") {
    response.status(400).json({ error: "Identificador de rutina inválido" });
    return;
  }
  const routine = await prisma.routine.findFirst({
    where: { id: routineId, gymId },
    select: { id: true, isTemplate: true, title: true },
  });
  if (!routine) {
    response.status(404).json({ error: "Rutina no encontrada en este gimnasio" });
    return;
  }
  const workoutLogs = await prisma.workoutLog.count({ where: { gymId, routineId: routine.id } });
  if (workoutLogs > 0) {
    response.status(409).json({ error: "No se puede eliminar: la rutina tiene entrenamientos registrados" });
    return;
  }

  await prisma.$transaction([
    prisma.routine.updateMany({
      where: { gymId, sourceRoutineId: routine.id },
      data: { sourceRoutineId: null },
    }),
    prisma.routine.deleteMany({ where: { id: routine.id, gymId } }),
  ]);

  response.json({
    deleted: true,
    id: routine.id,
    message: routine.isTemplate
      ? "Plantilla eliminada. Las rutinas ya asignadas se conservan sin vínculo a la plantilla."
      : "Rutina eliminada.",
  });
});

const cloneSchema = z.object({
  title: z.string().trim().min(2).max(100),
  assignedToId: z.string().min(1),
});

routinesRouter.post("/routines/:id/clone", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;
  const routineId = request.params.id;
  if (typeof routineId !== "string") {
    response.status(400).json({ error: "Identificador de plantilla inválido" });
    return;
  }
  const parsed = cloneSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Indicá el título y el socio para clonar la rutina" });
    return;
  }
  const [source, member] = await Promise.all([
    prisma.routine.findFirst({ where: { id: routineId, gymId, isTemplate: true, isActive: true }, include: { exercises: true } }),
    prisma.user.findFirst({ where: { id: parsed.data.assignedToId, gymId, role: UserRole.SOCIO, isActive: true } }),
  ]);
  if (!source) {
    response.status(404).json({ error: "Plantilla no encontrada en este gimnasio" });
    return;
  }
  if (!member) {
    response.status(404).json({ error: "Socio no encontrado en este gimnasio" });
    return;
  }

  const clone = await prisma.routine.create({
    data: {
      gymId,
      title: parsed.data.title,
      description: source.description,
      isTemplate: false,
      assignedToId: member.id,
      createdById: request.authUser.id,
      sourceRoutineId: source.id,
      exercises: {
        create: source.exercises.map(({ exerciseId, dayLabel, position, sets, repetitions, load, restSeconds }) => ({
          exerciseId, dayLabel, position, sets, repetitions, load, restSeconds,
        })),
      },
    },
    include: routineInclude,
  });
  response.status(201).json(clone);
});