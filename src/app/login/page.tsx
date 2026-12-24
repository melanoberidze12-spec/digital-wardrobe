import type { Metadata } from "next";
import GoogleButton from "./GoogleButton";


export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;

  const goTo = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/wardrobe";

  return (
    <section className="mx-auto max-w-sm py-12 text-center">
      <h1 className="text-2xl font-bold">Log in</h1>
      <p className="mt-2 text-stone-500">Your wardrobe is private. Only you can see your clothes.</p>
      {error && <p className="mt-4 text-red-700">Login didn&apos;t work. Please try again.</p>}
      <div className="mt-8">
        <GoogleButton next={goTo} />
      </div>
    </section>
  );
}