import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";
import { APP_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";



const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Plan trip outfits from the clothes you already own.",
  appleWebApp: { title: "Wardrobe", statusBarStyle: "default" }, // iPhone home-screen settings
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Ask Supabase who is logged in, so the nav can show "Log in" or "Log out".
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email as string | undefined;

  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900">
        <header className="border-b border-stone-200 bg-white">
          {/* On phones the page links wrap onto a second line below the name and the login button. */}
          <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="font-semibold">{APP_NAME}</Link>
            <div className="order-last flex w-full justify-between gap-2 overflow-x-auto whitespace-nowrap text-sm [scrollbar-width:none] sm:order-none sm:w-auto sm:justify-start sm:gap-5 sm:text-base">
              <Link href="/wardrobe" className="text-stone-600 hover:text-stone-900">Wardrobe</Link>
              <Link href="/outfits" className="text-stone-600 hover:text-stone-900">Outfits</Link>
              <Link href="/outfits/new" className="text-stone-600 hover:text-stone-900">New outfit</Link>
              <Link href="/trips" className="text-stone-600 hover:text-stone-900">Trips</Link>
              <Link href="/shop" className="text-stone-600 hover:text-stone-900">Shop</Link>
              <Link href="/friends" className="text-stone-600 hover:text-stone-900">Friends</Link>
            </div>
            <div className="ml-auto flex items-center gap-3 text-sm">
              {email ? (
                <>
                  <span className="hidden text-stone-500 sm:inline">{email}</span>
                  <form action="/auth/signout" method="post">
                    <button className="rounded-lg px-3 py-1.5 ring-1 ring-stone-300 hover:bg-stone-50">Log out</button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="rounded-lg bg-stone-900 px-3 py-1.5 text-white">Log in</Link>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}