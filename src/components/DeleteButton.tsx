"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { DeleteIcon, deleteIconButton } from "./icons";

type DeleteButtonProps = {
  action: (formData: FormData) => Promise<void>;
  id: string;
  /** What the button does, read out by screen readers, e.g. "Delete Brown skirt". */
  label: string;
  question: string;
  /** Further consequences the user should know about. */
  detail?: string;
  /** Text of the confirming button. */
  confirmLabel?: string;
};

/** Bin icon that deletes only after the user has confirmed it. */
export default function DeleteButton({ action, id, label, question, detail, confirmLabel = "Delete" }: DeleteButtonProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" aria-label={label} title={label} onClick={() => setAsking(true)} className={deleteIconButton}>
        <DeleteIcon />
      </button>
      {asking && (
        <ConfirmDialog question={question} detail={detail} onCancel={() => setAsking(false)}>
          <form
            action={async (formData) => {
              await action(formData);
              setAsking(false);
            }}
            className="flex-1"
          >
            <input type="hidden" name="id" value={id} />
            <ConfirmButton label={confirmLabel} />
          </form>
        </ConfirmDialog>
      )}
    </>
  );
}

type ConfirmDialogProps = { question: string; detail?: string; onCancel: () => void; children: React.ReactNode };

function ConfirmDialog({ question, detail, onCancel, children }: ConfirmDialogProps) {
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
            Cancel
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}

function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="w-full rounded-xl bg-red-700 px-4 py-2.5 font-medium text-white hover:bg-red-800 disabled:opacity-50">
      {pending ? "One moment…" : label}
    </button>
  );
}
