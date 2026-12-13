# Suhas Hoysala

A personal site for writing, software, and experiments. Built with Next.js, MDX,
and Tailwind CSS.

## Run locally

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` to
`.env.local` to configure the database-backed guestbook and authentication.
Set `AUTH_SECRET` to the output of `openssl rand -base64 32`, then fill in the
GitHub OAuth and Postgres values. The rest of the site and blog content can be
developed without these services.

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
