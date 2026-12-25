import type { Metadata } from "next";
import Link from "next/link";
import { getPicturesLeft } from "@/lib/pictureLimit";
import ItemForm from "../ItemForm";

export const metadata: Metadata = { title: "Add an item" };

export default async function NewItemPage({ searchParams }: PageProps<"/wardrobe/new">) {
  const [{ n }, picturesLeft] = await Promise.all([searchParams, getPicturesLeft()]);
  return (
    <section>
      <Link href="/wardrobe" className="text-sm text-stone-500 hover:text-stone-800">← Back to wardrobe</Link>
      <h1 className="mt-2 text-2xl font-bold">Add an item</h1>
      {n && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-emerald-800">Saved ✓ Add the next one.</p>}
      <ItemForm key={String(n ?? "first")} picturesLeft={picturesLeft} />
    </section>
  );
}