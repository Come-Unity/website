interface Env {
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  RECOMMEND_TO_EMAIL?: string;
}

interface RecommendPayload {
  name: string;
  email: string;
  type: string;
  guestName: string;
  story: string;
  honeypot: string;
  turnstileToken: string;
}

const LIMITS = {
  name: 100,
  email: 254,
  guestName: 120,
  story: 5000,
};

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  try {
    const payload = await readPayload(request);
    const validationError = validate(payload);
    if (validationError) {
      return respond(request, 400, { ok: false, error: validationError });
    }

    if (payload.honeypot) {
      return respond(request, 200, { ok: true });
    }

    if (env.TURNSTILE_SECRET_KEY) {
      const verified = await verifyTurnstile(
        env.TURNSTILE_SECRET_KEY,
        payload.turnstileToken,
        request.headers.get("CF-Connecting-IP") ?? undefined,
      );
      if (!verified) {
        return respond(request, 400, {
          ok: false,
          error: "Please complete the bot check and try again.",
        });
      }
    }

    if (!env.RESEND_API_KEY) {
      return respond(request, 503, {
        ok: false,
        error:
          "The recommendation form is not fully configured yet. Please email comeunitypodcast@gmail.com.",
      });
    }

    const from = env.RESEND_FROM_EMAIL?.trim() || "Come, Unity <noreply@come-unity.us>";
    const to = env.RECOMMEND_TO_EMAIL?.trim() || "comeunitypodcast@gmail.com";
    const kind = payload.type === "self" ? "Guest nomination" : "Guest recommendation";
    const subject = `${kind} from ${payload.name}`;

    const text = [
      `${kind}`,
      `Name: ${payload.name}`,
      `Email: ${payload.email}`,
      `Type: ${payload.type === "self" ? "Be a guest myself" : "Recommend a guest"}`,
      payload.guestName ? `Guest name: ${payload.guestName}` : null,
      "",
      payload.story,
    ]
      .filter((line) => line !== null)
      .join("\n");

    const html = `
      <p><strong>${escapeHtml(kind)}</strong></p>
      <p>Name: ${escapeHtml(payload.name)}<br>
      Email: ${escapeHtml(payload.email)}<br>
      Type: ${payload.type === "self" ? "Be a guest myself" : "Recommend a guest"}<br>
      ${payload.guestName ? `Guest name: ${escapeHtml(payload.guestName)}` : ""}</p>
      <p>${escapeHtml(payload.story).replace(/\n/g, "<br>")}</p>
    `;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: payload.email,
        subject,
        text,
        html,
      }),
    });

    if (!resendResponse.ok) {
      return respond(request, 502, {
        ok: false,
        error: "We could not send that just now. Please email comeunitypodcast@gmail.com.",
      });
    }

    return respond(request, 200, { ok: true });
  } catch {
    return respond(request, 400, {
      ok: false,
      error: "Please check the form and try again.",
    });
  }
}

export async function onRequestGet(): Promise<Response> {
  return Response.json({ ok: false, error: "Use POST to send a recommendation." }, { status: 405 });
}

async function readPayload(request: Request): Promise<RecommendPayload> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = (await request.json()) as Record<string, unknown>;
    return normalize(body);
  }

  const form = await request.formData();
  return normalize({
    name: form.get("name"),
    email: form.get("email"),
    type: form.get("type"),
    guestName: form.get("guestName"),
    story: form.get("story"),
    company_website: form.get("company_website"),
    turnstileToken: form.get("cf-turnstile-response"),
  });
}

function normalize(body: Record<string, unknown>): RecommendPayload {
  return {
    name: String(body.name ?? "").trim(),
    email: String(body.email ?? "").trim(),
    type: String(body.type ?? "").trim(),
    guestName: String(body.guestName ?? "").trim(),
    story: String(body.story ?? "").trim(),
    honeypot: String(body.company_website ?? "").trim(),
    turnstileToken: String(body.turnstileToken ?? body["cf-turnstile-response"] ?? "").trim(),
  };
}

function validate(payload: RecommendPayload): string | null {
  if (!payload.name) return "Please enter your name.";
  if (payload.name.length > LIMITS.name) return "Please use a shorter name.";
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    return "Please enter a valid email address.";
  }
  if (payload.email.length > LIMITS.email) return "Please use a shorter email address.";
  if (payload.type !== "recommend" && payload.type !== "self") {
    return "Please choose whether you are recommending a guest or nominating yourself.";
  }
  if (payload.guestName.length > LIMITS.guestName) return "Please use a shorter guest name.";
  if (!payload.story) return "Please tell us the story or why this person would be a great fit.";
  if (payload.story.length > LIMITS.story) return "Please shorten the story to 5,000 characters.";
  return null;
}

async function verifyTurnstile(secret: string, token: string, ip?: string): Promise<boolean> {
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) return false;
  const result = (await response.json()) as { success?: boolean };
  return result.success === true;
}

function respond(
  request: Request,
  status: number,
  body: { ok: boolean; error?: string },
): Response {
  const accept = request.headers.get("accept") ?? "";
  if (accept.includes("text/html") && !accept.includes("application/json")) {
    const target = new URL("/recommend", request.url);
    target.searchParams.set(body.ok ? "sent" : "error", body.ok ? "1" : body.error || "1");
    return Response.redirect(target, 303);
  }
  return Response.json(body, { status });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
