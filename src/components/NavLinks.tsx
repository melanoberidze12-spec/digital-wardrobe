"use client";

import { startTransition, useOptimistic } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const TABS = [
  { href: "/wardrobe", label: "Wardrobe" },
  { href: "/outfits", label: "Outfits" },
  { href: "/outfits/new", label: "New outfit" },
  { href: "/trips", label: "Trips" },
  { href: "/shop", label: "Shop" },
  { href: "/friends", label: "Friends" },
];

/** The tab a page belongs to. The longest match wins, because "/outfits/new" also lies under "/outfits". */
function tabFor(pathname: string): string | null {
  const matches = TABS.filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
  return matches.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

/** The main tabs, with the current one underlined. */
export default function NavLinks() {
  const router = useRouter();
  // Pages take a moment to load, so the tapped tab is marked at once instead of when its page
  // arrives. If the navigation ends somewhere else, the mark falls back to the real page.
  const [current, setCurrent] = useOptimistic(tabFor(usePathname()));

  return (
    <div className="-mx-4 flex justify-between overflow-x-auto px-2 text-sm whitespace-nowrap [scrollbar-width:none] sm:mx-0 sm:justify-start sm:gap-3 sm:px-0 sm:text-base">
      {TABS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          onNavigate={(e) => {
            e.preventDefault();
            startTransition(() => {
              setCurrent(href);
              router.push(href);
            });
          }}
          className={`rounded-t-lg border-b-2 px-1 py-2.5 min-[375px]:px-1.5 sm:px-2 transition-colors [-webkit-tap-highlight-color:transparent] active:bg-stone-200 ${
            current === href
              ? "border-stone-900 text-stone-900"
              : "border-transparent text-stone-500 hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
