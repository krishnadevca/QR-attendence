import Link from "next/link";

const links = [
  { href: "/", label: "Home" },
  { href: "/create-qr", label: "Create QR" },
  { href: "/scanner", label: "Scanner" },
  { href: "/admin", label: "Admin" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-stone-200/80 bg-[#f5f4f1]/90 backdrop-blur">
      <nav className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-3z" />
            </svg>
          </span>
          <span className="text-base font-semibold tracking-tight text-stone-900">
            QR Attendance
          </span>
        </Link>
        <div className="flex items-center gap-1 text-sm">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-1.5 text-stone-600 transition hover:bg-stone-200/60 hover:text-stone-900"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
