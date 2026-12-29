import { metric } from '@vercel/functions';
import { auth } from 'app/auth';
import { createGuestbookHandoff } from 'app/db/guestbook-api';

export const dynamic = 'force-dynamic';

const PAGES_ORIGIN = 'https://suhas-hoysala.github.io';
const PAGES_GUESTBOOK_URL = `${PAGES_ORIGIN}/guestbook/`;

function redirectToPages(error?: string) {
  const destination = new URL(PAGES_GUESTBOOK_URL);
  if (error) {
    destination.hash = new URLSearchParams({ error }).toString();
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: destination.toString(),
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

function popupHandoffResponse(code: string) {
  const message = JSON.stringify({
    type: 'guestbook-auth-handoff',
    code,
  });
  const targetOrigin = JSON.stringify(PAGES_ORIGIN);
  const fallbackUrl = JSON.stringify(`${PAGES_GUESTBOOK_URL}#handoff=${code}`);
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Signing in</title></head>
  <body>
    <p>Signing in to the guestbook…</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${message}, ${targetOrigin});
        window.close();
      } else {
        window.location.replace(${fallbackUrl});
      }
    </script>
  </body>
</html>`;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
    },
  });
}

export async function GET(request: Request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    if (!process.env.POSTGRES_URL) {
      outcome = 'unconfigured';
      return redirectToPages('setup_required');
    }

    const session = await auth();
    const email = session?.user?.email;
    if (!email) {
      outcome = 'unauthorized';
      return redirectToPages('sign_in_failed');
    }

    const createdBy = session.user?.name || email;
    const code = await createGuestbookHandoff(email, createdBy);
    const mode = new URL(request.url).searchParams.get('mode');

    return mode === 'popup'
      ? popupHandoffResponse(code)
      : redirectToPagesWithCode(code);
  } catch (error) {
    outcome = 'error';
    console.error('Failed to create guestbook sign-in handoff.', error);
    return redirectToPages('sign_in_failed');
  } finally {
    metric('guestbook.session.handoff', 1, { outcome });
    metric(
      'guestbook.session.handoff.duration_ms',
      performance.now() - startedAt,
      { outcome }
    );
  }
}

function redirectToPagesWithCode(code: string) {
  const destination = new URL(PAGES_GUESTBOOK_URL);
  destination.hash = new URLSearchParams({ handoff: code }).toString();

  return new Response(null, {
    status: 303,
    headers: {
      Location: destination.toString(),
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
