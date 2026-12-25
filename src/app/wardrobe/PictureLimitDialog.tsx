import ConfirmDialog from "@/components/ConfirmDialog";
import { OWNER_INSTAGRAM } from "@/lib/brand";
import type { PictureLimit } from "@/lib/pictureLimit";

/** Tells the user why the AI makes no more pictures and, if they can get more, whom to ask. */
export default function PictureLimitDialog({ limit, onClose }: { limit: PictureLimit; onClose: () => void }) {
  if (limit === "app_limit") {
    return (
      <ConfirmDialog
        question="No more AI pictures this month"
        detail="The app has reached its monthly limit. You can still remove the background and tidy up your photo for free."
        cancelLabel="OK"
        onCancel={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      question="You've used all your AI pictures"
      detail={`Want more? Contact the owner of the app${OWNER_INSTAGRAM ? ` on Instagram: @${OWNER_INSTAGRAM}` : ""}. Everything else stays free.`}
      cancelLabel={OWNER_INSTAGRAM ? "Not now" : "OK"}
      onCancel={onClose}
    >
      {OWNER_INSTAGRAM && (
        <a href={`https://www.instagram.com/${OWNER_INSTAGRAM}/`} target="_blank" rel="noreferrer"
          className="flex-1 rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700">
          Instagram
        </a>
      )}
    </ConfirmDialog>
  );
}
