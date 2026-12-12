import '../../app/global.css';
import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { SandpackCSS } from '../../app/blog/[slug]/sandpack';
import { siteUrl } from 'app/site-url';
import { Navbar } from './nav';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Suhas Hoysala',
    template: '%s | Suhas Hoysala',
  },
  description: 'Personal writing and projects by Suhas Hoysala.',
  openGraph: {
    title: 'Suhas Hoysala',
    description: 'Personal writing and projects by Suhas Hoysala.',
    url: siteUrl,
    siteName: 'Suhas Hoysala',
    locale: 'en_US',
    type: 'website',
    images: [`${siteUrl}/og-bg.png`],
  },
  robots: {
    index: true,
    follow: true,
  },
  twitter: {
    title: 'Suhas Hoysala',
    card: 'summary_large_image',
    images: [`${siteUrl}/og-bg.png`],
  },
};

export default function GitHubPagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} text-black bg-white dark:text-white dark:bg-[#111010]`}
    >
      <head>
        <SandpackCSS />
      </head>
      <body className="antialiased max-w-2xl mb-40 flex flex-col md:flex-row mx-4 mt-8 lg:mx-auto">
        <main className="flex-auto min-w-0 mt-6 flex flex-col px-2 md:px-0">
          <Navbar />
          {children}
        </main>
      </body>
    </html>
  );
}
