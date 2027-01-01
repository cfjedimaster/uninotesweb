import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { Context } from "@netlify/functions"
import { createRemoteJWKSet, jwtVerify } from "jose"
import { db } from "./db.mts"
import { getUserByApiKey } from "./users-repo.mts"

export const SESSION_COOKIE_NAME = "uninote_session"
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30 // 30 days
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const googleJwks = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
)

export interface SessionUser {
  id: string
  email: string
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  })
}

export function extractApiKey(req: Request): string | null {
  const authHeader = req.headers.get("authorization")
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i)
    if (match?.[1]?.trim()) {
      return match[1].trim()
    }
  }

  const apiKeyHeader = req.headers.get("x-api-key")
  if (apiKeyHeader?.trim()) {
    return apiKeyHeader.trim()
  }

  return null
}

export async function getApiKeyUser(req: Request): Promise<SessionUser | null> {
  const rawKey = extractApiKey(req)
  if (!rawKey) return null
  return getUserByApiKey(rawKey)
}

export function unauthorizedApiResponse(): Response {
  return jsonResponse(
    {
      error:
        "Unauthorized. Provide a valid API key via Authorization: Bearer <key> or X-API-Key header."
    },
    401,
    { "WWW-Authenticate": 'Bearer realm="Uninote REST API"' }
  )
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value)
}

export function safeEqualStrings(first: string, second: string): boolean {
  const firstDigest = createHash("sha256").update(first).digest()
  const secondDigest = createHash("sha256").update(second).digest()
  return timingSafeEqual(firstDigest, secondDigest)
}

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex")
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto")
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https"
  }
  return new URL(req.url).protocol === "https:"
}

export function verifyOrigin(req: Request): boolean {
  const expectedOrigin = new URL(req.url).origin
  const originHeader = req.headers.get("origin")
  if (originHeader) {
    return originHeader === expectedOrigin
  }
  const refererHeader = req.headers.get("referer")
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin === expectedOrigin
    } catch {
      return false
    }
  }
  return false
}

export async function verifyGoogleIdToken(
  credential: string,
  rawNonce: string
): Promise<{ sub: string; email: string }> {
  const clientId = (Netlify.env.get("VITE_GOOGLE_CLIENT_ID") ?? "").trim()
  if (!clientId) {
    throw new Error("Google sign-in is not configured on the server.")
  }

  const { payload } = await jwtVerify(credential, googleJwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId
  })

  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("Google credential is missing a subject identifier.")
  }
  if (typeof payload.email !== "string" || !payload.email) {
    throw new Error("Google credential is missing an email address.")
  }
  if (payload.email_verified !== true) {
    throw new Error("Google account email must be verified.")
  }

  const tokenNonce = typeof payload.nonce === "string" ? payload.nonce : ""
  const expectedNonce = createHash("sha256").update(rawNonce).digest("hex")
  if (!tokenNonce || !safeEqualStrings(tokenNonce, expectedNonce)) {
    throw new Error("Invalid sign-in nonce. Please try again.")
  }

  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase()
  }
}

export async function createSession(
  userId: string,
  req: Request,
  context: Context
): Promise<void> {
  const rawToken = randomBytes(32).toString("base64url")
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000)

  await db.sql`
    INSERT INTO public.sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, ${expiresAt.toISOString()})
  `

  context.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: rawToken,
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: isSecureRequest(req)
  })
}

export async function getSessionUser(context: Context): Promise<SessionUser | null> {
  const rawToken = context.cookies.get(SESSION_COOKIE_NAME)
  if (!rawToken) return null

  const tokenHash = hashToken(rawToken)
  const rows = await db.sql<SessionUser>`
    SELECT u.id, u.email
    FROM public.sessions s
    JOIN public.users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > now()
    LIMIT 1
  `

  return rows[0] ?? null
}

export async function destroySession(req: Request, context: Context): Promise<void> {
  const rawToken = context.cookies.get(SESSION_COOKIE_NAME)
  if (rawToken) {
    const tokenHash = hashToken(rawToken)
    await db.sql`
      DELETE FROM public.sessions
      WHERE token_hash = ${tokenHash}
    `
  }

  context.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 0,
    secure: isSecureRequest(req)
  })
}
