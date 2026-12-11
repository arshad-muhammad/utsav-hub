"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X, Trash2 } from "lucide-react";
import { useListings } from "@/context/ListingsContext";

interface ShortlistDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function ShortlistDrawer({ open, onClose }: ShortlistDrawerProps) {
  const { listings, shortlistedIds, toggleShortlist } = useListings();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const savedItems = listings.filter((item) =>
    shortlistedIds.includes(item.id)
  );

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortlist-drawer-title"
      >
        <div className="drawer-head">
          <div>
            <h2 id="shortlist-drawer-title">Saved rooms</h2>
            <p className="caption">
              Click any room to open its full specifications and pass options.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            aria-label="Close saved rooms"
            onClick={onClose}
          >
            <X size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {savedItems.length > 0 ? (
          <div className="drawer-list">
            {savedItems.map((item) => (
              <div key={item.id} className="drawer-item">
                <img
                  src={item.image.src}
                  width={item.image.width}
                  height={item.image.height}
                  alt={item.image.alt}
                />
                <div>
                  <Link
                    href={`/venues/${item.id}`}
                    className="schedule-row__link"
                    onClick={onClose}
                  >
                    {item.title}
                  </Link>
                  <p className="caption">
                    {item.venueName}, {item.city}
                  </p>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${item.title} from saved`}
                  onClick={() => void toggleShortlist(item.id)}
                >
                  <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="lead">
            No rooms saved yet. Bookmark any venue card to keep it handy here.
          </p>
        )}

        <div>
          <Link
            href="/admin"
            className="btn btn--clear"
            onClick={onClose}
          >
            Open listing admin
          </Link>
        </div>
      </aside>
    </div>
  );
}
