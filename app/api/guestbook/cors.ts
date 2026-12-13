const PAGES_ORIGIN = 'https://suhas-hoysala.github.io';

function isAllowedOrigin(origin: string | null) {
  return (
    origin === PAGES_ORIGIN ||
    (process.env.NODE_ENV === 'development' && origin === 'http://localhost:3000')
  );
}

export function isAllowedGuestbookRequest(request: Request) {
  return isAllowedOrigin(request.headers.get('origin'));
}

export function guestbookJson(
  request: Request,
  body: unknown,
  status = 200
) {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });
  const origin = request.headers.get('origin');

  if (isAllowedOrigin(origin) && origin) {
    headers.set('Access-Control-Allow-Origin', origin);
  }

  return Response.json(body, { status, headers });
}

export function guestbookOptions(request: Request, methods: string) {
  const origin = request.headers.get('origin');
  if (!isAllowedOrigin(origin) || !origin) {
    return new Response(null, {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': methods,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    },
  });
}
