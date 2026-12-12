import { getBlogCollections, getBlogPosts } from 'app/db/blog';
import { siteUrl } from 'app/site-url';

export default function sitemap() {
  let lastModified = new Date();
  let routes = ['', '/work', '/uses', '/blog', '/guestbook'].map((route) => ({
    url: `${siteUrl}${route}/`,
    lastModified,
  }));
  let collections = getBlogCollections().map((collection) => ({
    url: `${siteUrl}/blogs/${collection.slug}/`,
    lastModified: new Date(collection.posts[0].metadata.publishedAt),
  }));
  let posts = getBlogPosts().map((post) => ({
    url: `${siteUrl}/blog/${post.slug}/`,
    lastModified: new Date(post.metadata.publishedAt),
  }));

  return [...routes, ...collections, ...posts];
}
