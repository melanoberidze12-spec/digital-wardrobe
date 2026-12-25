import type { Metadata } from "next";
import Link from "next/link";
import DeleteButton from "@/components/DeleteButton";
import { getShares } from "@/lib/friends";
import { endShare } from "./actions";
import ShareForm from "./ShareForm";

export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage() {
  const shares = await getShares();

  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">Friends</h1>
      {!shares ? (
        <p className="mt-6 text-stone-500">Your friends can&apos;t be loaded right now.</p>
      ) : (
        <>
          <h2 className="mt-8 text-lg font-semibold">Wardrobes shared with me</h2>
          {shares.friends.length === 0 ? (
            <p className="mt-1 text-stone-500">Nobody shares with you yet. Ask a friend to add the email you log in with.</p>
          ) : (
            <ul className="mt-2 divide-y divide-stone-200">
              {shares.friends.map(({ shareId, userId, name, email }) => (
                <li key={shareId} className="flex items-center gap-3 py-3">
                  <Link href={`/friends/${userId}`} className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    {name !== email && <span className="block truncate text-sm text-stone-500">{email}</span>}
                    <span className="text-sm underline underline-offset-4">Build an outfit</span>
                  </Link>
                  <DeleteButton action={endShare} id={shareId} label={`Remove ${name}`} question={`Remove ${name}'s wardrobe?`} detail="To see it again, they have to share it with you again." confirmLabel="Remove" />
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-12 text-lg font-semibold">Share my wardrobe</h2>
          <p className="mt-1 text-stone-500">
            Only the people you add can see your clothes. They can build outfits with them, but not change or delete them.
          </p>
          <ShareForm />
          {shares.viewers.length > 0 && (
            <ul className="mt-4 divide-y divide-stone-200">
              {shares.viewers.map(({ id, email }) => (
                <li key={id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 truncate">{email}</span>
                  <DeleteButton action={endShare} id={id} label={`Stop sharing with ${email}`} question={`Stop sharing with ${email}?`} detail="Your clothes also disappear from outfits they saved." confirmLabel="Stop" />
                </li>
              ))}
            </ul>
          )}
          <Link href="/friends/pieces" className="mt-4 inline-block rounded-xl px-4 py-2 font-medium ring-1 ring-stone-300 hover:bg-white">
            Choose what friends see
          </Link>
        </>
      )}
    </section>
  );
}
