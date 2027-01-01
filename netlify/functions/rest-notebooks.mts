import type { Config, Context } from "@netlify/functions"
import {
  getApiKeyUser,
  isUuid,
  jsonResponse,
  unauthorizedApiResponse
} from "../lib/auth.mts"
import {
  createNotebook,
  deleteNotebook,
  getNotebook,
  listNotebooks,
  updateNotebook
} from "../lib/notebooks-repo.mts"

export default async (req: Request, context: Context) => {
  const user = await getApiKeyUser(req)
  if (!user) {
    return unauthorizedApiResponse()
  }

  const id = context.params.id

  // Collection endpoints: /api/v1/notebooks
  if (!id) {
    if (req.method === "GET") {
      const notebooks = await listNotebooks(user.id)
      return jsonResponse(notebooks)
    }

    if (req.method === "POST") {
      let body: { name?: unknown }
      try {
        body = await req.json()
      } catch {
        return jsonResponse({ error: "Invalid JSON payload." }, 400)
      }

      const trimmed = typeof body?.name === "string" ? body.name.trim() : ""
      if (!trimmed) {
        return jsonResponse({ error: "Notebook name is required." }, 400)
      }

      const created = await createNotebook(user.id, trimmed)
      return jsonResponse(created, 201)
    }

    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  // Item endpoints: /api/v1/notebooks/:id
  if (!["GET", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  if (!isUuid(id)) {
    return jsonResponse({ error: "Invalid notebook ID." }, 400)
  }

  if (req.method === "GET") {
    const notebook = await getNotebook(user.id, id)
    if (!notebook) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }
    return jsonResponse(notebook)
  }

  if (req.method === "PUT" || req.method === "PATCH") {
    let body: { name?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid JSON payload." }, 400)
    }

    const trimmed = typeof body?.name === "string" ? body.name.trim() : ""
    if (!trimmed) {
      return jsonResponse({ error: "Notebook name is required." }, 400)
    }

    const updated = await updateNotebook(user.id, id, trimmed)
    if (!updated) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }
    return jsonResponse(updated)
  }

  if (req.method === "DELETE") {
    const deleted = await deleteNotebook(user.id, id)
    if (!deleted) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" }
    })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/v1/notebooks", "/api/v1/notebooks/:id"]
}
