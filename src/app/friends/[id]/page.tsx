import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShares } from "@/lib/friends";
import { getFriendItems, getItems } from "@/lib/items";
import FriendBuilder from "./FriendBuilder";

export const metadata: Metadata = { title: "Friend's wardrobe" };

export default async function FriendPage({ params }: PageProps<"/friends/[id]">) {
  const { id } = await params;
  const friend = (await getShares())?.friends.find(({ userId }) => userId === id);
  if (!friend) notFound();
  const [friendItems, ownItems] = await Promise.all([getFriendItems(friend.userId), getItems()]);

  return (
    <section>
      <Link href="/friends" className="text-sm text-stone-500 hover:text-stone-800">← Friends</Link>
      <h1 className="mt-2 text-2xl font-bold [overflow-wrap:anywhere]">{friend.name}&apos;s wardrobe</h1>
      {friendItems.length === 0 ? (
        <p className="mt-6 text-stone-500">{friend.name} hasn&apos;t shared any clothes yet.</p>
      ) : (
        <FriendBuilder friendId={friend.userId} friendName={friend.name} friendItems={friendItems} ownItems={ownItems} />
      )}
    </section>
  );
}
