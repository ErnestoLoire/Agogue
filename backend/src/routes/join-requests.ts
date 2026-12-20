import { Prisma, UserRole } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { sendJoinApprovedEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { panelRoles, requireGym, requireRoles } from "../middleware/auth";

export const joinRequestsRouter = Router();

joinRequestsRouter.get("/", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const requests = await prisma.gymJoinRequest.findMany({
    where: { gymId, status: "PENDING" },
    select: {
      id: true,
      status: true,
      requestedAt: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true, createdAt: true } },
    },
    orderBy: { requestedAt: "asc" },
  });
  response.json(requests);
});

const reviewSchema = z.object({ action: z.enum(["APPROVE", "REJECT"]) });

joinRequestsRouter.post("/:id/review", requireRoles(...panelRoles), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const requestId = request.params.id;
  if (typeof requestId !== "string") {
    response.status(400).json({ error: "Identificador de solicitud inválido" });
    return;
  }
  const parsed = reviewSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "La decisión debe ser APPROVE o REJECT" });
    return;
  }

  try {
    const outcome = await prisma.$transaction(async (transaction) => {
      const joinRequest = await transaction.gymJoinRequest.findFirst({
        where: { id: requestId, gymId, status: "PENDING" },
        select: { id: true, userId: true },
      });
      if (!joinRequest) return "NOT_FOUND" as const;

      if (parsed.data.action === "APPROVE") {
        const linkedUser = await transaction.user.updateMany({
          where: { id: joinRequest.userId, gymId: null, role: UserRole.SOCIO, isActive: true },
          data: { gymId },
        });
        if (linkedUser.count !== 1) return "ALREADY_LINKED" as const;
      }

      const updatedRequest = await transaction.gymJoinRequest.updateMany({
        where: { id: joinRequest.id, gymId, status: "PENDING" },
        data: { status: parsed.data.action === "APPROVE" ? "APPROVED" : "REJECTED", reviewedAt: new Date() },
      });
      if (updatedRequest.count !== 1) throw new Error("JOIN_REQUEST_RACE");
      return "UPDATED" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (outcome === "NOT_FOUND") {
      response.status(404).json({ error: "La solicitud no existe o ya fue revisada" });
      return;
    }
    if (outcome === "ALREADY_LINKED") {
      response.status(409).json({ error: "El socio ya está vinculado a un gimnasio o fue desactivado" });
      return;
    }

    const updatedRequest = await prisma.gymJoinRequest.findUnique({
      where: { id: requestId },
      select: {
        id: true,
        status: true,
        reviewedAt: true,
        user: { select: { email: true, firstName: true } },
        gym: { select: { name: true } },
      },
    });
    if (parsed.data.action === "APPROVE" && updatedRequest) {
      void sendJoinApprovedEmail({
        to: updatedRequest.user.email,
        firstName: updatedRequest.user.firstName,
        gymName: updatedRequest.gym.name,
      });
    }
    response.json({
      request: updatedRequest
        ? { id: updatedRequest.id, status: updatedRequest.status, reviewedAt: updatedRequest.reviewedAt }
        : null,
    });
  } catch (error) {
    if (error instanceof Error && (error.message === "JOIN_REQUEST_RACE" || ("code" in error && error.code === "P2034"))) {
      response.status(409).json({ error: "La solicitud fue procesada en paralelo. Actualizá la lista." });
      return;
    }
    throw error;
  }
});