import { siteConfig } from "@/lib/site-content";

const links = [
  ["Browse rentals", "/?view=browse"],
  ["Gallery", "/?view=gallery"],
  ["3D studio", "/?studio=rang"],
  ["How it works", "/#how"],
  ["FAQ", "/#faq"],
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <a className="flex items-center gap-2 text-indigo" href="/">
          <span aria-hidden="true" className="size-9 shrink-0 bg-contain bg-center bg-no-repeat" style={{backgroundImage: "url('/studio/bloom.svg')"}} />
          <span className="font-display text-2xl font-semibold tracking-[-0.05em] sm:text-3xl">
            {siteConfig.businessName}
          </span>
        </a>
        <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-semibold text-indigo lg:flex">
          {links.map(([label,href]) => <a className="hover:underline" key={href} href={href}>{label}</a>)}
        </nav>
        <a href="/?view=setup" className="rounded-full bg-indigo px-5 py-3 text-sm font-semibold text-paper">
          My setup
        </a>
      </div>
    </header>
  );
}
