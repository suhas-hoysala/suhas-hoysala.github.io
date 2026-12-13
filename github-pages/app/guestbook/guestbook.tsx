'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type GuestbookEntry = {
  id: number;
  body: string;
  created_by: string;
  updated_at: string | null;
};

type GuestbookUser = {
  email: string;
  name: string;
};

type GuestbookSession = {
  token: string;
  user: GuestbookUser;
  expiresAt: string;
};

const BACKEND_URL = (
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  'https://suhas-hoysala-github-io.vercel.app'
).replace(/\/+$/, '');
const BACKEND_ORIGIN = new URL(BACKEND_URL).origin;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isGuestbookEntry(value: unknown): value is GuestbookEntry {
  return (
    isRecord(value) &&
    typeof value.id === 'number' &&
    typeof value.body === 'string' &&
    typeof value.created_by === 'string' &&
    (typeof value.updated_at === 'string' || value.updated_at === null)
  );
}

function isGuestbookSession(value: unknown): value is GuestbookSession {
  return (
    isRecord(value) &&
    typeof value.token === 'string' &&
    typeof value.expiresAt === 'string' &&
    isRecord(value.user) &&
    typeof value.user.email === 'string' &&
    typeof value.user.name === 'string'
  );
}

function isHandoffMessage(
  value: unknown
): value is { type: 'guestbook-auth-handoff'; code: string } {
  return (
    isRecord(value) &&
    value.type === 'guestbook-auth-handoff' &&
    typeof value.code === 'string' &&
    /^[A-Za-z0-9_-]{43}$/.test(value.code)
  );
}

async function responseError(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  if (isRecord(payload) && typeof payload.error === 'string') {
    return payload.error;
  }
  return `Request failed (${response.status}).`;
}

export default function Guestbook() {
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<GuestbookUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const popup = useRef<Window | null>(null);

  const loadEntries = useCallback(async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/guestbook/entries`);
      if (!response.ok) {
        throw new Error(await responseError(response));
      }

      const payload: unknown = await response.json();
      if (!isRecord(payload) || !Array.isArray(payload.entries)) {
        throw new Error('The guestbook response was invalid.');
      }

      const loadedEntries = payload.entries.filter(isGuestbookEntry);
      if (loadedEntries.length !== payload.entries.length) {
        throw new Error('The guestbook response contained invalid entries.');
      }
      setEntries(loadedEntries);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to load guestbook entries.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const exchangeHandoff = useCallback(async (code: string) => {
    const response = await fetch(`${BACKEND_URL}/api/guestbook/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!response.ok) {
      throw new Error(await responseError(response));
    }

    const payload: unknown = await response.json();
    if (!isGuestbookSession(payload)) {
      throw new Error('The sign-in response was invalid.');
    }

    setToken(payload.token);
    setUser(payload.user);
    setError(null);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== BACKEND_ORIGIN ||
        event.source !== popup.current ||
        !isHandoffMessage(event.data)
      ) {
        return;
      }

      popup.current?.close();
      popup.current = null;
      void exchangeHandoff(event.data.code).catch((requestError: unknown) => {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Unable to complete sign-in.'
        );
      });
    };

    window.addEventListener('message', onMessage);
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const handoff = fragment.get('handoff');
    const authError = fragment.get('error');

    if (handoff) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
      void exchangeHandoff(handoff).catch((requestError: unknown) => {
        setError(
          requestError instanceof Error
            ? requestError.message
            : 'Unable to complete sign-in.'
        );
      });
    } else if (authError) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
      setError(
        authError === 'setup_required'
          ? 'The guestbook is not configured yet. Please try again later.'
          : 'GitHub sign-in did not complete. Please try again.'
      );
    }

    void loadEntries();
    return () => window.removeEventListener('message', onMessage);
  }, [exchangeHandoff, loadEntries]);

  function signIn() {
    const callbackUrl = new URL('/api/guestbook/handoff', BACKEND_URL);
    callbackUrl.searchParams.set('mode', 'popup');

    const signInUrl = new URL('/api/auth/signin/github', BACKEND_URL);
    signInUrl.searchParams.set('callbackUrl', callbackUrl.toString());

    const authPopup = window.open(
      signInUrl.toString(),
      'guestbook-github-auth',
      'popup,width=600,height=720'
    );

    if (authPopup) {
      popup.current = authPopup;
    } else {
      window.location.assign(signInUrl.toString());
    }
  }

  async function submitEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) {
      setError('Please sign in with GitHub before posting.');
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const entry = formData.get('entry');
    if (typeof entry !== 'string') {
      setError('Enter a guestbook message.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`${BACKEND_URL}/api/guestbook/entries`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ entry }),
      });
      if (!response.ok) {
        throw new Error(await responseError(response));
      }

      form.reset();
      await loadEntries();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to save the guestbook entry.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function signOut() {
    if (!token) {
      return;
    }

    const response = await fetch(`${BACKEND_URL}/api/guestbook/session`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      setError(await responseError(response));
      return;
    }

    setToken(null);
    setUser(null);
    setError(null);
  }

  return (
    <>
      {user ? (
        <>
          <form
            className="relative max-w-[500px]"
            onSubmit={submitEntry}
          >
            <input
              aria-label="Your message"
              placeholder="Your message..."
              name="entry"
              type="text"
              required
              maxLength={500}
              className="pl-4 pr-32 py-2 mt-1 focus:ring-blue-500 focus:border-blue-500 block w-full border-neutral-300 rounded-md bg-gray-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
            />
            <button
              className="flex items-center justify-center absolute right-1 top-1 px-2 py-1 font-medium h-8 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100 rounded w-16"
              disabled={submitting}
              type="submit"
            >
              {submitting ? 'Saving' : 'Sign'}
            </button>
          </form>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2">
            Signed in as {user.name}.
          </p>
          <button
            className="text-xs text-neutral-700 dark:text-neutral-300 mt-2 mb-6"
            onClick={() => void signOut()}
            type="button"
          >
            Sign out
          </button>
        </>
      ) : (
        <button
          className="px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 rounded p-1 text-sm inline-flex items-center leading-4 text-neutral-900 dark:text-neutral-100 mb-8"
          onClick={signIn}
          type="button"
        >
          <img alt="GitHub logo" src="/github-logo.svg" width="20" height="20" />
          <span className="ml-3">Sign in with GitHub</span>
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400 mb-4">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Loading guestbook…
        </p>
      ) : entries.length ? (
        entries.map((entry) => (
          <div
            key={entry.id}
            className="flex flex-col space-y-1 mb-4"
          >
            <div className="w-full text-sm break-words">
              <span className="text-neutral-600 dark:text-neutral-400 mr-1">
                {entry.created_by}:
              </span>
              {entry.body}
            </div>
          </div>
        ))
      ) : (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          No guestbook entries yet.
        </p>
      )}
    </>
  );
}
