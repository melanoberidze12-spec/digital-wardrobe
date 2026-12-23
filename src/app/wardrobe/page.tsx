import ItemCard from "@/components/ItemCard";
import { wardrobe } from "@/lib/wardrobe";

// yoursite.com/wardrobe → this file, because of the folder name.
export default function WardrobePage() {
  return (
    <section>
      <h1 className="text-2xl font-bold">My wardrobe</h1>
      <p className="mt-1 text-stone-500">{wardrobe.length} items</p>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {wardrobe.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}