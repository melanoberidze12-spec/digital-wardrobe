import type { ReactNode } from "react";

/** Plain icon buttons: only the line drawing, with an invisible area large enough for a finger. */
const BASE = "inline-flex h-11 w-11 shrink-0 items-center justify-center text-stone-600 transition-colors";
export const iconButton = `${BASE} hover:text-stone-900 active:text-stone-900`;
export const deleteIconButton = `${BASE} hover:text-red-700 active:text-red-700`;

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      {children}
    </svg>
  );
}

export const ShareIcon = () => <Icon><path d="M12 15V3.5M8 7l4-4 4 4M7 11H5.5v9.5h13V11H17" /></Icon>;
export const DeleteIcon = () => <Icon><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10 11v5.5M14 11v5.5" /></Icon>;
export const EditIcon = () => <Icon><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20zM14 6.5l3.5 3.5" /></Icon>;
export const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const CloseIcon = () => <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>;
