"use client";

import { useEffect, useRef, useState } from "react";
import { drawOutfitPicture, loadPictureAssets, type PictureAssets } from "@/lib/client/outfitPicture";
import type { Item } from "@/lib/types";
import { CloseIcon, ShareIcon, iconButton } from "../icons";

const NAME_KEY = "share-name";
const REDRAW_DELAY_MS = 250;

type ShareOutfitProps = {
  pieces: Item[];
  /** Name suggested for the picture until the user chooses another one. */
  firstName: string;
};

/** Button that turns an outfit into a picture to share or save. */
export default function ShareOutfit({ pieces, firstName }: ShareOutfitProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Share outfit" title="Share" className={iconButton}>
        <ShareIcon />
      </button>
      {open && <ShareDialog pieces={pieces} firstName={firstName} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareDialog({ pieces, firstName, onClose }: ShareOutfitProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? firstName);
  const [assets, setAssets] = useState<PictureAssets | null>(null);
  // Kept together with the name it shows, to tell whether it is still up to date.
  const [picture, setPicture] = useState<{ file: File; url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Focus starts on the title; by default it would draw an outline around the first icon.
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    heading.current?.focus();
    return () => el?.close();
  }, []);

  // The clothes are those from the moment of opening. A refresh of the page behind the dialog
  // only brings new links to the same photos.
  const [shownPieces] = useState(pieces);
  useEffect(() => {
    let cancelled = false;
    loadPictureAssets(shownPieces)
      .then((loaded) => { if (!cancelled) setAssets(loaded); })
      .catch((err) => {
        console.error("Loading the photos failed:", err);
        if (!cancelled) setError("Couldn't load the photos. Reload the page and try again.");
      });
    return () => { cancelled = true; };
  }, [shownPieces]);

  // Drawn before the user taps Share: phones refuse to open the share menu when the tap that
  // asked for it is too long ago.
  const hasPicture = picture !== null;
  useEffect(() => {
    if (!assets) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const file = await drawOutfitPicture(assets, name.trim());
        if (!cancelled) setPicture({ file, url: URL.createObjectURL(file), name });
      } catch (err) {
        console.error("Drawing the picture failed:", err);
        if (!cancelled) setError("Couldn't make the picture. Try again.");
      }
    }, hasPicture ? REDRAW_DELAY_MS : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [assets, name, hasPicture]);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const ready = picture !== null && picture.name === name;
  const canShare = picture !== null && Boolean(navigator.canShare?.({ files: [picture.file] }));

  async function share() {
    if (!picture) return;
    setError(null);
    try {
      await navigator.share({ files: [picture.file] });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // closed the share menu
      console.error("Sharing failed:", err);
      setError("Couldn't open the share menu. You can save the picture instead.");
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Share outfit"
      onCancel={onClose}
      // Clicks on the backdrop are dispatched to the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-white text-left text-stone-900 backdrop:bg-stone-900/40"
    >
      <div className="p-4">
        <div className="flex items-center justify-between">
          <h2 ref={heading} tabIndex={-1} className="font-semibold outline-none">Share outfit</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`${iconButton} -mr-3`}>
            <CloseIcon />
          </button>
        </div>

        <div className="mx-auto mt-2 aspect-[4/5] max-h-[52dvh] overflow-hidden rounded-2xl bg-stone-100">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={picture.url} alt="Preview of the shared picture" className="h-full w-full object-contain" />
          ) : (
            !error && <p role="status" className="flex h-full items-center justify-center text-stone-500">Making the picture…</p>
          )}
        </div>

        <label className="mt-4 block text-sm text-stone-600">
          Your name on the picture
          <input
            value={name}
            maxLength={40}
            onChange={(e) => {
              setName(e.target.value);
              localStorage.setItem(NAME_KEY, e.target.value);
            }}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900"
          />
        </label>

        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

        <div className="mt-4 flex gap-3">
          {canShare && (
            <button type="button" onClick={share} disabled={!ready}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
              Share
            </button>
          )}
          {picture && (
            <a href={picture.url} download="outfit.png" aria-disabled={!ready}
              className={`flex-1 rounded-xl px-4 py-2.5 text-center font-medium ring-1 ring-stone-300 hover:bg-stone-50 ${
                ready ? "" : "pointer-events-none opacity-50"
              } ${
                // The share menu of a phone already offers saving to the photo library.
                canShare && !error ? "hidden pointer-fine:block" : ""
              }`}>
              Save picture
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
