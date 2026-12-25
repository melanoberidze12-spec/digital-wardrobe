import type { ReactNode } from "react";

/** Round icon buttons, one colour per kind of action. The button itself needs an aria-label. */
const ROUND = "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors";
export const iconButton = {
  share: `${ROUND} bg-sky-100 text-sky-700 hover:bg-sky-200`,
  edit: `${ROUND} bg-amber-100 text-amber-800 hover:bg-amber-200`,
  keep: `${ROUND} bg-emerald-100 text-emerald-700 hover:bg-emerald-200`,
  delete: `${ROUND} bg-red-100 text-red-700 hover:bg-red-200`,
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      {children}
    </svg>
  );
}

export const ShareIcon = () => <Icon><path d="M12 15V3.5M8 7l4-4 4 4M7 11H5.5v9.5h13V11H17" /></Icon>;
export const DeleteIcon = () => <Icon><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10 11v5.5M14 11v5.5" /></Icon>;
export const EditIcon = () => <Icon><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20zM14 6.5l3.5 3.5" /></Icon>;
export const KeepIcon = () => <Icon><path d="M5 12.5l4.5 4.5L19 7" /></Icon>;
