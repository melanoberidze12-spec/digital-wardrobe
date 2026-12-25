type PhotoButtonsProps = {
  /** Highlights the main button while there is no photo yet. */
  hasPhoto: boolean;
  disabled: boolean;
  onChoose: (photo: File) => void;
};

/**
 * Buttons for taking a photo or choosing an existing one.
 *
 * iPhones open a menu for a plain photo input and lift a copy of the tapped area behind it, which
 * showed up as a large grey circle when the whole photo area was tappable. With "capture" the
 * camera opens without that menu, and the other button is small enough for its copy not to stand out.
 */
export default function PhotoButtons({ hasPhoto, disabled, onChoose }: PhotoButtonsProps) {
  const outlined = "ring-1 ring-stone-300 ring-inset hover:bg-white";
  const filled = "bg-stone-900 text-white hover:bg-stone-700";
  return (
    <div className="flex w-full gap-2">
      {/* Only phones and tablets open a camera; elsewhere both buttons would do the same. */}
      <PhotoButton label="Take photo" capture="environment" disabled={disabled} onChoose={onChoose}
        className={`hidden pointer-coarse:flex ${hasPhoto ? outlined : filled}`} />
      <PhotoButton label="Choose photo" disabled={disabled} onChoose={onChoose}
        className={`flex ${outlined}`} />
    </div>
  );
}

type PhotoButtonProps = {
  label: string;
  capture?: "environment";
  disabled: boolean;
  onChoose: (photo: File) => void;
  className: string;
};

function PhotoButton({ label, capture, disabled, onChoose, className }: PhotoButtonProps) {
  return (
    <label className={`relative flex-1 items-center justify-center rounded-xl px-3 py-2.5 font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-stone-900 ${className} ${disabled ? "opacity-50" : ""}`}>
      {label}
      {/* Transparent instead of hidden, so the input has the position and size of its button. */}
      <input
        type="file"
        accept="image/*"
        capture={capture}
        disabled={disabled}
        onChange={(e) => {
          const photo = e.currentTarget.files?.[0];
          e.currentTarget.value = ""; // otherwise choosing the same photo again wouldn't be noticed
          if (photo) onChoose(photo);
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [-webkit-tap-highlight-color:transparent] disabled:cursor-default"
      />
    </label>
  );
}
