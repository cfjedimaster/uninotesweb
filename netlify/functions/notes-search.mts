import type { Config, Context } from "@netlify/functions"
import { getSessionUser, jsonResponse } from "../lib/auth.mts"
import { db } from "../lib/db.mts"

interface NoteRow {
  id: string
  notebook_id: string
  title: string
  content: string
  created_at: Date | string
  updated_at: Date | string
}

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

  const rows = await db.sql<NoteRow>`
    SELECT id, notebook_id, title, content, created_at, updated_at
    FROM public.notes
    WHERE user_id = ${user.id}
      AND fts @@ websearch_to_tsquery('english', ${query})
    ORDER BY updated_at DESC, id DESC
  `

  return jsonResponse(
    rows.map(row => ({
      id: row.id,
      notebookId: row.notebook_id,
      title: row.title ?? "",
      content: row.content ?? "",
      created: row.created_at,
      updatedAt: row.updated_at
    }))
  )
}

export const config: Config = {
  path: "/api/search"
}
