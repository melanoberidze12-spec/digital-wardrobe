import type { Metadata } from "next";
import Link from "next/link";
import { getHiddenIds } from "@/lib/friends";
import { getItems } from "@/lib/items";
import PiecePicker from "./PiecePicker";

export const metadata: Metadata = { title: "What friends see" };

export default async function SharedPiecesPage() {
  const [items, hiddenIds] = await Promise.all([getItems(), getHiddenIds()]);
  return (
    <section>
      <Link href="/friends" className="text-sm text-stone-500 hover:text-stone-800">← Friends</Link>
      <h1 className="mt-2 text-2xl font-bold">What friends see</h1>
      <p className="mt-1 text-stone-500">Tap a piece to hide it or show it again. New clothes are visible to friends until you hide them.</p>
      <PiecePicker items={items} hiddenIds={[...hiddenIds]} />
    </section>
  );
}
