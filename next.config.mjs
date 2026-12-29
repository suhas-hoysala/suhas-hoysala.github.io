import postgres from 'postgres';

const databaseUrl = process.env.POSTGRES_URL;
const isVercelProduction =
  process.env.VERCEL === '1' && process.env.NODE_ENV === 'production';
const localHosts = ['localhost', '127.0.0.1', '[::1]'];
const databaseHostname = databaseUrl ? new URL(databaseUrl).hostname : null;
const isLocalDatabase = databaseHostname
  ? localHosts.includes(databaseHostname)
  : false;

if (databaseUrl && !isVercelProduction && !isLocalDatabase) {
  throw new Error(
    'Local runs require a local PostgreSQL host in POSTGRES_URL. Remote databases are blocked to prevent accidental writes.'
  );
}

const sql = postgres(databaseUrl, {
  ssl: isLocalDatabase ? false : 'allow',
});

const nextConfig = {
  experimental: {
    ppr: true,
    useLightningcss: true,
  },
  async redirects() {
    if (!process.env.POSTGRES_URL) {
      return [];
    }

    let redirects = await sql`
      SELECT source, destination, permanent
      FROM redirects;
    `;

    return redirects.map(({ source, destination, permanent }) => ({
      source,
      destination,
      permanent: !!permanent,
    }));
  },
  headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

const ContentSecurityPolicy = `
    default-src 'self' vercel.live;
    script-src 'self' 'unsafe-eval' 'unsafe-inline' cdn.vercel-insights.com vercel.live va.vercel-scripts.com;
    style-src 'self' 'unsafe-inline';
    img-src * blob: data:;
    media-src 'none';
    connect-src *;
    font-src 'self' data:;
    frame-src 'self' *.codesandbox.io vercel.live;
`;

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: ContentSecurityPolicy.replace(/\n/g, ''),
  },
  {
    key: 'Referrer-Policy',
    value: 'origin-when-cross-origin',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains; preload',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

export default nextConfig;
