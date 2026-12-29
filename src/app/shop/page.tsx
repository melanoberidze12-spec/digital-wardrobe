import type { Metadata } from "next";
import Image from "next/image";
import DeleteButton from "@/components/DeleteButton";
import Link from "next/link";
import { smallPhoto } from "@/lib/photos";
import { getFinds } from "@/lib/finds";
import { getItems } from "@/lib/items";
import { buyFind, deleteFind } from "./actions";
import FindResult from "./FindResult";
import ShopCheck from "./ShopCheck";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage() {
  const [finds, items] = await Promise.all([getFinds(), getItems()]);

  return (
    <section>
      <h1 className="text-2xl font-bold">Should I buy it?</h1>
      {items.length === 0 ? (
        <p className="mt-6 text-stone-500">
          Your wardrobe is empty, so there is nothing to compare with yet.{" "}
          <Link href="/wardrobe/new" className="underline underline-offset-4">Add your first piece</Link>
        </p>
      ) : (
        <>
          <p className="mt-1 text-stone-500">
            Photograph one piece in the shop and try it with your clothes. It isn&apos;t added to your wardrobe.
          </p>
          <ShopCheck wardrobe={items} />
        </>
      )}

      {finds === null && <p className="mt-12 text-sm text-stone-500">Your saved pieces can&apos;t be loaded right now.</p>}
      {finds && finds.length > 0 && (
        <div className="mt-16">
          <h2 className="text-lg font-semibold">Still deciding</h2>
          <ul className="mt-4 divide-y divide-stone-200">
            {finds.map(({ item, reason, outfits }) => (
              <li key={item.id} className="py-4">
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
                    <span className="relative h-24 w-20 shrink-0">
                      {item.imageUrl && <Image src={smallPhoto(item.imageUrl)} alt="" fill unoptimized className="object-contain" />}
                    </span>
                    <span>
                      <span className="block font-medium">{item.name}</span>
                      <span className="text-sm text-stone-500 underline underline-offset-4">Look again or try it on</span>
                    </span>
                  </summary>
                  <div className="mt-4">
                    <FindResult find={item} outfits={outfits} reason={reason} wardrobe={items} />
                  </div>
                  <div className="mt-8 flex items-center justify-center gap-2 text-sm">
                    <form action={buyFind}>
                      <input type="hidden" name="id" value={item.id} />
                      <button className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">I bought it</button>
                    </form>
                    <DeleteButton action={deleteFind} id={item.id} label={`Remove ${item.name}`} question={`Remove “${item.name}” from this list?`} confirmLabel="Remove" />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
