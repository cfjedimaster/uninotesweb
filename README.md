# Uninote Web

Web port of the TinyJS **Uninote** desktop app, built with **Vite**, **Alpine.js v3**, **Google Identity Services**, **Netlify Functions**, and **Netlify Database (Postgres)**.

## Routes

- **`/`** — Marketing landing page (auto-redirects to `/notes` when signed in)
- **`/login`** — Google sign-in card (auto-redirects to `/notes` when signed in)
- **`/notes`** — Uninote three-pane workspace (seeds a default `Personal` notebook on first signup and includes sidebar links to **Profile** and **Log out**)
- **`/profile`** — Account summary, workspace counts, and personal REST API key management (reveal, copy, and regenerate)
- **`/docs`** — Read-only Redoc documentation for the `/api/v1/` REST API (with downloadable [openapi.yaml](docs/openapi.yaml))
- **`/admin`** — Password-protected admin overview showing total users, notebooks, notes, and the latest 10 sign-in events
- **`/privacy`** — Public Privacy Policy
- **`/terms`** — Public Terms of Service

## REST API (`/api/v1/`)

Authenticated via `Authorization: Bearer <api-key>` or `X-API-Key: <api-key>` (keys are managed on `/profile`):

- `GET /api/v1/notebooks`, `POST /api/v1/notebooks`
- `GET /api/v1/notebooks/:id`, `PUT /api/v1/notebooks/:id`, `PATCH /api/v1/notebooks/:id`, `DELETE /api/v1/notebooks/:id`
- `GET /api/v1/notes` (optional `?notebookId=<uuid>`), `POST /api/v1/notes`
- `GET /api/v1/notes/:id`, `PUT /api/v1/notes/:id`, `PATCH /api/v1/notes/:id`, `DELETE /api/v1/notes/:id`

See `/docs` (or `docs/openapi.yaml`) for full schemas and status codes.

---

## Setup

### 1. Environment Variables

Copy `.env.example` to `.env` and fill in your Google OAuth Client ID and admin password:

```bash
cp .env.example .env
```

```dotenv
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
ADMIN_PASSWORD=your-admin-password
```

`NETLIFY_DB_URL` is provisioned and injected automatically by Netlify Database (locally via `@netlify/vite-plugin` / `netlify dev`, and on Netlify deploys).

### 2. Local Database Migrations

Apply the Postgres migrations in `netlify/database/migrations/` to your local development database:

```bash
netlify database migrations apply
```

On Netlify Deploy Previews and production deploys, migrations apply automatically before publish.

### 3. Google Cloud OAuth 2.0 Client ID

1. Open the [Google Auth Platform — Clients Console](https://console.cloud.google.com/auth/clients).
2. Configure the consent screen / branding if you haven't already, and ensure `openid`, `.../auth/userinfo.email`, and `.../auth/userinfo.profile` scopes are enabled under **Data Access**.
3. Create (or update) a **Web application** client and add your **Authorized JavaScript origins**:
   - `http://localhost:5173`
   - `https://uninote.raymondcamden.com`
4. Copy the **Client ID** into `VITE_GOOGLE_CLIENT_ID` (scoped to both **Builds** and **Functions** on Netlify).

---

## Local Development

```bash
npm install
netlify database migrations apply
npm run dev
```

Then visit `http://localhost:5173/`.
