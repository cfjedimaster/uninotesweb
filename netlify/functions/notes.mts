import type { Config, Context } from "@netlify/functions"
import { getSessionUser, isUuid, jsonResponse, verifyOrigin } from "../lib/auth.mts"
import {
  createNote,
  deleteNote,
  listNotes,
  type NoteRecord,
  updateNote
} from "../lib/notes-repo.mts"

function toSiteNote(note: NoteRecord) {
  return {
    id: note.id,
    notebookId: note.notebookId,
    title: note.title,
    content: note.content,
    created: note.createdAt,
    updatedAt: note.updatedAt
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

    const notes = await listNotes(user.id, { notebookId })
    return jsonResponse(notes.map(toSiteNote))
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

    const created = await createNote(user.id, {
      notebookId: body.notebookId,
      title: body.title,
      content: body.content
    })

    if (!created) {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }

    return jsonResponse(toSiteNote(created), 201)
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

    const result = await updateNote(user.id, id, {
      title: body.title,
      content: body.content
    })

    if (result.status !== "ok") {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse({ updatedAt: result.note.updatedAt })
  }

  if (req.method === "DELETE") {
    const id = context.params.id
    if (!isUuid(id)) {
      return jsonResponse({ error: "Invalid note ID." }, 400)
    }

    const deleted = await deleteNote(user.id, id)
    if (!deleted) {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse({ ok: true })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/notes", "/api/notes/:id"]
}
