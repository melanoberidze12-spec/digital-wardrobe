"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

type ConfirmDialogProps = {
  question: string;
  detail?: string;
  cancelLabel?: string;
  onCancel: () => void;
  /** The confirming button or link, shown next to the cancel button. */
  children?: ReactNode;
};

/** Small pop-up in the middle of the screen. Mount it to open, unmount it to close. */
export default function ConfirmDialog({ question, detail, cancelLabel = "Cancel", onCancel, children }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const questionId = useId();
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={questionId}
      onCancel={onCancel}
      onClick={(e) => e.target === e.currentTarget && onCancel()}
      className="m-auto w-[calc(100%-3rem)] max-w-xs rounded-3xl bg-white text-center text-stone-900 backdrop:bg-stone-900/40"
    >
      <div className="p-5">
        <p id={questionId} className="font-semibold [overflow-wrap:anywhere]">{question}</p>
        {detail && <p className="mt-1 text-sm text-stone-500">{detail}</p>}
        <div className="mt-5 flex gap-3">
          {/* First in order, so it gets the focus and an accidental Enter changes nothing. */}
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-stone-50">
            {cancelLabel}
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}
