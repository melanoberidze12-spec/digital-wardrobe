import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getItem } from "@/lib/items";
import { UUID_PATTERN } from "@/lib/outfit";
import { getPicturesLeft } from "@/lib/pictureLimit";
import ItemForm from "../ItemForm";

export const metadata: Metadata = { title: "Edit item" };

export default async function EditItemPage({ params }: PageProps<"/wardrobe/[id]">) {
  const { id } = await params;
  const [item, picturesLeft] = await Promise.all([UUID_PATTERN.test(id) ? getItem(id) : null, getPicturesLeft()]);
  if (!item) notFound();

  return (
    <section>
      <Link href="/wardrobe" className="text-sm text-stone-500 hover:text-stone-800">← Back to wardrobe</Link>
      <h1 className="mt-2 text-2xl font-bold">Edit item</h1>
      <ItemForm item={item} picturesLeft={picturesLeft} />
    </section>
  );
}
