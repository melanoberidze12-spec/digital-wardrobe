"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import ConfirmDialog from "./ConfirmDialog";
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

function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="w-full rounded-xl bg-red-700 px-4 py-2.5 font-medium text-white hover:bg-red-800 disabled:opacity-50">
      {pending ? "One moment…" : label}
    </button>
  );
}
