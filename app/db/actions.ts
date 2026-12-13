'use server';

import { auth } from 'app/auth';
import { type Session } from 'next-auth';
import { sql } from './postgres';
import { createGuestbookEntry } from './guestbook';
import { revalidatePath, unstable_noStore as noStore } from 'next/cache';

export async function increment(slug: string) {
  if (!process.env.POSTGRES_URL) {
    return;
  }

  noStore();
  await sql`
    INSERT INTO views (slug, count)
    VALUES (${slug}, 1)
    ON CONFLICT (slug)
    DO UPDATE SET count = views.count + 1
  `;
}

async function getSession(): Promise<Session> {
  let session = await auth();
  if (!session || !session.user) {
    throw new Error('Unauthorized');
  }

  return session;
}

export async function saveGuestbookEntry(formData: FormData) {
  let session = await getSession();
  let user = session.user;
  if (!user?.email) {
    throw new Error('Your GitHub account must have a verified email address.');
  }

  let email = user.email;
  let body = formData.get('entry')?.toString().trim() || '';
  if (!body || body.length > 500) {
    throw new Error('Guestbook entries must be between 1 and 500 characters.');
  }

  await createGuestbookEntry({
    email,
    createdBy: user.name || email,
    body,
  });

  revalidatePath('/guestbook');
}

export async function deleteGuestbookEntries(selectedEntries: string[]) {
  let session = await getSession();
  let email = session.user?.email as string;

  if (!process.env.SITE_OWNER_EMAIL || email !== process.env.SITE_OWNER_EMAIL) {
    throw new Error('Unauthorized');
  }

  let selectedEntriesAsNumbers = selectedEntries.map(Number);
  let arrayLiteral = `{${selectedEntriesAsNumbers.join(',')}}`;

  await sql`
    DELETE FROM guestbook
    WHERE id = ANY(${arrayLiteral}::int[])
  `;

  revalidatePath('/admin');
  revalidatePath('/guestbook');
}
