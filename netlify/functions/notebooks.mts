import type { Config, Context } from "@netlify/functions"
import { getSessionUser, isUuid, jsonResponse, verifyOrigin } from "../lib/auth.mts"
import { db } from "../lib/db.mts"

export default async (req: Request, context: Context) => {
  const user = await getSessionUser(context)
  if (!user) {
    return jsonResponse({ error: "Unauthorized." }, 401)
  }

  if (req.method === "GET") {
    const rows = await db.sql<{ id: string; name: string; note_count: string }>`
      SELECT nb.id, nb.name, COUNT(n.id)::text AS note_count
      FROM public.notebooks nb
      LEFT JOIN public.notes n
        ON n.notebook_id = nb.id
       AND n.user_id = ${user.id}
      WHERE nb.user_id = ${user.id}
      GROUP BY nb.id, nb.name, nb.created_at
      ORDER BY nb.created_at ASC
    `

    return jsonResponse(
      rows.map(row => ({
        id: row.id,
        name: row.name,
        noteCount: Number(row.note_count ?? 0)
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

    const [created] = await db.sql<{ id: string; name: string }>`
      INSERT INTO public.notebooks (user_id, name)
      VALUES (${user.id}, ${trimmed})
      RETURNING id, name
    `

    return jsonResponse(created, 201)
  }

  if (req.method === "DELETE") {
    const id = context.params.id
    if (!isUuid(id)) {
      return jsonResponse({ error: "Invalid notebook ID." }, 400)
    }

    const deleted = await db.sql<{ id: string }>`
      DELETE FROM public.notebooks
      WHERE id = ${id}
        AND user_id = ${user.id}
      RETURNING id
    `

    if (!deleted.length) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }

    return jsonResponse({ ok: true })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/notebooks", "/api/notebooks/:id"]
}
