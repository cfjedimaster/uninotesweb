import type { Config, Context } from "@netlify/functions"
import { getSessionUser, jsonResponse } from "../lib/auth.mts"
import { searchNotes } from "../lib/notes-repo.mts"

export default async (req: Request, context: Context) => {
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  const user = await getSessionUser(context)
  if (!user) {
    return jsonResponse({ error: "Unauthorized." }, 401)
  }

  const query = (new URL(req.url).searchParams.get("q") ?? "").trim()
  if (!query) {
    return jsonResponse([])
  }

  const notes = await searchNotes(user.id, query)
  return jsonResponse(
    notes.map(note => ({
      id: note.id,
      notebookId: note.notebookId,
      title: note.title,
      content: note.content,
      created: note.createdAt,
      updatedAt: note.updatedAt
    }))
  )
}

export const config: Config = {
  path: "/api/search"
}
