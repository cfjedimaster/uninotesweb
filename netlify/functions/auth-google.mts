import type { Config, Context } from "@netlify/functions"
import {
  createSession,
  jsonResponse,
  verifyGoogleIdToken,
  verifyOrigin
} from "../lib/auth.mts"
import { db } from "../lib/db.mts"

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }
  if (!verifyOrigin(req)) {
    return jsonResponse({ error: "Invalid request origin." }, 403)
  }

  let body: { credential?: unknown; nonce?: unknown }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: "Invalid request payload." }, 400)
  }

  const credential = typeof body?.credential === "string" ? body.credential.trim() : ""
  const rawNonce = typeof body?.nonce === "string" ? body.nonce : ""
  if (!credential || !rawNonce) {
    return jsonResponse({ error: "Missing sign-in credential or nonce." }, 400)
  }

  let googleIdentity: { sub: string; email: string }
  try {
    googleIdentity = await verifyGoogleIdToken(credential, rawNonce)
  } catch (error) {
    console.error("Google token verification failed:", error)
    return jsonResponse(
      { error: error instanceof Error ? error.message : "Unable to verify Google sign-in." },
      401
    )
  }

  const client = await db.pool.connect()
  let user: { id: string; email: string }
  try {
    await client.query("BEGIN")

    const bySub = await client.query<{ id: string; email: string }>(
      "SELECT id, email FROM public.users WHERE google_sub = $1 LIMIT 1",
      [googleIdentity.sub]
    )

    if (bySub.rows.length > 0) {
      user = bySub.rows[0]
      if (user.email !== googleIdentity.email) {
        await client.query(
          "UPDATE public.users SET email = $1 WHERE id = $2",
          [googleIdentity.email, user.id]
        )
        user = { id: user.id, email: googleIdentity.email }
      }
    } else {
      const byEmail = await client.query<{ id: string; email: string }>(
        "SELECT id, email FROM public.users WHERE lower(email) = lower($1) LIMIT 1",
        [googleIdentity.email]
      )

      if (byEmail.rows.length > 0) {
        user = { id: byEmail.rows[0].id, email: googleIdentity.email }
        await client.query(
          "UPDATE public.users SET google_sub = $1, email = $2 WHERE id = $3",
          [googleIdentity.sub, googleIdentity.email, user.id]
        )
      } else {
        const inserted = await client.query<{ id: string; email: string }>(
          "INSERT INTO public.users (google_sub, email) VALUES ($1, $2) RETURNING id, email",
          [googleIdentity.sub, googleIdentity.email]
        )
        user = inserted.rows[0]
        await client.query(
          "INSERT INTO public.notebooks (user_id, name) VALUES ($1, 'Personal')",
          [user.id]
        )
      }
    }

    await client.query(
      "INSERT INTO public.login_events (user_id, email) VALUES ($1, $2)",
      [user.id, user.email]
    )

    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    console.error("Error persisting Google sign-in:", error)
    return jsonResponse({ error: "Unable to complete sign-in. Please try again." }, 500)
  } finally {
    client.release()
  }

  await createSession(user.id, req, context)
  return jsonResponse({ user })
}

export const config: Config = {
  path: "/api/auth/google"
}
