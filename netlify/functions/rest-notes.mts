import type { Config, Context } from "@netlify/functions"
import {
  getApiKeyUser,
  isUuid,
  jsonResponse,
  unauthorizedApiResponse
} from "../lib/auth.mts"
import {
  createNote,
  deleteNote,
  getNote,
  listNotes,
  updateNote
} from "../lib/notes-repo.mts"

export default async (req: Request, context: Context) => {
  const user = await getApiKeyUser(req)
  if (!user) {
    return unauthorizedApiResponse()
  }

  const id = context.params.id

  // Collection endpoints: /api/v1/notes
  if (!id) {
    if (req.method === "GET") {
      const notebookId = new URL(req.url).searchParams.get("notebookId")
      if (notebookId !== null && notebookId !== "") {
        if (!isUuid(notebookId)) {
          return jsonResponse({ error: "Invalid notebookId query parameter." }, 400)
        }
        const notes = await listNotes(user.id, { notebookId })
        return jsonResponse(notes)
      }

      const notes = await listNotes(user.id)
      return jsonResponse(notes)
    }

    if (req.method === "POST") {
      let body: { notebookId?: unknown; title?: unknown; content?: unknown }
      try {
        body = await req.json()
      } catch {
        return jsonResponse({ error: "Invalid JSON payload." }, 400)
      }

      if (!isUuid(body?.notebookId)) {
        return jsonResponse({ error: "A valid notebookId is required." }, 400)
      }
      if (body.title !== undefined && typeof body.title !== "string") {
        return jsonResponse({ error: "Title must be a string." }, 400)
      }
      if (body.content !== undefined && typeof body.content !== "string") {
        return jsonResponse({ error: "Content must be a string." }, 400)
      }

      const created = await createNote(user.id, {
        notebookId: body.notebookId,
        title: body.title ?? "",
        content: body.content ?? ""
      })

      if (!created) {
        return jsonResponse({ error: "Notebook not found." }, 404)
      }

      return jsonResponse(created, 201)
    }

    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  // Item endpoints: /api/v1/notes/:id
  if (!["GET", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  if (!isUuid(id)) {
    return jsonResponse({ error: "Invalid note ID." }, 400)
  }

  if (req.method === "GET") {
    const note = await getNote(user.id, id)
    if (!note) {
      return jsonResponse({ error: "Note not found." }, 404)
    }
    return jsonResponse(note)
  }

  if (req.method === "PUT") {
    let body: { title?: unknown; content?: unknown; notebookId?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid JSON payload." }, 400)
    }

    if (typeof body?.title !== "string" || typeof body?.content !== "string") {
      return jsonResponse(
        { error: "Both title and content strings are required for PUT." },
        400
      )
    }
    if (body.notebookId !== undefined && !isUuid(body.notebookId)) {
      return jsonResponse({ error: "notebookId must be a valid UUID." }, 400)
    }

    const result = await updateNote(user.id, id, {
      title: body.title,
      content: body.content,
      ...(body.notebookId !== undefined ? { notebookId: body.notebookId } : {})
    })

    if (result.status === "notebook_not_found") {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }
    if (result.status === "not_found") {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse(result.note)
  }

  if (req.method === "PATCH") {
    let body: { title?: unknown; content?: unknown; notebookId?: unknown }
    try {
      body = await req.json()
    } catch {
      return jsonResponse({ error: "Invalid JSON payload." }, 400)
    }

    const hasTitle = body?.title !== undefined
    const hasContent = body?.content !== undefined
    const hasNotebookId = body?.notebookId !== undefined

    if (!hasTitle && !hasContent && !hasNotebookId) {
      return jsonResponse(
        { error: "At least one of title, content, or notebookId is required." },
        400
      )
    }
    if (hasTitle && typeof body.title !== "string") {
      return jsonResponse({ error: "Title must be a string." }, 400)
    }
    if (hasContent && typeof body.content !== "string") {
      return jsonResponse({ error: "Content must be a string." }, 400)
    }
    if (hasNotebookId && !isUuid(body.notebookId)) {
      return jsonResponse({ error: "notebookId must be a valid UUID." }, 400)
    }

    const result = await updateNote(user.id, id, {
      ...(hasTitle ? { title: body.title as string } : {}),
      ...(hasContent ? { content: body.content as string } : {}),
      ...(hasNotebookId ? { notebookId: body.notebookId as string } : {})
    })

    if (result.status === "notebook_not_found") {
      return jsonResponse({ error: "Notebook not found." }, 404)
    }
    if (result.status === "not_found") {
      return jsonResponse({ error: "Note not found." }, 404)
    }

    return jsonResponse(result.note)
  }

  if (req.method === "DELETE") {
    const deleted = await deleteNote(user.id, id)
    if (!deleted) {
      return jsonResponse({ error: "Note not found." }, 404)
    }
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" }
    })
  }

  return jsonResponse({ error: "Method not allowed." }, 405)
}

export const config: Config = {
  path: ["/api/v1/notes", "/api/v1/notes/:id"]
}
