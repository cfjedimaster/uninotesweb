# Changelog

All notable changes to **Uninote Web** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- **REST API (`/api/v1/`)**:
  - Added API-key-authenticated CRUD endpoints for notebooks (`/api/v1/notebooks`, `/api/v1/notebooks/:id`) and notes (`/api/v1/notes` with optional `?notebookId=` filter, `/api/v1/notes/:id`), supporting `GET`, `POST`, `PUT`, `PATCH`, and `DELETE`.
  - Accepts authentication via `Authorization: Bearer <api-key>` or `X-API-Key: <api-key>` on every endpoint, returning `401 Unauthorized` with a `WWW-Authenticate` header when missing or invalid.
  - Added Postgres migration `20270101185711_add_user_api_keys` adding `api_key` and `api_key_created_at` columns with a unique partial index (`users_api_key_idx`) on `public.users`.
- **User profile page (`/profile`)**:
  - Added a signed-in `/profile` page displaying account email, member-since date, notebook/note counts, and personal REST API key management (obscured by default with **Reveal/Hide**, **Copy**, and confirmation-gated **Regenerate key** actions) backed by `/api/profile` and `/api/profile/api-key`.
  - Linked the user avatar/email in the `/notes` sidebar directly to `/profile`.
- **REST API documentation (`/docs`)**:
  - Added an OpenAPI `3.0.3` specification (`docs/openapi.yaml`) and a hosted read-only Redoc documentation page (`docs/index.html`) with a direct spec download link.

### Changed
- **Shared backend data layer**:
  - Extracted database queries into shared repository modules (`netlify/lib/notebooks-repo.mts`, `netlify/lib/notes-repo.mts`, and `netlify/lib/users-repo.mts`) and refactored the existing site functions (`/api/notebooks`, `/api/notes`, `/api/search`) to use them while preserving their existing contracts.
  - Updated `vite.config.js` with clean routes and build entrypoints for `/profile` and `/docs`, plus a build asset hook emitting `dist/docs/openapi.yaml`.

## [2027-01-01]

### Changed
- **Custom domain migration**:
  - Added a forced `301` redirect in `netlify.toml` from `https://uninotes-web.netlify.app/*` to `https://uninote.raymondcamden.com/:splat`.
  - Updated the production Google OAuth Authorized JavaScript origin example in `README.md` to `https://uninote.raymondcamden.com`.
- **Migrated backend from Supabase to Netlify Database & Netlify Functions**:
  - Provisioned managed Postgres via `@netlify/database` with file-based SQL migrations in `netlify/database/migrations/` (`users`, `sessions`, `notebooks`, `notes` with stored `fts` `tsvector` + `GIN` index and `updated_at` trigger, and `login_events`).
  - Replaced Supabase Auth with server-verified Google Identity Services ID tokens (`jose` JWKS + SHA-256 nonce verification) and SHA-256-hashed `HttpOnly` session cookies backed by `public.sessions` (`/api/auth/google`, `/api/auth/session`, `/api/auth/logout`).
  - Moved notebook CRUD, note CRUD, and full-text search behind user-scoped Netlify Functions (`/api/notebooks`, `/api/notes`, `/api/search`) with origin CSRF validation.
  - Simplified `/api/admin-stats` to query Netlify Database directly using `ADMIN_PASSWORD`, removing the bcrypt-gated RPC and `ADMIN_STATS_TOKEN`.
  - Added `@netlify/vite-plugin` to `vite.config.js` so `npm run dev` emulates Netlify Functions and local Netlify Database on `http://localhost:5173`.
  - Added the Netlify JSON `$schema` reference to `netlify.toml`.

### Removed
- Removed `@supabase/supabase-js`, `src/lib/supabase.js`, `supabase/schema.sql`, and all Supabase environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `ADMIN_STATS_TOKEN`).

## [2026-11-11]

### Added
- **Full-text note search across all notebooks**:
  - Added a stored generated `tsvector` column (`fts`) and `GIN` index (`notes_fts_idx`) on `public.notes` weighting note titles (`A`) and note content (`B`), queried via `websearch` full-text search.
  - Added a global search input at the top of the Notebooks sidebar (`⌘K` / `Ctrl+K` shortcut focus) with a temporary **Search results** navigation row and color-coded notebook badges on matching note cards.
  - Added a persistent **Clear search** button in the notes list header (replacing the `+` button while searching) that restores the active note's notebook and keeps the selected note open in the editor when clearing.

## [2026-11-09]

### Added
- **Mobile & tablet `/notes` experience**:
  - Responsive 3 → 2 → 1 pane workspace layout (3 panes on desktop, 2-pane split on tablets `<= 960px`, full-screen single-pane list/editor drill-down on phones `<= 700px`).
  - Swipeable slide-out notebooks & account drawer using horizontal CSS scroll-snap, scroll-driven backdrop fade (with JS fallbacks), `inert` background isolation, and `Escape` / backdrop dismissal.
  - Mobile `← Notes` back navigation in the editor toolbar, mobile empty-notebook state inside the notes panel, safe-area inset padding (`viewport-fit=cover`), dynamic viewport sizing (`dvh`/`dvw`), and coarse-pointer touch target sizing.
- **Password-protected `/admin` dashboard** (`031fa1b`):
  - Summary cards for total users, notebooks, and notes, plus a responsive table of the 10 most recent sign-in events.
  - `private.login_events` tracking trigger on `auth.sessions`, bcrypt-gated `public.get_admin_stats` database function, and `/api/admin-stats` serverless endpoint (with local Vite dev middleware support).
- **Netlify deployment configuration** (`758790c`):
  - `netlify.toml` build settings and `/api/admin-stats` function redirect.
- **Initial Uninote Web release** (`adfb949`):
  - Marketing landing page (`/`), Google sign-in page (`/login`), and three-pane notes workspace (`/notes`).
  - Notebook and note CRUD backed by Supabase Postgres with strict per-user Row Level Security (`auth.uid() = user_id`) and automatic `Personal` notebook seeding on first signup.
  - Auto-saving note editor, soft-delete undo toast, keyboard shortcuts, and persistent light/dark theme switcher.

### Changed
- **Google sign-in flow** (`4a475c7`):
  - Switched `/login` to direct Google Identity Services ID-token authentication (`signInWithIdToken` with SHA-256 nonce) with automatic fallback to OAuth redirect when needed.
- **Theme color synchronization**:
  - Updated `<meta name="theme-color">` dynamically across light and dark modes so mobile browser chrome matches the active theme.
- **Mobile input ergonomics**:
  - Increased compact/touch editor body and dialog input font sizes to `16px` to prevent iOS Safari auto-zoom on focus, and made notebook delete controls visible on touch devices without requiring hover.
