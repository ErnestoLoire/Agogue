import { UserRole } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { createRemoteJWKSet, decodeJwt, jwtVerify, SignJWT } from "jose";
import { prisma } from "../lib/prisma";

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const supabaseJwks = supabaseUrl
  ? createRemoteJWKSet(new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`))
  : null;

export function isDevAuthEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.DEV_AUTH_ENABLED === "true";
}

export async function createDevToken(userId: string): Promise<string> {
  const secret = process.env.DEV_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("DEV_AUTH_SECRET must be at least 32 characters");
  }

  return new SignJWT({ mode: "dev" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer("agogue-dev")
    .setAudience("agogue-api")
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(new TextEncoder().encode(secret));
}

export async function authenticate(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const authorization = request.header("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!token) {
    response.status(401).json({ error: "Autenticación requerida" });
    return;
  }

  try {
    const issuer = decodeJwt(token).iss;
    let subject: string;
    let isDevToken = false;

    if (issuer === "agogue-dev" && isDevAuthEnabled()) {
      const secret = process.env.DEV_AUTH_SECRET;
      if (!secret || secret.length < 32) throw new Error("Invalid dev auth configuration");
      const verified = await jwtVerify(token, new TextEncoder().encode(secret), {
        algorithms: ["HS256"],
        issuer: "agogue-dev",
        audience: "agogue-api",
      });
      subject = verified.payload.sub ?? "";
      isDevToken = true;
    } else {
      if (!supabaseUrl || !supabaseJwks) throw new Error("Supabase Auth is not configured");
      let verified;
      try {
        verified = await jwtVerify(token, supabaseJwks, {
          issuer: `${supabaseUrl}/auth/v1`,
          audience: "authenticated",
        });
      } catch (jwksError) {
        const legacySecret = process.env.SUPABASE_JWT_SECRET;
        if (!legacySecret) throw jwksError;
        verified = await jwtVerify(token, new TextEncoder().encode(legacySecret), {
          algorithms: ["HS256"],
          issuer: `${supabaseUrl}/auth/v1`,
          audience: "authenticated",
        });
      }
      subject = verified.payload.sub ?? "";
    }

    const user = await prisma.user.findFirst({
      where: isDevToken ? { id: subject } : { authUserId: subject },
      select: { id: true, email: true, role: true, gymId: true, isActive: true },
    });

    if (!user || !user.isActive) {
      response.status(401).json({ error: "Sesión inválida o usuario inactivo" });
      return;
    }

    request.authUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      gymId: user.gymId,
    };
    next();
  } catch {
    response.status(401).json({ error: "Token inválido o expirado" });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.authUser || !roles.includes(request.authUser.role)) {
      response.status(403).json({ error: "No tenés permisos para esta operación" });
      return;
    }
    next();
  };
}

export function requireGym(request: Request, response: Response): string | null {
  if (!request.authUser?.gymId) {
    response.status(403).json({ error: "El usuario no tiene un gimnasio asociado" });
    return null;
  }
  return request.authUser.gymId;
}

export const panelRoles = [UserRole.PROPIETARIO, UserRole.ENTRENADOR];