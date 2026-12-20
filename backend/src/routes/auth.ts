import { createClient } from "@supabase/supabase-js";
import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createDevToken, isDevAuthEnabled } from "../middleware/auth";
import { sendWelcomeEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import { authenticate } from "../middleware/auth";

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).optional(),
});

const passwordSchema = z.string()
  .min(8)
  .regex(/[a-z]/, "Debe incluir una minúscula")
  .regex(/[A-Z]/, "Debe incluir una mayúscula")
  .regex(/[0-9]/, "Debe incluir un número")
  .regex(/[^A-Za-z0-9]/, "Debe incluir un símbolo");

const ownerRegistrationSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: passwordSchema,
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  gymName: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(240),
  logoUrl: z.string().url().optional().or(z.literal("")),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().or(z.literal("")),
});

const memberRegistrationSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: passwordSchema,
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  dni: z.string().trim().regex(/^\d{7,10}$/),
  phone: z.string().trim().max(40).optional(),
  redirectTo: z.string().url().optional(),
});

function getSupabasePublicClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return null;
  return createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function gymSlug(name: string): string {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "gimnasio";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

authRouter.post("/register/owner", async (request, response) => {
  const parsed = ownerRegistrationSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Revisá los datos. La contraseña debe tener 8 caracteres, mayúscula, minúscula, número y símbolo." });
    return;
  }
  const supabase = getSupabasePublicClient();
  if (!supabase) {
    response.status(503).json({ error: "Supabase Auth no está configurado" });
    return;
  }
  if (await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } })) {
    response.status(409).json({ error: "Ya existe una cuenta con ese correo" });
    return;
  }

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { first_name: parsed.data.firstName, last_name: parsed.data.lastName, role: "PROPIETARIO" } },
  });
  if (authError) {
    response.status(502).json({ error: "Supabase Auth no pudo procesar el registro" });
    return;
  }
  if (!authData.user) {
    response.status(502).json({ error: "Supabase Auth no devolvió el usuario creado" });
    return;
  }
  if (authData.user.identities?.length === 0) {
    response.status(409).json({ error: "No se pudo crear la cuenta. Verificá el correo o probá iniciar sesión." });
    return;
  }
  const authUserId = authData.user.id;

  const now = new Date();
  try {
    const result = await prisma.$transaction(async (transaction) => {
      const gym = await transaction.gym.create({
        data: {
          slug: gymSlug(parsed.data.gymName),
          name: parsed.data.gymName,
          address: parsed.data.address,
          logoUrl: parsed.data.logoUrl || null,
          color: parsed.data.color || null,
          subscriptionPlan: "FREE_TRIAL",
          subscriptionStatus: "FREE_TRIAL",
          trialEndsAt: new Date(now.getTime() + 30 * 86_400_000),
        },
        select: { id: true, name: true, slug: true, address: true, subscriptionPlan: true, subscriptionStatus: true, trialEndsAt: true },
      });
      const user = await transaction.user.create({
        data: {
          authUserId,
          gymId: gym.id,
          email: parsed.data.email,
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          role: "PROPIETARIO",
        },
        select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true },
      });
      return { gym, user };
    });
    void sendWelcomeEmail({ to: parsed.data.email, firstName: parsed.data.firstName, role: "PROPIETARIO", gymName: result.gym.name });
    response.status(201).json({
      ...result,
      accessToken: authData.session?.access_token ?? null,
      emailConfirmationRequired: !authData.session,
    });
  } catch (registrationError) {
    console.error("owner registration persistence failed", registrationError);
    response.status(500).json({ error: "La cuenta se creó en Auth, pero no se pudo completar el gimnasio. Contactá soporte." });
  }
});

authRouter.post("/register/member", async (request, response) => {
  const parsed = memberRegistrationSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Datos inválidos. La contraseña debe tener 8 caracteres, mayúscula, minúscula, número y símbolo." });
    return;
  }
  const supabase = getSupabasePublicClient();
  if (!supabase) {
    response.status(503).json({ error: "Supabase Auth no está configurado" });
    return;
  }
  if (await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } })) {
    response.status(409).json({ error: "Ya existe una cuenta con ese correo" });
    return;
  }
  const configuredRedirect = process.env.SUPABASE_AUTH_REDIRECT_URL ?? "agogue://auth/callback";
  const requestedRedirect = parsed.data.redirectTo ?? configuredRedirect;
  const expoGoRedirect = process.env.NODE_ENV !== "production"
    && /^exp:\/\/(?:localhost|127\.0\.0\.1|\d{1,3}(?:\.\d{1,3}){3}):\d+\/--\/auth\/callback(?:\?.*)?$/.test(requestedRedirect);
  if (requestedRedirect !== configuredRedirect && !expoGoRedirect) {
    response.status(400).json({ error: "URL de confirmación no permitida" });
    return;
  }
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: requestedRedirect,
      data: { first_name: parsed.data.firstName, last_name: parsed.data.lastName, role: "SOCIO" },
    },
  });
  if (authError) {
    response.status(502).json({ error: "Supabase Auth no pudo procesar el registro" });
    return;
  }
  if (!authData.user) {
    response.status(502).json({ error: "Supabase Auth no devolvió el usuario creado" });
    return;
  }
  if (authData.user.identities?.length === 0) {
    response.status(409).json({ error: "No se pudo crear la cuenta. Verificá el correo o probá iniciar sesión." });
    return;
  }
  try {
    const user = await prisma.user.create({
      data: {
        authUserId: authData.user.id,
        email: parsed.data.email,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        dni: parsed.data.dni,
        phone: parsed.data.phone,
        role: "SOCIO",
      },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true },
    });
    void sendWelcomeEmail({ to: parsed.data.email, firstName: parsed.data.firstName, role: "SOCIO" });
    response.status(201).json({
      user,
      accessToken: authData.session?.access_token ?? null,
      emailConfirmationRequired: !authData.session,
    });
  } catch (registrationError) {
    console.error("member registration persistence failed", registrationError);
    response.status(500).json({ error: "La cuenta se creó en Auth, pero no se pudo completar el perfil. Contactá soporte." });
  }
});

authRouter.post("/dev-login", async (request, response) => {
  if (!isDevAuthEnabled()) {
    response.status(404).json({ error: "El login de desarrollo está deshabilitado" });
    return;
  }

  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Ingresá un correo válido" });
    return;
  }
  if (!parsed.data.email.endsWith(".local")) {
    response.status(403).json({ error: "El acceso demo solo admite usuarios seed .local" });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true, isActive: true },
  });
  if (!user || !user.isActive) {
    response.status(401).json({ error: "Usuario demo no encontrado o inactivo" });
    return;
  }

  response.json({
    accessToken: await createDevToken(user.id),
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      gymId: user.gymId,
    },
  });
});

authRouter.post("/login", async (request, response) => {
  const parsed = loginSchema.extend({ password: z.string().min(1) }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Correo o contraseña inválidos" });
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    response.status(503).json({ error: "Supabase Auth no está configurado" });
    return;
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user || !data.session) {
    response.status(401).json({ error: "Correo o contraseña incorrectos" });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !user.isActive) {
    response.status(403).json({ error: "El usuario no tiene un perfil activo en AGOGUÉ" });
    return;
  }

  const linkedUser = await prisma.user.update({
    where: { id: user.id },
    data: { authUserId: data.user.id },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true },
  });
  response.json({ accessToken: data.session.access_token, user: linkedUser });
});

authRouter.get("/me", authenticate, async (request, response) => {
  if (!request.authUser) {
    response.status(401).json({ error: "Autenticación requerida" });
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: request.authUser.id },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, gymId: true },
  });
  if (!user) {
    response.status(401).json({ error: "Perfil no encontrado" });
    return;
  }
  response.json({ user });
});