import "dotenv/config";
import { Prisma } from "@prisma/client";
import cors from "cors";
import express from "express";
import { authenticate } from "./middleware/auth";
import { requireActiveGymSubscription } from "./middleware/saas-subscription";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { joinRequestsRouter } from "./routes/join-requests";
import { mobileRouter } from "./routes/mobile";
import { panelRouter } from "./routes/panel";
import { paymentsRouter, paymentsWebhookRouter } from "./routes/payments";
import { routinesRouter } from "./routes/routines";
import { salonRouter } from "./routes/salon";
import { saasRouter } from "./routes/saas";
import { trainersRouter } from "./routes/trainers";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const allowedOrigins = (process.env.CORS_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/payments", paymentsWebhookRouter);
app.use("/api", authenticate, requireActiveGymSubscription);
app.use("/api/admin", adminRouter);
app.use("/api/saas", saasRouter);
app.use("/api/trainers", trainersRouter);
app.use("/api/join-requests", joinRequestsRouter);
app.use("/api/salon", salonRouter);
app.use("/api/mobile", mobileRouter);
app.use("/api", paymentsRouter);
app.use("/api", routinesRouter);
app.use("/api", panelRouter);

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  const isDev = process.env.NODE_ENV !== "production";
  console.error("[api-error]", error);

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      response.status(409).json({ error: "Ya existe un registro con esos datos", ...(isDev ? { detail: error.message } : {}) });
      return;
    }
    if (error.code === "P2003") {
      response.status(400).json({ error: "Una referencia de los datos no es válida para este gimnasio", ...(isDev ? { detail: error.message } : {}) });
      return;
    }
    if (error.code === "P2025") {
      response.status(404).json({ error: "El registro solicitado no existe", ...(isDev ? { detail: error.message } : {}) });
      return;
    }
  }

  response.status(500).json({
    error: "Error interno del servidor",
    ...(isDev ? { detail: error instanceof Error ? error.message : String(error) } : {}),
  });
});

app.listen(port, () => {
  console.log(`AGOGUE API listening on port ${port}`);
});