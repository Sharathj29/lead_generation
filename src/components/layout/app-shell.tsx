import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/layout/logout-button";

const nav = [
  { href: "/", label: "Leads" },
  { href: "/queue", label: "Approval queue" },
  { href: "/reporting", label: "Reporting" },
  { href: "/settings", label: "Settings" },
  { href: "/inbound", label: "Inbound form" },
];

export function AppShell({
  children,
  viewerName,
  demoMode,
}: {
  children: React.ReactNode;
  viewerName?: string;
  demoMode?: boolean;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#ecfdf5_0%,_#f8fafc_45%,_#e2e8f0_100%)]">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="group">
              <div className="font-display text-xl tracking-tight text-slate-900">
                Signal<span className="text-teal-700">Reach</span>
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
                Hiring-signal lead gen
              </div>
            </Link>
            <nav className="hidden items-center gap-1 md:flex">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            {demoMode ? <Badge variant="sample">Sample data / demo mode</Badge> : null}
            {viewerName ? (
              <span className="hidden text-sm text-slate-600 sm:inline">{viewerName}</span>
            ) : null}
            <LogoutButton />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
