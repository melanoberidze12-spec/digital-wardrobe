"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import { smallPhoto } from "@/lib/photos";
import type { Item } from "@/lib/types";

// A swipe counts as finished once no scroll event has arrived for this long.
// Used instead of the "scrollend" event, which older iOS versions don't support.
const SETTLE_MS = 120;

type SwipeStripProps = {
  /** Shown on the blank card and read out by screen readers, e.g. "Top". */
  label: string;
  items: Item[];
  selectedId: string | null;
  /** Called with the centred item once a swipe settles, or null for the blank card. */
  onSelect: (id: string | null) => void;
  /** Whether the row starts with a blank card. Optional rows have none: they disappear when removed. */
  allowBlank: boolean;
  /** Whether the piece has a × button. */
  removable?: boolean;
  /** Opens a picker for this row; reached by tapping the blank card. */
  onBrowse: () => void;
  /** Tailwind classes for the row's height and overlap. */
  rowClass: string;
  /** Tailwind class that aligns the photos within the row, e.g. "object-bottom". */
  alignClass: string;
};

/**
 * A row of photos where the centred one is the selected piece.
 * Swiping is native scroll-snap, which keeps the platform's own momentum and lets
 * vertical page scrolling work when a gesture starts on the row.
 */
export default function SwipeStrip({
  label,
  items,
  selectedId,
  onSelect,
  allowBlank,
  removable = true,
  onBrowse,
  rowClass,
  alignClass,
}: SwipeStripProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const positioned = useRef(false);
  // Whether the user moved the row. Layout changes can scroll it too, and must not change the outfit.
  const swiped = useRef(false);

  // The blank card comes first, so "nothing chosen" is an ordinary position in the row.
  const cards: (Item | null)[] = allowBlank ? [null, ...items] : items;
  const selectedIndex = Math.max(0, cards.findIndex((card) => card?.id === selectedId));
  const selectedName = cards[selectedIndex]?.name ?? "none";

  // Follows selections made outside a swipe (buttons, keyboard, parent state). After a swipe
  // the row is already in place, so this must not scroll again and fight the user's finger.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (centredIndex(el) !== selectedIndex) {
      swiped.current = false;
      el.scrollTo({
        left: selectedIndex * cardWidth(el),
        behavior: positioned.current ? "auto" : "instant",
      });
    }
    positioned.current = true;
  }, [selectedIndex]);

  // Rotating the phone changes the card width but not the scroll distance, which would leave a
  // different card centred and silently change the outfit. Re-centre before that settles.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      clearTimeout(settleTimer.current);
      settleTimer.current = undefined;
      el.scrollTo({ left: selectedIndex * cardWidth(el), behavior: "instant" });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [selectedIndex]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  function selectCentred() {
    clearTimeout(settleTimer.current);
    settleTimer.current = undefined;
    const el = scroller.current;
    if (!el) return;
    const index = Math.min(centredIndex(el), cards.length - 1);
    if (index !== selectedIndex) {
      if (swiped.current) onSelect(cards[index]?.id ?? null);
      else el.scrollTo({ left: selectedIndex * cardWidth(el), behavior: "instant" });
    }
    swiped.current = false;
  }

  function markSwiped() {
    swiped.current = true;
  }

  function handleScroll() {
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(selectCentred, SETTLE_MS);
  }

  // Tapping "Save" right after a swipe would otherwise save the outfit without the new piece.
  // A pointer press comes before its click, so the selection is up to date when the click arrives.
  useEffect(() => {
    function handlePress(e: PointerEvent) {
      const onThisRow = scroller.current?.contains(e.target as Node);
      if (settleTimer.current !== undefined && swiped.current && !onThisRow) selectCentred();
    }
    window.addEventListener("pointerdown", handlePress, true);
    return () => window.removeEventListener("pointerdown", handlePress, true);
  });

  function step(delta: -1 | 1) {
    const next = selectedIndex + delta;
    if (next >= 0 && next < cards.length) onSelect(cards[next]?.id ?? null);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  }

  return (
    <div className={`relative ${rowClass}`}>
      {/* The side padding sets the card width: just under half the row on a phone, a quarter on wide screens. */}
      <div
        ref={scroller}
        role="group"
        aria-label={`${label}: ${selectedName}`}
        tabIndex={0}
        onScroll={handleScroll}
        onWheel={markSwiped}
        onTouchMove={markSwiped}
        // Lifting the finger after a pause starts the final snap, which belongs to the swipe.
        onTouchEnd={markSwiped}
        onKeyDown={handleKeyDown}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[28%] [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)] motion-safe:scroll-smooth sm:px-[37%]"
      >
        {cards.map((card, i) => (
          <div
            key={card?.id ?? "blank"}
            onClick={() => i !== selectedIndex && onSelect(card?.id ?? null)}
            className="h-full w-full shrink-0 snap-center snap-always"
          >
            {/* Scaled on an inner element, so the card width used for scrolling stays constant. */}
            <div
              className={`relative h-full w-full transition duration-300 motion-reduce:transition-none ${
                i === selectedIndex ? "" : "scale-[0.85] cursor-pointer opacity-60"
              }`}
            >
              {card ? (
                card.imageUrl && (
                  <Image
                    src={smallPhoto(card.imageUrl)}
                    alt={card.name}
                    fill
                    unoptimized
                    draggable={false}
                    className={`object-contain ${alignClass}`}
                  />
                )
              ) : (
                <button
                  type="button"
                  onClick={() => i === selectedIndex && onBrowse()}
                  className="h-full w-full text-stone-500 hover:text-stone-800"
                >
                  + {label}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {selectedId && removable && (
        // Sits at the corner of the centred card, whose edges follow from the row's side padding.
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-label={`Remove ${selectedName}`}
          className="absolute top-0 right-[28%] flex h-10 w-10 translate-x-1/2 items-center justify-center text-stone-500 hover:text-stone-900 sm:right-[37%]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-sm">×</span>
        </button>
      )}

      <StepButton direction="previous" label={label} disabled={selectedIndex === 0} onClick={() => step(-1)} />
      <StepButton direction="next" label={label} disabled={selectedIndex === cards.length - 1} onClick={() => step(1)} />
    </div>
  );
}

type StepButtonProps = {
  direction: "previous" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
};

/** Mouse alternative to swiping; hidden on touch devices. */
function StepButton({ direction, label, disabled, onClick }: StepButtonProps) {
  const isNext = direction === "next";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${isNext ? "Next" : "Previous"} ${label.toLowerCase()}`}
      className={`absolute top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-sm hover:bg-white disabled:invisible pointer-fine:flex ${
        isNext ? "right-2" : "left-2"
      }`}
    >
      {isNext ? "›" : "‹"}
    </button>
  );
}

// All cards share one width and have no gap, so scroll distance maps directly to an index.
function cardWidth(scroller: HTMLElement): number {
  return scroller.firstElementChild?.getBoundingClientRect().width || 1;
}

function centredIndex(scroller: HTMLElement): number {
  return Math.max(0, Math.round(scroller.scrollLeft / cardWidth(scroller)));
}
