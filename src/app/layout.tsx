import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";



const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Digital Wardrobe",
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
          <nav className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-3">
            <Link href="/" className="font-semibold">Digital Wardrobe</Link>
            <Link href="/wardrobe" className="text-stone-600 hover:text-stone-900">Wardrobe</Link>
            <Link href="/trip" className="text-stone-600 hover:text-stone-900">Plan a trip</Link>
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