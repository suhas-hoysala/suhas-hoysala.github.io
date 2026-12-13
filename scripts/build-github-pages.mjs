import { readdirSync } from 'node:fs';
import { access, cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteRoot = path.join(root, 'github-pages');
const sitePublic = path.join(siteRoot, 'public');
const generatedRoutes = [
  {
    template: path.join(siteRoot, 'templates', 'blog-collection-page.tsx'),
    target: path.join(siteRoot, 'app', 'blogs', '[blog]', 'page.tsx'),
  },
  {
    template: path.join(siteRoot, 'templates', 'blog-post-page.tsx'),
    target: path.join(siteRoot, 'app', 'blog', '[slug]', 'page.tsx'),
  },
];

function hasMdxPosts(directory) {
  try {
    return readdirSync(directory, { withFileTypes: true }).some((entry) => {
      const entryPath = path.join(directory, entry.name);
      return entry.isDirectory()
        ? hasMdxPosts(entryPath)
        : entry.isFile() && path.extname(entry.name) === '.mdx';
    });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}

try {
  await access(sitePublic);
  throw new Error(
    `Refusing to overwrite the existing GitHub Pages assets directory: ${sitePublic}`
  );
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

const createdRoutes = [];

try {
  await cp(path.join(root, 'public'), sitePublic, { recursive: true });

  if (hasMdxPosts(path.join(root, 'content'))) {
    for (const { template, target } of generatedRoutes) {
      try {
        await access(target);
        throw new Error(
          `Refusing to overwrite an existing static route: ${target}`
        );
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }

      await mkdir(path.dirname(target), { recursive: true });
      await cp(template, target);
      createdRoutes.push(target);
    }
  }

  const next = path.join(root, 'node_modules', '.bin', 'next');
  const result = spawnSync(next, ['build', siteRoot], {
    cwd: root,
    env: {
      ...process.env,
      NEXT_PUBLIC_SITE_URL:
        process.env.NEXT_PUBLIC_SITE_URL || 'https://suhas-hoysala.github.io',
    },
    stdio: 'inherit',
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
  }
} finally {
  await Promise.all(createdRoutes.map((route) => rm(route, { force: true })));
  await rm(sitePublic, { recursive: true, force: true });
}
