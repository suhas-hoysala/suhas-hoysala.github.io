import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CustomMDX } from 'app/components/mdx';
import { getBlogPosts } from 'app/db/blog';
import { siteUrl } from 'app/site-url';

export const dynamicParams = false;

export function generateStaticParams() {
  return getBlogPosts().map((post) => ({ slug: post.slug }));
}

export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata | undefined {
  let post = getBlogPosts().find((post) => post.slug === params.slug);
  if (!post) {
    return;
  }

  let { title, publishedAt, summary, image } = post.metadata;
  let ogImage = image
    ? new URL(image, siteUrl).toString()
    : `${siteUrl}/og-bg.png`;
  let postUrl = `${siteUrl}/blog/${post.slug}/`;

  return {
    title,
    description: summary,
    openGraph: {
      title,
      description: summary,
      type: 'article',
      publishedTime: publishedAt,
      url: postUrl,
      images: [ogImage],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: summary,
      images: [ogImage],
    },
  };
}

export default function BlogPostPage({
  params,
}: {
  params: { slug: string };
}) {
  let post = getBlogPosts().find((post) => post.slug === params.slug);

  if (!post) {
    notFound();
  }

  let postUrl = `${siteUrl}/blog/${post.slug}/`;
  let image = post.metadata.image
    ? new URL(post.metadata.image, siteUrl).toString()
    : `${siteUrl}/og-bg.png`;

  return (
    <section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.metadata.title,
            datePublished: post.metadata.publishedAt,
            dateModified: post.metadata.publishedAt,
            description: post.metadata.summary,
            image,
            url: postUrl,
            author: {
              '@type': 'Person',
              name: 'Suhas Hoysala',
            },
          }),
        }}
      />
      <h1 className="title font-medium text-2xl tracking-tighter max-w-[650px]">
        {post.metadata.title}
      </h1>
      <time
        className="block mt-2 mb-8 text-sm text-neutral-600 dark:text-neutral-400"
        dateTime={post.metadata.publishedAt}
      >
        {post.metadata.publishedAt}
      </time>
      <article className="prose prose-quoteless prose-neutral dark:prose-invert">
        <CustomMDX source={post.content} />
      </article>
    </section>
  );
}
