import type { Config, Context } from "@netlify/functions"
import { getSessionUser, isUuid, jsonResponse, verifyOrigin } from "../lib/auth.mts"
import {
  createNotebook,
  deleteNotebook,
  listNotebooks
} from "../lib/notebooks-repo.mts"

export default async (req: Request, context: Context) => {
  const user = await getSessionUser(context)
  if (!user) {
    return jsonResponse({ error: "Unauthorized." }, 401)
  }

  if (req.method === "GET") {
    const notebooks = await listNotebooks(user.id)
    return jsonResponse(
      notebooks.map(nb => ({
        id: nb.id,
        name: nb.name,
        noteCount: nb.noteCount
      }))
    )
  }

  if (!verifyOrigin(req)) {
    return jsonResponse({ error: "Invalid request origin." }, 403)
  }

  if (req.method === "POST") {
    let body: { name?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid request payload." }, 400)
    }

    const trimmed = typeof body?.name === "string" ? body.name.trim() : ""
    if (!trimmed) {
      return jsonResponse({ error: "Notebook name is required." }, 400)
    }

    const created = await createNotebook(user.id, trimmed)
    return jsonResponse({ id: created.id, name: created.name }, 201)
  }

  if (req.method === "DELETE") {
    const id = context.params.id
    if (!isUuid(id)) {
      return jsonResponse({ error: "Invalid notebook ID." }, 400)
    }

    const deleted = await deleteNotebook(user.id, id)
    if (!deleted) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }

    return jsonResponse({ ok: true })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/notebooks", "/api/notebooks/:id"]
}
