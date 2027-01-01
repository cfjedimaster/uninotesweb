import type { Config, Context } from "@netlify/functions"
import { getSessionUser, isUuid, jsonResponse, verifyOrigin } from "../lib/auth.mts"
import { db } from "../lib/db.mts"

interface NoteRow {
  id: string
  notebook_id: string
  title: string
  content: string
  created_at: Date | string
  updated_at: Date | string
}

function mapNote(row: NoteRow) {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title ?? "",
    content: row.content ?? "",
    created: row.created_at,
    updatedAt: row.updated_at
  }
}

export default async (req: Request, context: Context) => {
  const user = await getSessionUser(context)
  if (!user) {
    return jsonResponse({ error: "Unauthorized." }, 401)
  }

  if (req.method === "GET") {
    const notebookId = new URL(req.url).searchParams.get("notebookId")
    if (!isUuid(notebookId)) {
      return jsonResponse({ error: "A valid notebookId is required." }, 400)
    }

    const rows = await db.sql<NoteRow>`
      SELECT id, notebook_id, title, content, created_at, updated_at
      FROM public.notes
      WHERE user_id = ${user.id}
        AND notebook_id = ${notebookId}
      ORDER BY updated_at DESC, id DESC
    `

    return jsonResponse(rows.map(mapNote))
  }

  if (!verifyOrigin(req)) {
    return jsonResponse({ error: "Invalid request origin." }, 403)
  }

  if (req.method === "POST") {
    let body: { notebookId?: unknown; title?: unknown; content?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid request payload." }, 400)
    }

    if (
      !isUuid(body?.notebookId) ||
      typeof body?.title !== "string" ||
      typeof body?.content !== "string"
    ) {
      return jsonResponse({ error: "A notebook, title, and note body are required." }, 400)
    }

    const rows = await db.sql<NoteRow>`
      INSERT INTO public.notes (user_id, notebook_id, title, content)
      SELECT ${user.id}, nb.id, ${body.title}, ${body.content}
      FROM public.notebooks nb
      WHERE nb.id = ${body.notebookId}
        AND nb.user_id = ${user.id}
      RETURNING id, notebook_id, title, content, created_at, updated_at
    `

    if (!rows.length) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }

    return jsonResponse(mapNote(rows[0]), 201)
  }

  if (req.method === "PATCH") {
    const id = context.params.id
    if (!isUuid(id)) {
      return jsonResponse({ error: "Invalid note ID." }, 400)
    }

    let body: { title?: unknown; content?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid request payload." }, 400)
    }

    if (typeof body?.title !== "string" || typeof body?.content !== "string") {
      return jsonResponse({ error: "A note title and body are required." }, 400)
    }

    const rows = await db.sql<{ updated_at: Date | string }>`
      UPDATE public.notes
      SET title = ${body.title}, content = ${body.content}
      WHERE id = ${id}
        AND user_id = ${user.id}
      RETURNING updated_at
    `

    if (!rows.length) {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse({ updatedAt: rows[0].updated_at })
  }

  if (req.method === "DELETE") {
    const id = context.params.id
    if (!isUuid(id)) {
      return jsonResponse({ error: "Invalid note ID." }, 400)
    }

    const rows = await db.sql<{ id: string }>`
      DELETE FROM public.notes
      WHERE id = ${id}
        AND user_id = ${user.id}
      RETURNING id
    `

    if (!rows.length) {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse({ ok: true })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/notes", "/api/notes/:id"]
}
