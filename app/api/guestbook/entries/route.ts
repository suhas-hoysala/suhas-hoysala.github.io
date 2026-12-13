import { metric } from '@vercel/functions';
import { createGuestbookEntry } from 'app/db/guestbook';
import {
  getGuestbookApiUser,
} from 'app/db/guestbook-api';
import { getGuestbookEntries } from 'app/db/queries';
import {
  guestbookJson,
  guestbookOptions,
  isAllowedGuestbookRequest,
} from '../cors';

function bearerToken(request: Request) {
  const authorization = request.headers.get('authorization');
  const match = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  return match?.[1] ?? null;
}

export async function GET(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    if (!process.env.POSTGRES_URL) {
      outcome = 'unconfigured';
      return guestbookJson(
        request,
        { error: 'The guestbook database is not configured.' },
        503
      );
    }

    const entries = await getGuestbookEntries();
    return guestbookJson(request, { entries });
  } catch (error) {
    outcome = 'error';
    console.error('Failed to read guestbook entries.', error);
    return guestbookJson(
      request,
      { error: 'Unable to load guestbook entries.' },
      500
    );
  } finally {
    metric('guestbook.entries.read', 1, { outcome });
    metric('guestbook.entries.read.duration_ms', performance.now() - startedAt, {
      outcome,
    });
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    if (!isAllowedGuestbookRequest(request)) {
      outcome = 'rejected_origin';
      return guestbookJson(request, { error: 'Origin not allowed.' }, 403);
    }

    if (!process.env.POSTGRES_URL) {
      outcome = 'unconfigured';
      return guestbookJson(
        request,
        { error: 'The guestbook database is not configured.' },
        503
      );
    }

    const token = bearerToken(request);
    if (!token) {
      outcome = 'unauthorized';
      return guestbookJson(request, { error: 'Please sign in again.' }, 401);
    }

    const user = await getGuestbookApiUser(token);
    if (!user) {
      outcome = 'unauthorized';
      return guestbookJson(request, { error: 'Please sign in again.' }, 401);
    }

    const payload: unknown = await request.json().catch(() => null);
    if (
      !payload ||
      typeof payload !== 'object' ||
      !('entry' in payload) ||
      typeof payload.entry !== 'string'
    ) {
      outcome = 'invalid_request';
      return guestbookJson(request, { error: 'Enter a guestbook message.' }, 400);
    }

    const body = payload.entry.trim();
    if (!body || body.length > 500) {
      outcome = 'invalid_request';
      return guestbookJson(
        request,
        { error: 'Messages must be between 1 and 500 characters.' },
        400
      );
    }

    await createGuestbookEntry({
      email: user.email,
      createdBy: user.created_by,
      body,
    });

    return guestbookJson(request, { ok: true }, 201);
  } catch (error) {
    outcome = 'error';
    console.error('Failed to save guestbook entry.', error);
    return guestbookJson(
      request,
      { error: 'Unable to save the guestbook entry.' },
      500
    );
  } finally {
    metric('guestbook.entries.write', 1, { outcome });
    metric(
      'guestbook.entries.write.duration_ms',
      performance.now() - startedAt,
      { outcome }
    );
  }
}

export function OPTIONS(request: Request) {
  return guestbookOptions(request, 'GET, POST, OPTIONS');
}
