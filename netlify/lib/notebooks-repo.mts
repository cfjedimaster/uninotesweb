import { db } from "./db.mts"

export interface NotebookRecord {
  id: string
  name: string
  noteCount: number
  createdAt: Date | string
}

interface NotebookRow {
  id: string
  name: string
  note_count: string | number
  created_at: Date | string
}

function mapNotebook(row: NotebookRow): NotebookRecord {
  return {
    id: row.id,
    name: row.name,
    noteCount: Number(row.note_count ?? 0),
    createdAt: row.created_at
  }
}

export async function listNotebooks(userId: string): Promise<NotebookRecord[]> {
  const rows = await db.sql<NotebookRow>`
    SELECT nb.id, nb.name, nb.created_at, COUNT(n.id)::text AS note_count
    FROM public.notebooks nb
    LEFT JOIN public.notes n
      ON n.notebook_id = nb.id
     AND n.user_id = ${userId}
    WHERE nb.user_id = ${userId}
    GROUP BY nb.id, nb.name, nb.created_at
    ORDER BY nb.created_at ASC
  `

  return rows.map(mapNotebook)
}

export async function getNotebook(
  userId: string,
  notebookId: string
): Promise<NotebookRecord | null> {
  const rows = await db.sql<NotebookRow>`
    SELECT nb.id, nb.name, nb.created_at, COUNT(n.id)::text AS note_count
    FROM public.notebooks nb
    LEFT JOIN public.notes n
      ON n.notebook_id = nb.id
     AND n.user_id = ${userId}
    WHERE nb.id = ${notebookId}
      AND nb.user_id = ${userId}
    GROUP BY nb.id, nb.name, nb.created_at
    LIMIT 1
  `

  return rows[0] ? mapNotebook(rows[0]) : null
}

export async function createNotebook(
  userId: string,
  name: string
): Promise<NotebookRecord> {
  const trimmed = name.trim()
  const [created] = await db.sql<{ id: string; name: string; created_at: Date | string }>`
    INSERT INTO public.notebooks (user_id, name)
    VALUES (${userId}, ${trimmed})
    RETURNING id, name, created_at
  `

  return {
    id: created.id,
    name: created.name,
    noteCount: 0,
    createdAt: created.created_at
  }
}

export async function updateNotebook(
  userId: string,
  notebookId: string,
  name: string
): Promise<NotebookRecord | null> {
  const trimmed = name.trim()
  const rows = await db.sql<NotebookRow>`
    WITH updated AS (
      UPDATE public.notebooks
      SET name = ${trimmed}
      WHERE id = ${notebookId}
        AND user_id = ${userId}
      RETURNING id, name, created_at
    )
    SELECT u.id, u.name, u.created_at, COUNT(n.id)::text AS note_count
    FROM updated u
    LEFT JOIN public.notes n
      ON n.notebook_id = u.id
     AND n.user_id = ${userId}
    GROUP BY u.id, u.name, u.created_at
  `

  return rows[0] ? mapNotebook(rows[0]) : null
}

export async function deleteNotebook(
  userId: string,
  notebookId: string
): Promise<boolean> {
  const deleted = await db.sql<{ id: string }>`
    DELETE FROM public.notebooks
    WHERE id = ${notebookId}
      AND user_id = ${userId}
    RETURNING id
  `

  return deleted.length > 0
}
