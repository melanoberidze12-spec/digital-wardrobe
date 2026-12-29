"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import PhotoPicker from "@/components/PhotoPicker";
import PictureLimitDialog from "./PictureLimitDialog";
import TidyPhoto from "./TidyPhoto";
import { addItem, describePhoto, neatenPhoto, updateItem, type FormState } from "./actions";
import { CURRENCY } from "@/lib/brand";
import type { PictureLimit } from "@/lib/pictureLimit";
import { CATEGORIES, FORMALITIES, NO_WARMTH, categoryLabel, type Category, type Item } from "@/lib/types";
import { base64ToFile, rotateImage, shrinkImage } from "@/lib/client/shrinkImage";
import { removeBackground, trimTransparentEdges } from "@/lib/client/removeBackground";

// The form fields, kept in React state so the AI can fill them in and you can still edit them.
const EMPTY = { name: "", category: "top", color: "", formality: "casual", warmth: "2", weightKg: "0.3", brand: "", price: "" };
type Fields = typeof EMPTY;
type Busy = "idle" | "reading" | "neatening" | "rotating";

function fieldsOf(item: Item): Fields {
  return {
    name: item.name,
    category: item.category,
    color: item.color,
    formality: item.formality,
    warmth: String(item.warmth),
    weightKg: String(item.weightKg),
    brand: item.brand ?? "",
    price: item.price === null ? "" : String(item.price),
  };
}

// The versions of one photo the user can choose between. Only the chosen one is saved.
const VERSIONS = [
  { key: "original", label: "Original" },
  { key: "cutout", label: "No background" },
  { key: "neat", label: "AI neat" },
] as const;
type Version = (typeof VERSIONS)[number]["key"];
type Photos = Partial<Record<Version, File>>;

type ItemFormProps = {
  item?: Item;
  /** AI pictures the user can still make: null means unlimited, undefined that it is unknown. */
  picturesLeft?: number | null;
};

/** Form for a piece of clothing. With an `item` it edits that item, without one it adds a new one. */
export default function ItemForm({ item, picturesLeft }: ItemFormProps) {
  const [photos, setPhotos] = useState<Photos>({});
  const [chosen, setChosen] = useState<Version>("original");
  const [cutoutStatus, setCutoutStatus] = useState<"idle" | "working" | "failed">("idle");
  const [fields, setFields] = useState<Fields>(item ? fieldsOf(item) : EMPTY);
  const [busy, setBusy] = useState<Busy>("idle");
  const [tidying, setTidying] = useState(false);
  const [left, setLeft] = useState(picturesLeft);
  // What the AI photo should do differently, in the user's own words.
  const [change, setChange] = useState("");
  const [limit, setLimit] = useState<PictureLimit | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // The photo as it is stored now. Comparing against it tells whether a new one must be uploaded.
  const [storedPhoto, setStoredPhoto] = useState<File | null>(null);

  // Editing a photo needs its data, not just its link, so the stored one is downloaded first.
  const storedUrl = item?.imageUrl;
  useEffect(() => {
    if (!storedUrl) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(storedUrl, { signal: controller.signal });
        if (!response.ok) throw new Error(`Photo request failed (${response.status})`);
        const blob = await response.blob();
        const file = new File([blob], "photo", { type: blob.type });
        setStoredPhoto(file);
        // A new photo may have been chosen while this one was loading.
        setPhotos((p) => (p.original ? p : { original: file }));
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error("Stored photo could not be loaded:", err);
        setMessage({ kind: "error", text: "The photo can't be edited right now, but you can change the details or choose a new photo." });
      }
    })();
    return () => controller.abort();
  }, [storedUrl]);

  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, formData) => {
    const photo = photos[chosen];
    if (item) {
      formData.set("id", item.id);
      if (photo && photo !== storedPhoto) formData.set("photo", photo);
      return updateItem(prev, formData);
    }
    if (!photo) return { error: "Please add a photo." };
    formData.set("photo", photo);
    return addItem(prev, formData);
  }, null);

  // Preview links hold the photo in memory until revoked, so they are freed when the photos change.
  const previews = useMemo(
    () =>
      VERSIONS.flatMap(({ key, label }) => {
        const file = photos[key];
        return file ? [{ key, label, url: URL.createObjectURL(file) }] : [];
      }),
    [photos],
  );
  useEffect(() => () => previews.forEach(({ url }) => URL.revokeObjectURL(url)), [previews]);
  const chosenUrl = previews.find(({ key }) => key === chosen)?.url ?? storedUrl;

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  async function cutOut(photo: File) {
    setCutoutStatus("working");
    try {
      const cutout = await removeBackground(photo);
      setPhotos((p) => ({ ...p, cutout }));
      setChosen("cutout");
      setCutoutStatus("idle");
    } catch (err) {
      console.error("Background removal failed:", err);
      setCutoutStatus("failed");
    }
  }

  async function onPhotoChosen(file: File) {
    setMessage(null);
    setBusy("reading");

    const small = await shrinkImage(file);
    setPhotos({ original: small });
    setChange("");
    setChosen("original");
    void cutOut(small); // runs on this device, alongside the request below
    if (item) {
      // The details were already checked by the user, so a new photo must not overwrite them.
      setBusy("idle");
      return;
    }

    const body = new FormData();
    body.append("photo", small);
    const result = await describePhoto(body);
    setBusy("idle");

    if ("error" in result) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setFields((f) => ({
      ...f,
      name: result.name,
      category: result.category,
      color: result.color,
      formality: result.formality,
      warmth: String(result.warmth),
      weightKg: String(result.weightKg),
    }));
    setMessage({ kind: "ok", text: "✨ Filled in by AI. Check it and change anything that's wrong." });
  }

  async function onRotate() {
    setBusy("rotating");
    try {
      // Every version turns, so switching between them doesn't bring the old direction back.
      const turned = await Promise.all(
        Object.entries(photos).map(async ([version, file]) => [version, await rotateImage(file)] as const),
      );
      setPhotos(Object.fromEntries(turned));
    } catch (err) {
      console.error("Rotating failed:", err);
      setMessage({ kind: "error", text: "Couldn't rotate this photo." });
    } finally {
      setBusy("idle");
    }
  }

  async function onMakeNeat() {
    if (!photos.original) return;
    if (left === 0) {
      setLimit("used_up");
      return;
    }
    setBusy("neatening");
    const body = new FormData();
    body.append("photo", photos.original);
    body.append("category", fields.category);
    const wanted = change.trim();
    if (wanted) {
      body.append("change", wanted);
      if (photos.neat) body.append("previous", photos.neat);
    }
    try {
      const result = await neatenPhoto(body);
      if ("limit" in result) {
        setLimit(result.limit);
        if (result.limit === "used_up") setLeft(0);
        return;
      }
      if ("error" in result) {
        setMessage({ kind: "error", text: result.error });
        return;
      }
      setLeft((n) => (n ? n - 1 : n));
      const neat = await trimTransparentEdges(base64ToFile(result.data, result.mimeType));
      setPhotos((p) => ({ ...p, neat }));
      setChosen("neat");
      setChange(""); // it's done, and must not be applied to the next picture again
      setMessage({ kind: "ok", text: "✨ Neat version ready. Tap the photo you want, then Save." });
    } catch (err) {
      console.error("Neat photo could not be used:", err);
      setMessage({ kind: "error", text: "Couldn't make a neat version right now. You can still save another version." });
    } finally {
      setBusy("idle");
    }
  }

  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";
  // Photos with their background are always JPEGs; a cutout needs a format with transparency.
  const chosenPhoto = photos[chosen];
  const isCutout = chosenPhoto !== undefined && chosenPhoto.type !== "image/jpeg";
  const working = busy !== "idle" || cutoutStatus === "working" || pending;

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-[260px_1fr]">
      <div className="flex flex-col gap-3">
        <PhotoPicker label={chosenUrl ? "Replace the photo" : "Take or choose a photo"} disabled={working} onChoose={onPhotoChosen}
          className="aspect-[3/4] rounded-2xl border-2 border-dashed border-stone-300 bg-white text-stone-500">
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl">
            {chosenUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={chosenUrl} alt="Preview" className="h-full w-full object-contain" />
            ) : (
              <span className="p-4 text-center">Tap to take or choose a photo</span>
            )}
          </div>
        </PhotoPicker>

        {photos.original && (
          <div className="flex gap-2">
            <button type="button" onClick={onRotate} disabled={working}
              className="flex-1 rounded-xl px-3 py-2 text-sm font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
              ↻ Rotate
            </button>
            {!photos.cutout && cutoutStatus === "idle" && (
              <button type="button" onClick={() => photos.original && cutOut(photos.original)} disabled={working}
                className="flex-1 rounded-xl px-3 py-2 text-sm font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
                Remove background
              </button>
            )}
          </div>
        )}
        {isCutout && (
          <button type="button" onClick={() => setTidying(true)} disabled={working}
            className="rounded-xl px-3 py-2 text-sm font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
            Tidy up leftovers
          </button>
        )}
        {tidying && chosenPhoto && (
          <TidyPhoto
            photo={chosenPhoto}
            onClose={() => setTidying(false)}
            onDone={(tidied) => {
              setPhotos((p) => ({ ...p, [chosen]: tidied }));
              setTidying(false);
            }}
          />
        )}
        {item && <p className="text-center text-xs text-stone-500">Tap the photo to replace it.</p>}

        {cutoutStatus === "working" && (
          <p className="text-center text-sm text-stone-500">Removing the background… The first time takes a little longer.</p>
        )}
        {cutoutStatus === "failed" && photos.original && (
          <p className="text-center text-sm text-stone-600">
            Couldn&apos;t remove the background.{" "}
            <button type="button" onClick={() => photos.original && cutOut(photos.original)} disabled={working} className="underline">
              Try again
            </button>
          </p>
        )}

        {previews.length > 1 && (
          <div role="group" aria-label="Photo to save" className="grid grid-cols-3 gap-2 text-xs">
            {previews.map(({ key, label, url }) => (
              <button key={key} type="button" aria-pressed={chosen === key} onClick={() => setChosen(key)}
                className={`overflow-hidden rounded-xl bg-white ring-2 ${chosen === key ? "ring-stone-900" : "ring-stone-200"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="aspect-square w-full object-contain" />
                <span className="block py-1">{label}</span>
              </button>
            ))}
          </div>
        )}

        {photos.original && (
          <p className="text-xs text-stone-500">
            The AI photo is drawn as a “{categoryLabel(fields.category as Category)}”. Wrong? Change the category first.
          </p>
        )}
        {photos.original && (
          <label className="text-sm">
            {photos.neat ? "What should the AI change?" : "Anything the AI should know?"} <span className="text-stone-500">(optional)</span>
            {/* 16 px text, because iPhones zoom into fields with smaller text. */}
            <textarea rows={2} maxLength={200} value={change} onChange={(e) => setChange(e.target.value)} disabled={working}
              placeholder="The necklace is gold, not silver" className={`${input} resize-none text-base disabled:opacity-50`} />
            {photos.neat && (
              <span className="text-xs text-stone-500">Only this will change. Leave it empty for a completely new try.</span>
            )}
          </label>
        )}
        {photos.original && (
          <button type="button" onClick={onMakeNeat} disabled={working}
            className="rounded-xl px-4 py-2 text-sm font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
            {busy === "neatening" ? "✨ Making it neat… (10–20 s)" : photos.neat ? (change.trim() ? "✨ Change the AI photo" : "✨ Redo the AI photo") : "✨ Make it neat with AI (optional)"}
          </button>
        )}
        {photos.original && typeof left === "number" && (
          <p className="text-center text-xs text-stone-500">
            {left === 0 ? "No AI pictures left" : `${left} AI ${left === 1 ? "picture" : "pictures"} left. Redoing one counts too.`}
          </p>
        )}
        {limit && <PictureLimitDialog limit={limit} onClose={() => setLimit(null)} />}
      </div>

      <div className="flex flex-col gap-4">
        {busy === "reading" && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">✨ Reading your photo…</p>}
        {message && (
          <p className={`rounded-xl px-3 py-2 ${message.kind === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
            {message.text}
          </p>
        )}

        <fieldset disabled={busy === "reading"} className="flex flex-col gap-4 disabled:opacity-50">
          <label>
            Name
            <input name="name" required value={fields.name} onChange={set("name")} placeholder="Brown satin skirt" className={input} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Category
              <select name="category" required value={fields.category} onChange={set("category")} className={input}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
              </select>
            </label>
            <label>
              Colour
              <input name="color" required value={fields.color} onChange={set("color")} placeholder="chocolate brown" className={input} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label>
              Style
              <select name="formality" required value={fields.formality} onChange={set("formality")} className={input}>
                {FORMALITIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            {NO_WARMTH.includes(fields.category) ? (
              // Bags and accessories: no warmth question. We still send a value, because the database needs one.
              <input type="hidden" name="warmth" value="1" />
            ) : (
              <label>
                Warmth
                <select name="warmth" required value={fields.warmth} onChange={set("warmth")} className={input}>
                  <option value="1">light</option>
                  <option value="2">medium</option>
                  <option value="3">warm</option>
                </select>
              </label>
            )}
            <label>
              Weight (kg)
              <input name="weightKg" type="number" step="0.05" min="0.05" max="5" value={fields.weightKg} onChange={set("weightKg")} className={input} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Brand <span className="text-stone-500">(optional)</span>
              <input name="brand" maxLength={60} value={fields.brand} onChange={set("brand")} className={input} />
            </label>
            <label>
              Price in {CURRENCY} <span className="text-stone-500">(optional)</span>
              <input name="price" type="number" inputMode="decimal" step="0.01" min="0" max="999999" value={fields.price} onChange={set("price")} className={input} />
            </label>
          </div>
        </fieldset>

        {photos.original && <p className="text-sm text-stone-500">Nothing is saved until you tap Save.</p>}
        {state?.error && <p className="text-red-700">{state.error}</p>}

        {item ? (
          <button disabled={working}
            className="rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
            {pending ? "Saving…" : "Save changes"}
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button name="next" value="another" disabled={working || !photos.original}
              className="rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
              {pending ? "Saving…" : "Save & add next"}
            </button>
            <button name="next" value="done" disabled={working || !photos.original}
              className="rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
              Save & finish
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
