import Link from "next/link";
import AddItemForm from "./AddItemForm";

export default function NewItemPage() {
  return (
    <section>
      <Link href="/wardrobe" className="text-sm text-stone-500 hover:text-stone-800">← Back to wardrobe</Link>
      <h1 className="mt-2 text-2xl font-bold">Add an item</h1>
      <AddItemForm />
    </section>
  );
}