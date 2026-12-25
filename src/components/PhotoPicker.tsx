"use client";

import { useRef, type ReactNode } from "react";

type PhotoPickerProps = {
  /** Read out by screen readers, since the area itself may show only a picture. */
  label: string;
  disabled: boolean;
  onChoose: (photo: File) => void;
  className?: string;
  children: ReactNode;
};

/**
 * Makes its content a tappable area that opens the device's own photo menu.
 *
 * iPhones lift a copy of the tapped element up behind that menu, which shows as a large grey circle.
 * The copy is made from the element's own box and is skipped when that box is empty. The button is
 * therefore zero-sized and only its ::after covers the area; the input has no box at all.
 */
export default function PhotoPicker({ label, disabled, onChoose, className = "", children }: PhotoPickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const open = () => { if (!disabled) input.current?.click(); };

  return (
    <div className={`relative has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-stone-900 ${className}`}>
      {children}
      {/* Not a <button>: browsers may clip what a button draws outside its own box. */}
      <span
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-disabled={disabled}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault(); // Space would scroll the page
          open();
        }}
        className={`block h-0 w-0 outline-none [-webkit-tap-highlight-color:transparent] after:absolute after:inset-0 ${disabled ? "" : "cursor-pointer"}`}
      />
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        disabled={disabled}
        onChange={(e) => {
          const photo = e.currentTarget.files?.[0];
          e.currentTarget.value = ""; // otherwise choosing the same photo again wouldn't be noticed
          if (photo) onChoose(photo);
        }}
      />
    </div>
  );
}
