import type { Config, Context } from "@netlify/functions"
import { getSessionUser, jsonResponse, verifyOrigin } from "../lib/auth.mts"
import { getUserProfile, regenerateUserApiKey } from "../lib/users-repo.mts"

export default async (req: Request, context: Context) => {
  const user = await getSessionUser(context)
  if (!user) {
    return jsonResponse({ error: "Unauthorized." }, 401)
  }

  const pathname = new URL(req.url).pathname.replace(/\/+$/, "")

  if (pathname === "/api/profile") {
    if (req.method !== "GET") {
      return jsonResponse({ error: "Method not allowed." }, 405)
    }

    const profile = await getUserProfile(user.id)
    if (!profile) {
      return jsonResponse({ error: "User not found." }, 404)
    }

    return jsonResponse({
      email: profile.email,
      createdAt: profile.createdAt,
      notebookCount: profile.notebookCount,
      noteCount: profile.noteCount,
      apiKey: profile.apiKey,
      apiKeyCreatedAt: profile.apiKeyCreatedAt
    })
  }

  if (pathname === "/api/profile/api-key") {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405)
    }
    if (!verifyOrigin(req)) {
      return jsonResponse({ error: "Invalid request origin." }, 403)
    }

    const regenerated = await regenerateUserApiKey(user.id)
    if (!regenerated) {
      return jsonResponse({ error: "User not found." }, 404)
    }

    return jsonResponse(regenerated)
  }

  return jsonResponse({ error: "Not found." }, 404)
}

export const config: Config = {
  path: ["/api/profile", "/api/profile/api-key"]
}
