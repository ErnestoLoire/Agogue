import { MembershipStatus, PaymentMethod, PaymentStatus, UserRole } from "@prisma/client";
import { Router } from "express";
import type { Request } from "express";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { decryptSecret, encryptSecret } from "../lib/encryption";
import { sendPaymentConfirmedEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { requireGym, requireRoles } from "../middleware/auth";

interface MpPayment {
  id: string | number;
  status: string;
  external_reference?: string | null;
  transaction_amount?: number;
  currency_id?: string;
}

function publicApiUrl(): string {
  return (process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? 3001}`).replace(/\/$/, "");
}

function webAppUrl(): string {
  return (process.env.WEB_APP_URL ?? "http://localhost:5174").replace(/\/$/, "");
}

async function completePayment(paymentId: string, externalPaymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      membership: {
        include: {
          plan: true,
          user: { select: { email: true, firstName: true } },
          gym: { select: { name: true } },
        },
      },
    },
  });
  if (!payment) return null;
  if (payment.status === PaymentStatus.APPROVED) {
    return { payment, membership: payment.membership };
  }

  const paidAt = new Date();
  const startsAt = payment.membership.expiresAt > paidAt ? payment.membership.expiresAt : paidAt;
  const expiresAt = new Date(startsAt.getTime() + payment.planDurationDays * 86_400_000);

  const result = await prisma.$transaction(async (transaction) => {
    const updatedPayment = await transaction.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.APPROVED, paidAt, externalPaymentId },
      select: { id: true, amount: true, status: true, paidAt: true, method: true, planDurationDays: true, externalPaymentId: true },
    });
    const updatedMembership = await transaction.membership.update({
      where: { id: payment.membershipId },
      data: { startsAt, expiresAt, status: MembershipStatus.ACTIVE },
      select: { id: true, status: true, startsAt: true, expiresAt: true },
    });
    return { payment: updatedPayment, membership: updatedMembership };
  });

  void sendPaymentConfirmedEmail({
    to: payment.membership.user.email,
    firstName: payment.membership.user.firstName,
    gymName: payment.membership.gym.name,
    planName: payment.membership.plan.name,
    amount: Number(payment.amount),
    expiresAt: expiresAt.toISOString(),
  });

  return result;
}

function isValidWebhookSignature(request: Request, paymentId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[mp-webhook] MP_WEBHOOK_SECRET no configurado en producción");
      return false;
    }
    return true;
  }
  const signature = request.header("x-signature");
  if (!signature) return false;
  const parts = new Map<string, string>();
  for (const chunk of signature.split(",")) {
    const separator = chunk.indexOf("=");
    if (separator > 0) parts.set(chunk.slice(0, separator).trim(), chunk.slice(separator + 1).trim());
  }
  const timestamp = parts.get("ts");
  const received = parts.get("v1");
  if (!timestamp || !received) return false;
  const requestId = request.header("x-request-id") ?? "";
  const manifest = `id:${paymentId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

export const paymentsRouter = Router();

paymentsRouter.get("/payments/mp-config", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { mpAccessToken: true } });
  response.json({
    mpConfigured: Boolean(gym?.mpAccessToken),
    paymentsMock: process.env.PAYMENTS_MOCK === "true",
    webhookUrl: `${publicApiUrl()}/api/payments/webhook`,
  });
});

paymentsRouter.put("/payments/mp-config", requireRoles(UserRole.PROPIETARIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId) return;
  const parsed = z.object({ accessToken: z.string().trim().min(10).max(500) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Ingresá un Access Token válido de Mercado Pago" });
    return;
  }
  await prisma.gym.update({
    where: { id: gymId },
    data: { mpAccessToken: encryptSecret(parsed.data.accessToken) },
  });
  response.json({ mpConfigured: true });
});

paymentsRouter.post("/mobile/payments/pay", requireRoles(UserRole.SOCIO), async (request, response) => {
  const gymId = requireGym(request, response);
  if (!gymId || !request.authUser) return;

  const membership = await prisma.membership.findFirst({
    where: { gymId, userId: request.authUser.id },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });
  if (!membership) {
    response.status(409).json({ error: "Todavía no tenés una membresía asignada. Pedile al gimnasio que te asigne un plan." });
    return;
  }

  const pendingPayment = await prisma.payment.create({
    data: {
      gymId,
      membershipId: membership.id,
      amount: membership.plan.price,
      method: PaymentMethod.MERCADO_PAGO,
      status: PaymentStatus.PENDING,
      planDurationDays: membership.plan.durationDays,
    },
    select: { id: true },
  });

  if (process.env.PAYMENTS_MOCK === "true") {
    const result = await completePayment(pendingPayment.id, `mock-${randomUUID()}`);
    response.status(201).json({
      mock: true,
      status: "APPROVED",
      paymentId: pendingPayment.id,
      expiresAt: result?.membership.expiresAt ?? null,
    });
    return;
  }

  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { name: true, mpAccessToken: true } });
  if (!gym?.mpAccessToken) {
    await prisma.payment.delete({ where: { id: pendingPayment.id } });
    response.status(409).json({ error: "El gimnasio todavía no habilitó los pagos online con Mercado Pago" });
    return;
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(gym.mpAccessToken);
  } catch (error) {
    console.error("[mp] No se pudo descifrar el token de Mercado Pago", error);
    await prisma.payment.delete({ where: { id: pendingPayment.id } });
    response.status(500).json({ error: "La configuración de Mercado Pago del gimnasio no es válida" });
    return;
  }

  let preference: { id?: string; init_point?: string };
  try {
    const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{
          id: membership.planId,
          title: `${membership.plan.name} - ${gym.name}`,
          quantity: 1,
          currency_id: "ARS",
          unit_price: Number(membership.plan.price),
        }],
        payer: { email: request.authUser.email },
        external_reference: pendingPayment.id,
        notification_url: `${publicApiUrl()}/api/payments/webhook`,
        back_urls: {
          success: `${webAppUrl()}/`,
          failure: `${webAppUrl()}/`,
          pending: `${webAppUrl()}/`,
        },
      }),
    });
    if (!mpResponse.ok) {
      console.error("[mp] preference error", mpResponse.status, await mpResponse.text().catch(() => ""));
      await prisma.payment.delete({ where: { id: pendingPayment.id } });
      response.status(502).json({ error: "Mercado Pago rechazó la solicitud de pago" });
      return;
    }
    preference = await mpResponse.json() as { id?: string; init_point?: string };
  } catch (error) {
    console.error("[mp] preference request failed", error);
    await prisma.payment.delete({ where: { id: pendingPayment.id } });
    response.status(502).json({ error: "No se pudo conectar con Mercado Pago" });
    return;
  }

  if (!preference.init_point) {
    console.error("[mp] preference without init_point", preference);
    await prisma.payment.delete({ where: { id: pendingPayment.id } });
    response.status(502).json({ error: "Mercado Pago no devolvió el link de pago" });
    return;
  }

  response.status(201).json({
    mock: false,
    status: "PENDING",
    paymentId: pendingPayment.id,
    preferenceId: preference.id ?? null,
    initPoint: preference.init_point,
  });
});

export const paymentsWebhookRouter = Router();

paymentsWebhookRouter.post("/webhook", async (request, response) => {
  try {
    const body = request.body as { data?: { id?: string | number }; type?: string } | undefined;
    const queryId = request.query["data.id"];
    const rawId = typeof queryId === "string"
      ? queryId
      : body?.data?.id !== undefined && body?.data?.id !== null
        ? String(body.data.id)
        : "";
    if (!rawId) {
      response.status(200).json({ ok: true, ignored: "sin id de pago" });
      return;
    }

    if (!isValidWebhookSignature(request, rawId)) {
      console.error("[mp-webhook] firma inválida", rawId);
      response.status(401).json({ error: "Firma inválida" });
      return;
    }

    const duplicate = await prisma.payment.findFirst({
      where: { method: PaymentMethod.MERCADO_PAGO, externalPaymentId: rawId },
      select: { id: true },
    });
    if (duplicate) {
      response.json({ ok: true, duplicate: true });
      return;
    }

    const gyms = await prisma.gym.findMany({ where: { mpAccessToken: { not: null } }, select: { id: true, mpAccessToken: true } });
    let matched: { gymId: string; mpPayment: MpPayment } | null = null;
    for (const gym of gyms) {
      if (!gym.mpAccessToken) continue;
      let token: string;
      try {
        token = decryptSecret(gym.mpAccessToken);
      } catch {
        continue;
      }
      const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(rawId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (mpResponse.ok) {
        matched = { gymId: gym.id, mpPayment: await mpResponse.json() as MpPayment };
        break;
      }
    }
    if (!matched) {
      console.error("[mp-webhook] pago no encontrado en ningún gimnasio", rawId);
      response.status(200).json({ ok: false });
      return;
    }

    const referenceId = matched.mpPayment.external_reference;
    if (!referenceId) {
      response.status(200).json({ ok: true, ignored: "sin external_reference" });
      return;
    }
    const payment = await prisma.payment.findFirst({
      where: { id: referenceId, gymId: matched.gymId, method: PaymentMethod.MERCADO_PAGO },
      select: { id: true, status: true, amount: true },
    });
    if (!payment) {
      console.error("[mp-webhook] pago local no encontrado", referenceId);
      response.status(200).json({ ok: false });
      return;
    }
    if (payment.status === PaymentStatus.APPROVED) {
      response.json({ ok: true, duplicate: true });
      return;
    }

    if (matched.mpPayment.status === "approved") {
      if (Number(matched.mpPayment.transaction_amount ?? 0) < Number(payment.amount)) {
        console.error("[mp-webhook] monto insuficiente", rawId, matched.mpPayment.transaction_amount, payment.amount);
        response.status(200).json({ ok: true, ignored: "monto insuficiente" });
        return;
      }
      const result = await completePayment(payment.id, rawId).catch((error: unknown) => {
        if (error instanceof Error && "code" in error && error.code === "P2002") return null;
        throw error;
      });
      response.json({ ok: true, status: "APPROVED", paymentId: result?.payment.id ?? payment.id });
      return;
    }
    if (matched.mpPayment.status === "rejected" || matched.mpPayment.status === "cancelled") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.REJECTED, externalPaymentId: rawId },
      });
      response.json({ ok: true, status: "REJECTED" });
      return;
    }
    response.json({ ok: true, status: matched.mpPayment.status });
  } catch (error) {
    console.error("[mp-webhook] error", error);
    response.status(500).json({ error: "Error procesando el webhook" });
  }
});
