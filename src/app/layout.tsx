import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";
import NavLinks from "@/components/NavLinks";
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
          <div className="mx-auto max-w-4xl px-4 pt-3">
            <div className="flex items-center gap-3 pb-1">
              {/* Logo and serif lettering set the name apart from the tabs below it. */}
              <div className="min-w-0">
                <Link href="/" className="flex w-fit items-center gap-2.5 font-serif text-xl tracking-tight whitespace-nowrap max-[359px]:text-base">
                  <Image src="/logo.png" alt="" width={480} height={205} loading="eager" className="h-7 w-auto max-[359px]:h-6" />
                  {APP_NAME}
                </Link>
                {/* Phones have no room for the address next to the button. */}
                {email && <p className="mt-0.5 truncate text-xs text-stone-500 sm:hidden">{email}</p>}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-3 text-sm">
                {email ? (
                  <>
                    <span className="hidden text-stone-500 sm:inline">{email}</span>
                    <form action="/auth/signout" method="post">
                      <button className="rounded-lg px-3 py-1.5 whitespace-nowrap ring-1 ring-stone-300 hover:bg-stone-50">Log out</button>
                    </form>
                  </>
                ) : (
                  <Link href="/login" className="rounded-lg bg-stone-900 px-3 py-1.5 text-white">Log in</Link>
                )}
              </div>
            </div>
            <nav aria-label="Main"><NavLinks /></nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}