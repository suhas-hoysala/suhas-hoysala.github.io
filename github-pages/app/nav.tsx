import Link from 'next/link';

const navItems = [
  { href: '/', label: 'home' },
  { href: '/work', label: 'work' },
  { href: '/blog', label: 'blog' },
  { href: '/guestbook', label: 'guestbook' },
];

export function Navbar() {
  return (
    <aside className="-ml-[8px] mb-16 tracking-tight">
      <nav
        className="flex flex-row items-start relative px-0 pb-0 fade md:overflow-auto scroll-pr-6 md:relative"
        id="nav"
      >
        <div className="flex flex-row space-x-0 pr-10">
          {navItems.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="transition-all hover:text-neutral-800 dark:hover:text-neutral-200 flex align-middle relative py-1 px-2"
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </aside>
  );
}
