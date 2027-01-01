import { db } from "./db.mts"

export interface NoteRecord {
  id: string
  notebookId: string
  title: string
  content: string
  createdAt: Date | string
  updatedAt: Date | string
}

export type UpdateNoteResult =
  | { status: "ok"; note: NoteRecord }
  | { status: "not_found" }
  | { status: "notebook_not_found" }

interface NoteRow {
  id: string
  notebook_id: string
  title: string
  content: string
  created_at: Date | string
  updated_at: Date | string
}

function mapNote(row: NoteRow): NoteRecord {
  return {
    id: row.id,
    notebookId: row.notebook_id,
    title: row.title ?? "",
    content: row.content ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export async function listNotes(
  userId: string,
  options: { notebookId?: string } = {}
): Promise<NoteRecord[]> {
  if (options.notebookId) {
    const rows = await db.sql<NoteRow>`
      SELECT id, notebook_id, title, content, created_at, updated_at
      FROM public.notes
      WHERE user_id = ${userId}
        AND notebook_id = ${options.notebookId}
      ORDER BY updated_at DESC, id DESC
    `
    return rows.map(mapNote)
  }

  const rows = await db.sql<NoteRow>`
    SELECT id, notebook_id, title, content, created_at, updated_at
    FROM public.notes
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC, id DESC
  `
  return rows.map(mapNote)
}

export async function getNote(
  userId: string,
  noteId: string
): Promise<NoteRecord | null> {
  const rows = await db.sql<NoteRow>`
    SELECT id, notebook_id, title, content, created_at, updated_at
    FROM public.notes
    WHERE id = ${noteId}
      AND user_id = ${userId}
    LIMIT 1
  `

  return rows[0] ? mapNote(rows[0]) : null
}

export async function createNote(
  userId: string,
  input: { notebookId: string; title: string; content: string }
): Promise<NoteRecord | null> {
  const rows = await db.sql<NoteRow>`
    INSERT INTO public.notes (user_id, notebook_id, title, content)
    SELECT ${userId}, nb.id, ${input.title}, ${input.content}
    FROM public.notebooks nb
    WHERE nb.id = ${input.notebookId}
      AND nb.user_id = ${userId}
    RETURNING id, notebook_id, title, content, created_at, updated_at
  `

  return rows[0] ? mapNote(rows[0]) : null
}

export async function updateNote(
  userId: string,
  noteId: string,
  input: { title?: string; content?: string; notebookId?: string }
): Promise<UpdateNoteResult> {
  if (input.notebookId !== undefined) {
    const notebooks = await db.sql<{ id: string }>`
      SELECT id
      FROM public.notebooks
      WHERE id = ${input.notebookId}
        AND user_id = ${userId}
      LIMIT 1
    `
    if (!notebooks.length) {
      return { status: "notebook_not_found" }
    }
  }

  const nextTitle = input.title !== undefined ? input.title : null
  const nextContent = input.content !== undefined ? input.content : null
  const nextNotebookId = input.notebookId !== undefined ? input.notebookId : null

  const rows = await db.sql<NoteRow>`
    UPDATE public.notes
    SET
      title = COALESCE(${nextTitle}, title),
      content = COALESCE(${nextContent}, content),
      notebook_id = COALESCE(${nextNotebookId}::uuid, notebook_id)
    WHERE id = ${noteId}
      AND user_id = ${userId}
    RETURNING id, notebook_id, title, content, created_at, updated_at
  `

  if (!rows.length) {
    return { status: "not_found" }
  }

  return { status: "ok", note: mapNote(rows[0]) }
}

export async function deleteNote(
  userId: string,
  noteId: string
): Promise<boolean> {
  const rows = await db.sql<{ id: string }>`
    DELETE FROM public.notes
    WHERE id = ${noteId}
      AND user_id = ${userId}
    RETURNING id
  `

  return rows.length > 0
}

export async function searchNotes(
  userId: string,
  query: string
): Promise<NoteRecord[]> {
  const trimmed = query.trim()
  if (!trimmed) {
    return []
  }

  const rows = await db.sql<NoteRow>`
    SELECT id, notebook_id, title, content, created_at, updated_at
    FROM public.notes
    WHERE user_id = ${userId}
      AND fts @@ websearch_to_tsquery('english', ${trimmed})
    ORDER BY updated_at DESC, id DESC
  `

  return rows.map(mapNote)
}
