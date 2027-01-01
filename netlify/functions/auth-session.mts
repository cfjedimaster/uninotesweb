import type { Config, Context } from "@netlify/functions"
import { getSessionUser, jsonResponse } from "../lib/auth.mts"

export default async (req: Request, context: Context) => {
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  const user = await getSessionUser(context)
  return jsonResponse({ user })
}

export const config: Config = {
  path: "/api/auth/session"
}
