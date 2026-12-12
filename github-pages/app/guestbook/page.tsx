export const metadata = {
  title: 'Guestbook',
  description: 'Sign my guestbook and leave your mark.',
};

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  'https://suhas-hoysala-github-io.vercel.app';

export default function GuestbookPage() {
  return (
    <section>
      <h1 className="font-medium text-2xl mb-8 tracking-tighter">
        sign my guestbook
      </h1>
      <p className="mb-4 text-sm text-neutral-600 dark:text-neutral-400">
        GitHub Pages serves a static site, so guestbook sign-in and submissions
        run on the server-side application.
      </p>
      <a
        href={`${backendUrl.replace(/\/+$/, '')}/guestbook`}
        className="underline underline-offset-2"
      >
        Open the guestbook
      </a>
    </section>
  );
}
