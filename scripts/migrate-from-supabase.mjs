import pg from 'pg'

const { Client } = pg

const sourceUrl = process.env.SUPABASE_DB_URL?.trim()
const targetUrl = process.env.TARGET_DB_URL?.trim()

if (!sourceUrl || !targetUrl) {
  console.error(
    'Usage:\n  SUPABASE_DB_URL="postgresql://..." TARGET_DB_URL="postgresql://..." node scripts/migrate-from-supabase.mjs'
  )
  process.exit(1)
}

function sslConfigFor(connectionString) {
  try {
    const { hostname } = new URL(connectionString)
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return false
    }
  } catch {
    // Fall through to SSL enabled
  }
  return { rejectUnauthorized: false }
}

async function run() {
  const source = new Client({
    connectionString: sourceUrl,
    ssl: sslConfigFor(sourceUrl)
  })
  const target = new Client({
    connectionString: targetUrl,
    ssl: sslConfigFor(targetUrl)
  })

  await source.connect()
  await target.connect()

  try {
    const [usersRes, notebooksRes, notesRes, loginsRes] = await Promise.all([
      source.query(
        'SELECT id, lower(email) AS email, created_at FROM auth.users WHERE email IS NOT NULL ORDER BY created_at ASC'
      ),
      source.query(
        'SELECT id, user_id, name, created_at FROM public.notebooks ORDER BY created_at ASC'
      ),
      source.query(
        'SELECT id, user_id, notebook_id, title, content, created_at, updated_at FROM public.notes ORDER BY created_at ASC'
      ),
      source.query(
        'SELECT user_id, email, logged_in_at FROM private.login_events ORDER BY id ASC'
      )
    ])

    console.log(
      `Read from Supabase: ${usersRes.rows.length} users, ${notebooksRes.rows.length} notebooks, ${notesRes.rows.length} notes, ${loginsRes.rows.length} login_events`
    )

    await target.query('BEGIN')

    for (const user of usersRes.rows) {
      await target.query(
        `INSERT INTO public.users (id, email, created_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO NOTHING`,
        [user.id, user.email, user.created_at]
      )
    }

    for (const nb of notebooksRes.rows) {
      await target.query(
        `INSERT INTO public.notebooks (id, user_id, name, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [nb.id, nb.user_id, nb.name, nb.created_at]
      )
    }

    for (const note of notesRes.rows) {
      await target.query(
        `INSERT INTO public.notes (id, user_id, notebook_id, title, content, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO NOTHING`,
        [
          note.id,
          note.user_id,
          note.notebook_id,
          note.title,
          note.content,
          note.created_at,
          note.updated_at
        ]
      )
    }

    for (const ev of loginsRes.rows) {
      await target.query(
        `INSERT INTO public.login_events (user_id, email, logged_in_at)
         SELECT $1::uuid, $2::text, $3::timestamptz
         WHERE NOT EXISTS (
           SELECT 1 FROM public.login_events
           WHERE user_id IS NOT DISTINCT FROM $1::uuid
             AND email = $2::text
             AND logged_in_at = $3::timestamptz
         )`,
        [ev.user_id, ev.email, ev.logged_in_at]
      )
    }

    await target.query('COMMIT')

    const counts = await target.query(`
      SELECT
        (SELECT COUNT(*) FROM public.users)::int AS users,
        (SELECT COUNT(*) FROM public.notebooks)::int AS notebooks,
        (SELECT COUNT(*) FROM public.notes)::int AS notes,
        (SELECT COUNT(*) FROM public.login_events)::int AS login_events
    `)

    console.log('Target Netlify DB counts after migration:', counts.rows[0])
  } catch (error) {
    await target.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    await source.end()
    await target.end()
  }
}

run().catch(error => {
  console.error('Migration failed:', error)
  process.exit(1)
})
