import Link from "next/link";

const options = [
  {
    href: "/create-qr",
    title: "Create My QR",
    description:
      "Register your details and generate a unique QR code to show at attendance.",
    cta: "Generate QR",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-6 w-6"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-3z" />
      </svg>
    ),
  },
  {
    href: "/scanner",
    title: "Scan QR",
    description:
      "Open the camera scanner to verify a student's QR and mark attendance.",
    cta: "Open scanner",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-6 w-6"
        aria-hidden="true"
      >
        <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
        <line x1="7" y1="12" x2="17" y2="12" />
      </svg>
    ),
  },
];

export default function Home() {
  return (
    <div className="flex flex-col items-center gap-10 py-12 text-center">
      <div className="max-w-xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
          Student attendance
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
          Attendance, minus the register book.
        </h1>
        <p className="text-stone-600">
          Students generate a personal QR code once. The scanner verifies it and
          records attendance instantly — with duplicate protection built in.
        </p>
      </div>

      <div className="grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        {options.map((option) => (
          <Link
            key={option.href}
            href={option.href}
            className="group flex flex-col items-start gap-4 rounded-2xl border border-stone-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-700/40 hover:shadow-md"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition group-hover:bg-teal-700 group-hover:text-white">
              {option.icon}
            </span>
            <span className="space-y-1.5">
              <span className="block text-base font-semibold text-stone-900">
                {option.title}
              </span>
              <span className="block text-sm leading-relaxed text-stone-500">
                {option.description}
              </span>
            </span>
            <span className="mt-auto text-sm font-medium text-teal-700">
              {option.cta} →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
