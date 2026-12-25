"use client";

import { DeleteIcon, iconButton } from "./icons";

type DeleteButtonProps = {
  action: (formData: FormData) => Promise<void>;
  id: string;
  /** What the button does, read out by screen readers, e.g. "Delete Brown skirt". */
  label: string;
  /** Asked before deleting, because an icon is easy to tap by accident. */
  question: string;
};

export default function DeleteButton({ action, id, label, question }: DeleteButtonProps) {
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button aria-label={label} title={label} className={iconButton.delete}><DeleteIcon /></button>
    </form>
  );
}
