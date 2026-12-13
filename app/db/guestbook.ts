import { metric } from '@vercel/functions';
import { sql } from './postgres';

type GuestbookEntryInput = {
  email: string;
  createdBy: string;
  body: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };

    return entities[character];
  });
}

export async function createGuestbookEntry({
  email,
  createdBy,
  body,
}: GuestbookEntryInput) {
  const ownerEmail = process.env.SITE_OWNER_EMAIL;
  const fromEmail = process.env.GUESTBOOK_FROM_EMAIL;
  const resendSecret = process.env.RESEND_SECRET;

  if (
    (fromEmail || resendSecret) &&
    (!ownerEmail || !fromEmail || !resendSecret)
  ) {
    throw new Error(
      'Guestbook email notifications are only partially configured.'
    );
  }

  await sql`
    INSERT INTO guestbook (email, body, created_by, created_at)
    VALUES (${email}, ${body}, ${createdBy}, NOW())
  `;

  if (fromEmail && ownerEmail && resendSecret) {
    const startedAt = performance.now();
    let outcome = 'success';
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: ownerEmail,
          subject: 'New Guestbook Entry',
          html: `<p>Email: ${escapeHtml(email)}</p><p>Message: ${escapeHtml(body)}</p>`,
        }),
      });

      if (!response.ok) {
        outcome = 'error';
        throw new Error(
          `Guestbook notification request failed with status ${response.status}.`
        );
      }
    } catch (error) {
      outcome = 'error';
      throw error;
    } finally {
      metric('guestbook.notification.send', 1, { outcome });
      metric(
        'guestbook.notification.send.duration_ms',
        performance.now() - startedAt,
        { outcome }
      );
    }
  }
}
