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

export const sql = postgres(databaseUrl!, {
  ssl: isLocalDatabase ? false : 'allow',
});
