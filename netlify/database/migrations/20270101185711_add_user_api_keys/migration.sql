-- Add per-user REST API key support to public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS api_key text,
  ADD COLUMN IF NOT EXISTS api_key_created_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS users_api_key_idx
  ON public.users (api_key)
  WHERE api_key IS NOT NULL;
