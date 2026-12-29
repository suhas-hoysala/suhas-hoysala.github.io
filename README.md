# Suhas Hoysala

A personal site for writing, software, and experiments. Built with Next.js, MDX,
and Tailwind CSS.

## Run locally

These steps create a PostgreSQL database on your computer. The local app is
blocked from connecting to remote databases, so guestbook posts made locally
cannot be written to the hosted database.

1. Install [Bun](https://bun.sh/) and [Docker Desktop](https://www.docker.com/products/docker-desktop/), then open Docker Desktop.
2. In a terminal, from this repository folder, install the packages and create a local database container:

```bash
bun install
docker run --name suhas-local-postgres \
  --publish 127.0.0.1:55432:5432 \
  --env POSTGRES_USER=guestbook \
  --env POSTGRES_PASSWORD=local-dev-only \
  --env POSTGRES_DB=guestbook \
  --volume suhas-local-postgres-data:/var/lib/postgresql/data \
  --detach postgres:16-alpine
```

   Run that `docker run` command only once. On later runs, start the existing
   database with `docker start suhas-local-postgres`.

3. Create the tables in the local database:

```bash
docker exec -i suhas-local-postgres psql -U guestbook -d guestbook <<'SQL'
CREATE TABLE IF NOT EXISTS redirects (
  id SERIAL PRIMARY KEY,
  source VARCHAR(255) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  permanent BOOLEAN NOT NULL
);

CREATE TABLE IF NOT EXISTS guestbook (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS views (
  slug VARCHAR(255) PRIMARY KEY,
  count INT NOT NULL
);

CREATE TABLE IF NOT EXISTS guestbook_api_tokens (
  token_hash CHAR(64) PRIMARY KEY,
  token_type VARCHAR(16) NOT NULL
    CHECK (token_type IN ('handoff', 'session')),
  email VARCHAR(255) NOT NULL,
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS guestbook_api_tokens_expires_at_idx
  ON guestbook_api_tokens (expires_at);
SQL
```

4. Create `.env.local` from the example:

```bash
cp -n .env.example .env.local
```

   The `-n` option keeps an existing `.env.local` intact. Open `.env.local` in
   a text editor. Set `POSTGRES_URL` to this exact local
   address—do not paste the Vercel/online database URL here:

```text
POSTGRES_URL=postgres://guestbook:local-dev-only@127.0.0.1:55432/guestbook
```

   Keep `AUTH_SECRET` private; generate one with `openssl rand -base64 32`.
   For GitHub sign-in, use the OAuth App whose Client ID and Client secret are
   in `OAUTH_CLIENT_KEY` and `OAUTH_CLIENT_SECRET`. In GitHub, open **Settings
   → Developer settings → OAuth Apps → your app** and add this as an
   **additional** Authorization callback URL:

```text
http://localhost:3000/api/auth/callback/github
```

   Keep the existing production callback URL; do not replace or delete it.
   GitHub allows up to 10 callback URLs for an OAuth App. Restart
   `bun run dev` after changing `.env.local`. See GitHub's
   [OAuth App registration instructions](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)
   and the [guestbook setup guide](docs/github-pages-guestbook.md).

   **If GitHub says “The `redirect_uri` is not associated with this
   application,”** the app identified by the client ID in `.env.local` does
   not have the local callback registered. Open that OAuth App's settings and
   add this exact URL as an additional callback:

```text
http://localhost:3000/api/auth/callback/github
```

   Keep the production callback too, then restart `bun run dev`. Check that
   `OAUTH_CLIENT_KEY` and `OAUTH_CLIENT_SECRET` in `.env.local` belong to the
   same OAuth App you edited.

5. Start the site:

```bash
bun run dev
```

   Open [http://localhost:3000/guestbook/](http://localhost:3000/guestbook/).
   Stop the site with **Ctrl+C**. Your local database keeps its data; stop it
   when you are finished with `docker stop suhas-local-postgres`, and start it
   next time with `docker start suhas-local-postgres`.

The database host guard rejects remote `POSTGRES_URL` values in local runs.
The rest of the site and blog content can also be developed without setting up
the database or OAuth.

## Add a blog or post

Each first-level folder inside `content/` is a blog. Add an MDX file inside it
for each post:

```text
content/
  field-notes/
    first-post.mdx
  software/
    another-post.mdx
```

Every post needs frontmatter with a title, publication date, and short summary:

```mdx
---
title: "A first post"
publishedAt: "2026-12-12"
summary: "A short introduction to this post."
blogTitle: "Field Notes"
blogDescription: "Observations and ideas from day to day."
---

Write the post here using Markdown and MDX.
```

`blogTitle` and `blogDescription` are optional; without them, the blog name is
generated from its folder name. Add more posts to that folder, or create another
folder to start a new blog. Post filenames become their URL slugs at
`/blog/{filename}`; keep filenames unique across all blog folders. Blogs are
listed at `/blog`, with each collection at `/blogs/{folder-name}`.

Existing MDX features, including custom components, remain available in posts.
The production build no longer runs a setup script that deletes content.

## Hosting

GitHub Pages serves a static export built from `github-pages/`. Pushes to
`main` run `.github/workflows/deploy-pages.yml`; in repository Settings >
Pages, set the source to **GitHub Actions**. Run `bun run build:github-pages`
to build the export locally. The static site shares the app's pages and MDX
content, including each blog collection and post. The GitHub Pages host is the
root domain `https://suhas-hoysala.github.io`, so no `basePath` is needed.

GitHub Pages only hosts static files. Its guestbook interface calls the Vercel
API for GitHub sign-in and database-backed entries; the Vercel guestbook page is
not opened during normal use. Admin pages and database-backed view counts
remain on Vercel. See [the guestbook setup
guide](docs/github-pages-guestbook.md) for OAuth, environment variables, and
database setup. The Vercel application continues to deploy from the repository
root.

The GitHub Pages address (`suhas-hoysala.github.io`) is owned by GitHub and
cannot be assigned as a Vercel domain. Open Graph links and canonical URLs use
the URL set in `NEXT_PUBLIC_SITE_URL`, or the deployment host when running on
Vercel.

## Deploy the server-side application to Vercel

The Vercel project uses the repository root (`./`) and the Next.js framework
preset. Pushes to `main` deploy the server-rendered application to its
production domain.

For the guestbook, add these environment variables to the Vercel project as
described in the [guestbook setup guide](docs/github-pages-guestbook.md):

- `AUTH_SECRET`: a private random value (generate with `openssl rand -base64 32`)
- `OAUTH_CLIENT_KEY` and `OAUTH_CLIENT_SECRET`: a GitHub OAuth app's credentials
- `POSTGRES_URL`: a Postgres connection string
- `SITE_OWNER_EMAIL`: the GitHub account email permitted to administer entries

Set the GitHub OAuth app's callback URL to
`https://<your-production-domain>/api/auth/callback/github`. After provisioning
the database, create the tables used by the app:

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
```

Guestbook email notifications are optional. To enable them, also set
`GUESTBOOK_FROM_EMAIL` to a verified Resend sender and `RESEND_SECRET`. Apply
environment-variable changes and redeploy the project.

## Optional guestbook configuration

The guestbook and admin page require the corresponding database and GitHub OAuth
settings in `.env.local`. Set `SITE_OWNER_EMAIL` to the GitHub account email
allowed to administer the guestbook. To enable guestbook email notifications,
also set `GUESTBOOK_FROM_EMAIL` to a sender address verified with Resend and
provide `RESEND_SECRET`.
