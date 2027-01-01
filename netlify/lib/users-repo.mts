import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { db } from "./db.mts"

const API_KEY_PREFIX = "uni_"

export interface UserIdentity {
  id: string
  email: string
}

export interface UserProfile {
  id: string
  email: string
  createdAt: Date | string
  notebookCount: number
  noteCount: number
  apiKey: string
  apiKeyCreatedAt: Date | string
}

export interface RegeneratedApiKey {
  apiKey: string
  apiKeyCreatedAt: Date | string
}

interface UserProfileRow {
  id: string
  email: string
  created_at: Date | string
  api_key: string
  api_key_created_at: Date | string
  notebook_count: string | number
  note_count: string | number
}

function constantTimeEqual(first: string, second: string): boolean {
  const firstDigest = createHash("sha256").update(first).digest()
  const secondDigest = createHash("sha256").update(second).digest()
  return timingSafeEqual(firstDigest, secondDigest)
}

export function generateApiKey(): string {
  return `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const candidateKey = generateApiKey()

  await db.sql`
    UPDATE public.users
    SET api_key = ${candidateKey},
        api_key_created_at = now()
    WHERE id = ${userId}
      AND api_key IS NULL
  `

  const rows = await db.sql<UserProfileRow>`
    SELECT
      u.id,
      u.email,
      u.created_at,
      u.api_key,
      u.api_key_created_at,
      (SELECT COUNT(*) FROM public.notebooks nb WHERE nb.user_id = u.id)::text AS notebook_count,
      (SELECT COUNT(*) FROM public.notes n WHERE n.user_id = u.id)::text AS note_count
    FROM public.users u
    WHERE u.id = ${userId}
    LIMIT 1
  `

  const row = rows[0]
  if (!row) return null

  return {
    id: row.id,
    email: row.email,
    createdAt: row.created_at,
    notebookCount: Number(row.notebook_count ?? 0),
    noteCount: Number(row.note_count ?? 0),
    apiKey: row.api_key,
    apiKeyCreatedAt: row.api_key_created_at ?? row.created_at
  }
}

export async function regenerateUserApiKey(
  userId: string
): Promise<RegeneratedApiKey | null> {
  const nextKey = generateApiKey()

  const rows = await db.sql<{ api_key: string; api_key_created_at: Date | string }>`
    UPDATE public.users
    SET api_key = ${nextKey},
        api_key_created_at = now()
    WHERE id = ${userId}
    RETURNING api_key, api_key_created_at
  `

  const row = rows[0]
  if (!row) return null

  return {
    apiKey: row.api_key,
    apiKeyCreatedAt: row.api_key_created_at
  }
}

export async function getUserByApiKey(rawKey: string): Promise<UserIdentity | null> {
  const trimmed = rawKey.trim()
  if (
    !trimmed ||
    !trimmed.startsWith(API_KEY_PREFIX) ||
    trimmed.length < 20 ||
    trimmed.length > 128
  ) {
    return null
  }

  const rows = await db.sql<{ id: string; email: string; api_key: string }>`
    SELECT id, email, api_key
    FROM public.users
    WHERE api_key = ${trimmed}
    LIMIT 1
  `

  const row = rows[0]
  if (!row || !row.api_key || !constantTimeEqual(row.api_key, trimmed)) {
    return null
  }

  return {
    id: row.id,
    email: row.email
  }
}
