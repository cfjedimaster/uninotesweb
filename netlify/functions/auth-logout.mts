import type { Config, Context } from "@netlify/functions"
import { destroySession, jsonResponse, verifyOrigin } from "../lib/auth.mts"

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }
  if (!verifyOrigin(req)) {
    return jsonResponse({ error: "Invalid request origin." }, 403)
  }

  await destroySession(req, context)
  return jsonResponse({ ok: true })
}

export const config: Config = {
  path: "/api/auth/logout"
}
