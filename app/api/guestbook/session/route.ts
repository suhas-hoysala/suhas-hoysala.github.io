import { metric } from '@vercel/functions';
import {
  exchangeGuestbookHandoff,
  getGuestbookApiUser,
  revokeGuestbookApiToken,
} from 'app/db/guestbook-api';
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

    const payload: unknown = await request.json().catch(() => null);
    if (
      !payload ||
      typeof payload !== 'object' ||
      !('code' in payload) ||
      typeof payload.code !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(payload.code)
    ) {
      outcome = 'invalid_request';
      return guestbookJson(request, { error: 'Invalid sign-in handoff.' }, 400);
    }

    const session = await exchangeGuestbookHandoff(payload.code);
    if (!session) {
      outcome = 'expired_handoff';
      return guestbookJson(
        request,
        { error: 'The sign-in handoff expired. Please sign in again.' },
        401
      );
    }

    return guestbookJson(request, session);
  } catch (error) {
    outcome = 'error';
    console.error('Failed to exchange guestbook sign-in handoff.', error);
    return guestbookJson(
      request,
      { error: 'Unable to complete sign-in.' },
      500
    );
  } finally {
    metric('guestbook.session.exchange', 1, { outcome });
    metric(
      'guestbook.session.exchange.duration_ms',
      performance.now() - startedAt,
      { outcome }
    );
  }
}

export async function DELETE(request: Request) {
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

    await revokeGuestbookApiToken(token);
    return guestbookJson(request, { ok: true });
  } catch (error) {
    outcome = 'error';
    console.error('Failed to revoke guestbook API session.', error);
    return guestbookJson(
      request,
      { error: 'Unable to sign out.' },
      500
    );
  } finally {
    metric('guestbook.session.revoke', 1, { outcome });
    metric(
      'guestbook.session.revoke.duration_ms',
      performance.now() - startedAt,
      { outcome }
    );
  }
}

export function OPTIONS(request: Request) {
  return guestbookOptions(request, 'POST, DELETE, OPTIONS');
}
