import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Digital Wardrobe",
  description: "Plan trip outfits from the clothes you already own.",
};

// The layout wraps EVERY page. {children} is where the current page appears.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-stone-50 text-stone-900">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-3">
            <Link href="/" className="font-semibold">Digital Wardrobe</Link>
            <Link href="/wardrobe" className="text-stone-600 hover:text-stone-900">Wardrobe</Link>
            <Link href="/trip" className="text-stone-600 hover:text-stone-900">Plan a trip</Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}