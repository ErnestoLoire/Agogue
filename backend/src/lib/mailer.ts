interface MailMessage {
  to: string;
  subject: string;
  html: string;
}

function wrap(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f7f1;font-family:Arial,Helvetica,sans-serif;color:#26302a"><div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px"><p style="margin:0 0 8px;color:#7c9a3d;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">AGOGUÉ</p><h1 style="margin:0 0 12px;font-size:22px">${title}</h1>${body}<p style="margin:24px 0 0;color:#8b948a;font-size:12px">AGOGUÉ · Tu entrenamiento, más organizado.</p></div></body></html>`;
}

async function deliver(message: MailMessage): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const mock = process.env.EMAIL_MOCK === "true" || !apiKey || !senderEmail;

  if (mock) {
    console.log(`[email-mock] to=${message.to} subject=${message.subject}`);
    return;
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "AGOGUÉ", email: senderEmail },
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
      }),
    });
    if (!response.ok) {
      console.error("[email] Brevo respondió con error", response.status, await response.text().catch(() => ""));
    }
  } catch (error) {
    console.error("[email] No se pudo enviar el correo", error);
  }
}

export async function sendWelcomeEmail(input: {
  to: string;
  firstName: string;
  role: "PROPIETARIO" | "SOCIO";
  gymName?: string;
}): Promise<void> {
  const subject = input.role === "PROPIETARIO"
    ? `Bienvenido a AGOGUÉ: ${input.gymName ?? "tu gimnasio"}`
    : "Tu cuenta de socio en AGOGUÉ está lista";
  const body = input.role === "PROPIETARIO"
    ? `<p style="margin:0 0 10px;font-size:14px;line-height:1.6">Hola ${input.firstName}, tu gimnasio <strong>${input.gymName ?? ""}</strong> ya está creado y arrancó su prueba gratuita de 30 días.</p><p style="margin:0;font-size:14px;line-height:1.6">Ingresá al panel para configurar planes, invitar a tu equipo y asignar rutinas a tus socios.</p>`
    : `<p style="margin:0 0 10px;font-size:14px;line-height:1.6">Hola ${input.firstName}, te damos la bienvenida a AGOGUÉ.</p><p style="margin:0;font-size:14px;line-height:1.6">Buscá tu gimnasio desde la app y enviá la solicitud para empezar a entrenar con tu rutina y tu membresía siempre a mano.</p>`;
  void deliver({ to: input.to, subject, html: wrap(subject, body) });
}

export async function sendJoinApprovedEmail(input: {
  to: string;
  firstName: string;
  gymName: string;
}): Promise<void> {
  const subject = `Tu solicitud a ${input.gymName} fue aprobada`;
  const body = `<p style="margin:0 0 10px;font-size:14px;line-height:1.6">Hola ${input.firstName}, el gimnasio <strong>${input.gymName}</strong> aprobó tu solicitud.</p><p style="margin:0;font-size:14px;line-height:1.6">Ya podés consultar tu membresía y tu rutina desde la app. El equipo del gimnasio te va a asignar un plan y tu rutina.</p>`;
  void deliver({ to: input.to, subject, html: wrap(subject, body) });
}

export async function sendPaymentConfirmedEmail(input: {
  to: string;
  firstName: string;
  gymName: string;
  planName: string;
  amount: number;
  expiresAt: string;
}): Promise<void> {
  const subject = `Pago confirmado: ${input.planName}`;
  const formattedAmount = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(input.amount);
  const formattedExpiry = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(input.expiresAt));
  const body = `<p style="margin:0 0 10px;font-size:14px;line-height:1.6">Hola ${input.firstName}, recibimos tu pago de <strong>${formattedAmount}</strong> por el plan <strong>${input.planName}</strong> en ${input.gymName}.</p><p style="margin:0;font-size:14px;line-height:1.6">Tu membresía está al día y vence el <strong>${formattedExpiry}</strong>.</p>`;
  void deliver({ to: input.to, subject, html: wrap(subject, body) });
}
