"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon, iconButton } from "./icons";

type SheetProps = {
  title: string;
  /** Icon buttons shown next to the title. */
  actions?: ReactNode;
  onClose: () => void;
  /** For content with its own pinch gesture: keeps the page from zooming, which would be hard to undo there. */
  lockPageZoom?: boolean;
  children: ReactNode;
};

/**
 * Panel that slides up from the bottom. Mount it to open, unmount it to close.
 * The native dialog supplies the focus trap, the Escape key and the inert background.
 */
export default function Sheet({ title, actions, onClose, lockPageZoom = false, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Focus starts on the title; by default it would draw an outline around the first icon.
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    heading.current?.focus();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        // A dialog opened on top of this one must not close both.
        if (e.target === e.currentTarget) onClose();
      }}
      // Clicks on the backdrop are dispatched to the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-stone-50 text-left text-stone-900 transition-transform duration-300 backdrop:bg-stone-900/30 motion-reduce:transition-none starting:translate-y-full ${lockPageZoom ? "touch-pan-y" : ""}`}
    >
      <div className="sticky top-0 z-20 flex items-center gap-1 bg-stone-50/95 py-2 pr-2 pl-5">
        <h2 ref={heading} tabIndex={-1} className="min-w-0 flex-1 truncate font-semibold outline-none">{title}</h2>
        {actions}
        <button type="button" onClick={onClose} aria-label="Close" className={iconButton}><CloseIcon /></button>
      </div>
      <div className="px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}
