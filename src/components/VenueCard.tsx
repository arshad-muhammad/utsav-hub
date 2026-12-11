"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { CATEGORY_LABELS, type VenueEvent } from "@/data/listings";
import { useListings } from "@/context/ListingsContext";

interface VenueCardProps {
  item: VenueEvent;
  index?: number;
  previewOnly?: boolean;
}

export function VenueCard({
  item,
  index = 0,
  previewOnly = false,
}: VenueCardProps) {
  const { shortlistedIds, toggleShortlist } = useListings();
  const isSaved = shortlistedIds.includes(item.id);
  const href = `/venues/${item.id}`;

  return (
    <article
      className="venue-card"
      data-reveal=""
      style={{ "--i": index } as React.CSSProperties}
    >
      <div className="venue-card__media">
        {previewOnly ? (
          <img
            src={item.image.src}
            width={item.image.width}
            height={item.image.height}
            alt={item.image.alt}
            style={
              item.image.objectPosition
                ? { objectPosition: item.image.objectPosition }
                : undefined
            }
          />
        ) : (
          <Link href={href} aria-label={`Inspect ${item.title}`}>
            <img
              src={item.image.src}
              width={item.image.width}
              height={item.image.height}
              alt={item.image.alt}
              loading={index < 3 ? "eager" : "lazy"}
              style={
                item.image.objectPosition
                  ? { objectPosition: item.image.objectPosition }
                  : undefined
              }
            />
          </Link>
        )}

        {!previewOnly && (
          <button
            type="button"
            className="venue-card__bookmark"
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${item.title} from saved`
                : `Save ${item.title}`
            }
            onClick={() => void toggleShortlist(item.id)}
          >
            {isSaved ? (
              <BookmarkCheck size={16} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Bookmark size={16} strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="venue-card__body">
        <div className="venue-card__top">
          <span className="venue-card__cat">
            {CATEGORY_LABELS[item.category]}
          </span>
          <span
            className={`status-pill ${
              item.passStatus === "open"
                ? "status-pill--open"
                : "status-pill--full"
            }`}
          >
            {item.passStatus === "open"
              ? `${item.passPrice} · ${item.passesRemaining} left`
              : "First tier full"}
          </span>
        </div>

        {previewOnly ? (
          <h3 className="venue-card__title">{item.title}</h3>
        ) : (
          <Link href={href} className="venue-card__link">
            <h3 className="venue-card__title">{item.title}</h3>
          </Link>
        )}

        <p className="venue-card__place">
          {item.venueName}, {item.district} ({item.city})
        </p>

        <div className="venue-card__foot">
          <span className="venue-card__meta">
            {item.dayLabel} {item.doorsTime} doors, {item.capacity}
          </span>
          {previewOnly ? (
            <span className="venue-card__cta">View room</span>
          ) : (
            <Link href={href} className="venue-card__cta">
              View room
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
