# GitHub Pages Guestbook and Vercel Setup

The guestbook interface is served from GitHub Pages. Vercel remains the
server-side API and database host; the Pages site calls its API in the
background. Visitors stay on the Pages site while signing in through a popup.
GitHub handles the OAuth prompt, and the Vercel callback returns a short-lived,
single-use handoff code to the Pages UI. The UI exchanges it for an API token
kept in memory only. Reloading the guestbook requires signing in again.

GitHub Pages cannot store guestbook entries or protect secrets, so the database
and GitHub OAuth credentials must remain on Vercel. Do not put credentials in
`NEXT_PUBLIC_*` variables or in the Pages workflow.

## 1. Create a GitHub OAuth App

Open GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**.
The form fields should be:

| GitHub field | Value |
| --- | --- |
| Application name | `Suhas Guestbook` (or another recognizable name) |
| Homepage URL | `https://suhas-hoysala.github.io` |
| Authorization callback URL | `https://suhas-hoysala-github-io.vercel.app/api/auth/callback/github` |

Register the app, copy its **Client ID**, and use **Generate a new client
secret** to create a **Client secret**. Keep the secret private. If the
production Vercel hostname changes, update the callback URL in this OAuth App.

## 2. Add variables to the Vercel project

Open [the Vercel project's Environment Variables
settings](https://vercel.com/suhas-d0a3/suhas-hoysala-github-io/settings/environment-variables).
For each variable, the form asks for its key/name, value, target environments,
and whether it should be stored as a Secret or Config.

Add these values for **Production**:

| Key | Value | Type |
| --- | --- | --- |
| `OAUTH_CLIENT_KEY` | The GitHub OAuth App's Client ID | Config |
| `OAUTH_CLIENT_SECRET` | The GitHub OAuth App's Client secret | Secret |
| `POSTGRES_URL` | The Postgres connection string for the guestbook database | Secret |

The app already uses `AUTH_SECRET` for Auth.js; keep its existing Vercel value.
Do not expose or rotate it as part of this setup. Preview login requires a
separate OAuth setup with a matching callback URL; adding production
credentials to Preview alone will not make preview callbacks work.

Optional:

- `SITE_OWNER_EMAIL`: the email address of the GitHub account allowed to use
  the Vercel-hosted admin page.
- `GUESTBOOK_FROM_EMAIL` and `RESEND_SECRET`: configure both, along with
  `SITE_OWNER_EMAIL`, only if guestbook email notifications are wanted.

The GitHub Pages workflow already sets the public `NEXT_PUBLIC_BACKEND_URL` to
the production Vercel hostname. It is not a secret and does not belong in the
Vercel environment variable settings.

After saving environment variables, redeploy the Vercel project so the
production functions receive them. Do not paste the values into source files,
chat, or the GitHub repository.

## 3. Create the database tables

Create the existing application tables and the one-time guestbook API token
table in the Postgres database referenced by `POSTGRES_URL`:

```sql
CREATE TABLE redirects (
  id SERIAL PRIMARY KEY,
  source VARCHAR(255) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  permanent BOOLEAN NOT NULL
);

CREATE TABLE guestbook (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP
);

CREATE TABLE views (
  slug VARCHAR(255) PRIMARY KEY,
  count INT NOT NULL
);

CREATE TABLE guestbook_api_tokens (
  token_hash CHAR(64) PRIMARY KEY,
  token_type VARCHAR(16) NOT NULL
    CHECK (token_type IN ('handoff', 'session')),
  email VARCHAR(255) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX guestbook_api_tokens_expires_at_idx
  ON guestbook_api_tokens (expires_at);
```

The API stores only SHA-256 hashes of the one-time handoff codes and temporary
session tokens. Handoff codes expire after five minutes and can be exchanged
only once; API sessions expire after 12 hours and are removed when the user
signs out.

## 4. Deploy and verify

The GitHub Pages workflow builds the static UI and calls the production Vercel
API. It does not need OAuth or database secrets. After the Vercel environment
variables and database tables are ready:

1. Deploy the current repository `main` branch to Vercel.
2. Visit `https://suhas-hoysala-github-io.vercel.app/api/guestbook/entries`.
   With the database configured, this should return JSON containing `entries`.
3. Visit `https://suhas-hoysala.github.io/guestbook/`, verify entries load,
   then test GitHub sign-in and posting.

The browser makes API requests to Vercel, but does not open the Vercel guestbook
page. GitHub OAuth still uses GitHub's authorization page and a brief Vercel
callback endpoint; the callback returns the user to the Pages UI.
