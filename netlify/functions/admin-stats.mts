import type { Config } from "@netlify/functions"
import { jsonResponse, safeEqualStrings } from "../lib/auth.mts"
import { db } from "../lib/db.mts"

export default async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405)
  }

  const expectedPassword = Netlify.env.get("ADMIN_PASSWORD")
  if (!expectedPassword) {
    return jsonResponse({ error: "Admin environment is not configured on the server." }, 500)
  }

  let body: { password?: unknown }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: "Invalid request payload." }, 400)
  }

  const submittedPassword = typeof body?.password === "string" ? body.password : ""
  if (!submittedPassword || !safeEqualStrings(submittedPassword, expectedPassword)) {
    return jsonResponse({ error: "Incorrect admin password." }, 401)
  }

  try {
    const [countRows, recentLoginRows] = await Promise.all([
      db.sql<{ user_count: string; notebook_count: string; note_count: string }>`
        SELECT
          (SELECT COUNT(*) FROM public.users)::text AS user_count,
          (SELECT COUNT(*) FROM public.notebooks)::text AS notebook_count,
          (SELECT COUNT(*) FROM public.notes)::text AS note_count
      `,
      db.sql<{ id: string | number; email: string; logged_in_at: Date | string }>`
        SELECT id, email, logged_in_at
        FROM public.login_events
        ORDER BY logged_in_at DESC, id DESC
        LIMIT 10
      `
    ])

    const counts = countRows[0]
    return jsonResponse({
      userCount: Number(counts?.user_count ?? 0),
      notebookCount: Number(counts?.notebook_count ?? 0),
      noteCount: Number(counts?.note_count ?? 0),
      recentLogins: recentLoginRows.map(row => ({
        id: Number(row.id),
        email: row.email,
        loggedInAt: row.logged_in_at
      }))
    })
  } catch (error) {
    console.error("Unable to query admin stats:", error)
    return jsonResponse({ error: "Unable to load dashboard metrics." }, 500)
  }
}

export const config: Config = {
  path: "/api/admin-stats"
}
