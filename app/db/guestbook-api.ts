import { createHash, randomBytes } from 'node:crypto';
import { sql } from './postgres';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export type GuestbookApiUser = {
  email: string;
  created_by: string;
};

export async function createGuestbookHandoff(
  email: string,
  createdBy: string
) {
  const handoffCode = randomBytes(32).toString('base64url');

  await sql`
    DELETE FROM guestbook_api_tokens
    WHERE expires_at <= NOW()
  `;

  await sql`
    INSERT INTO guestbook_api_tokens
      (token_hash, token_type, email, created_by, expires_at)
    VALUES
      (${hashToken(handoffCode)}, 'handoff', ${email}, ${createdBy},
       NOW() + INTERVAL '5 minutes')
  `;

  return handoffCode;
}

export async function exchangeGuestbookHandoff(handoffCode: string) {
  const token = randomBytes(32).toString('base64url');
  const [session] = await sql`
    WITH consumed AS (
      DELETE FROM guestbook_api_tokens
      WHERE token_hash = ${hashToken(handoffCode)}
        AND token_type = 'handoff'
        AND expires_at > NOW()
      RETURNING email, created_by
    )
    INSERT INTO guestbook_api_tokens
      (token_hash, token_type, email, created_by, expires_at)
    SELECT
      ${hashToken(token)}, 'session', email, created_by,
      NOW() + INTERVAL '12 hours'
    FROM consumed
    RETURNING email, created_by, expires_at
  `;

  if (!session) {
    return null;
  }

  return {
    token,
    user: {
      email: session.email,
      name: session.created_by,
    },
    expiresAt: session.expires_at,
  };
}

export async function getGuestbookApiUser(token: string) {
  const [user] = await sql<GuestbookApiUser[]>`
    SELECT email, created_by
    FROM guestbook_api_tokens
    WHERE token_hash = ${hashToken(token)}
      AND token_type = 'session'
      AND expires_at > NOW()
  `;

  return user ?? null;
}

export async function revokeGuestbookApiToken(token: string) {
  const deleted = await sql`
    DELETE FROM guestbook_api_tokens
    WHERE token_hash = ${hashToken(token)}
      AND token_type = 'session'
    RETURNING token_hash
  `;

  return deleted.length > 0;
}
