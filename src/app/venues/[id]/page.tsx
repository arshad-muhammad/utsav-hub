"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Pencil,
} from "lucide-react";
import { CATEGORY_LABELS, formatPassPrice } from "@/data/listings";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { VenueCard } from "@/components/VenueCard";

function VenueDetailContent() {
  const params = useParams<{ id: string }>();
  const {
    listings,
    getListingById,
    shortlistedIds,
    toggleShortlist,
    submitEnquiry,
    enquiries,
    isReady,
  } = useListings();

  const [enquiryMode, setEnquiryMode] = useState<"attend" | "book">("attend");
  const [passCount, setPassCount] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState("");

  const item = getListingById(params.id);
  const isSaved = item ? shortlistedIds.includes(item.id) : false;

  const related = listings
    .filter((entry) => entry.id !== params.id)
    .slice(0, 3);

  const roomEnquiryCount = item
    ? enquiries.filter((e) => e.listingId === item.id).length
    : 0;

  const maxSelectablePasses = item
    ? item.passesRemaining > 0
      ? Math.min(4, item.passesRemaining)
      : 4
    : 4;
  const effectivePassCount = Math.min(passCount, maxSelectablePasses);
  const totalPassLabel = item
    ? formatPassPrice(
        item.priceAmount * effectivePassCount,
        item.currencySymbol
      )
    : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;

    if (!guestName.trim()) {
      setFormMessage("Enter your name before submitting your request.");
      return;
    }
    if (!guestEmail.includes("@")) {
      setFormMessage("Enter a valid email address such as name@example.com.");
      return;
    }

    setIsSubmitting(true);
    setFormMessage("");

    try {
      const created = await submitEnquiry({
        listingId: item.id,
        mode: enquiryMode,
        passCount: enquiryMode === "attend" ? effectivePassCount : null,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        notes: notes.trim(),
      });

      setGuestName("");
      setGuestEmail("");
      setNotes("");

      setFormMessage(
        enquiryMode === "attend"
          ? created.kind === "waitlist"
            ? `Waitlist request recorded in Firebase (ref ${created.id}).`
            : `${effectivePassCount} ${
                effectivePassCount === 1 ? "pass" : "passes"
              } held (${created.totalPriceLabel}) in Firebase (ref ${created.id}).`
          : `Room hire enquiry recorded in Firebase (ref ${created.id}).`
      );
    } catch (err) {
      setFormMessage(
        err instanceof Error
          ? `Could not save request: ${err.message}`
          : "Could not save request to Firebase."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main id="main" className="detail-page">
      <div className="container">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-md)",
            flexWrap: "wrap",
            marginBottom: "var(--space-lg)",
          }}
        >
          <Link href="/#explore" className="detail-back" style={{ margin: 0 }}>
            <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>All venues and events</span>
          </Link>

          {item && (
            <Link href={`/admin?edit=${item.id}`} className="btn btn--quiet">
              <Pencil size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>Edit listing</span>
            </Link>
          )}
        </div>

        {!item && !isReady ? (
          <div
            className="clear-panel"
            style={{ padding: "var(--space-2xl)" }}
          >
            <p className="lead">Loading room details…</p>
          </div>
        ) : !item ? (
          <div
            className="clear-panel"
            style={{ padding: "var(--space-2xl)" }}
          >
            <h1>Listing not found</h1>
            <p className="lead" style={{ marginTop: "var(--space-md)" }}>
              This room may have been removed or renamed in the Listing admin
              panel.
            </p>
            <div style={{ marginTop: "var(--space-lg)" }}>
              <Link href="/" className="btn btn--primary">
                Back to directory
              </Link>
            </div>
          </div>
        ) : item ? (
          <>
            <div className="detail-header">
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "var(--space-sm)",
                    flexWrap: "wrap",
                    marginBottom: "var(--space-sm)",
                  }}
                >
                  <span className="status-pill status-pill--open">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <span
                    className={`status-pill ${
                      item.passStatus === "open"
                        ? "status-pill--open"
                        : "status-pill--full"
                    }`}
                  >
                    {item.passNote}
                  </span>
                </div>

                <h1>{item.title}</h1>
                <p className="lead" style={{ marginTop: "var(--space-xs)" }}>
                  {item.venueName}, {item.district} ({item.city})
                </p>
              </div>

              <button
                type="button"
                className="btn btn--clear"
                onClick={() => void toggleShortlist(item.id)}
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck
                      size={18}
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>Save room</span>
                  </>
                )}
              </button>
            </div>

            <figure
              className="detail-hero-photo"
              data-slot={`detail-${item.id}`}
              data-alt={item.image.alt}
            >
              <img
                src={item.image.src}
                width={item.image.width}
                height={item.image.height}
                alt={item.image.alt}
                fetchPriority="high"
                style={
                  item.image.objectPosition
                    ? { objectPosition: item.image.objectPosition }
                    : undefined
                }
              />
            </figure>

            <div className="detail-grid">
              <div>
                <p className="lead">{item.summary}</p>

                <dl className="detail-specs">
                  <div>
                    <dt>Day and doors</dt>
                    <dd className="num">
                      {item.dayLabel}, doors {item.doorsTime}
                    </dd>
                  </div>
                  <div>
                    <dt>Main bill / start</dt>
                    <dd className="num">{item.setTime}</dd>
                  </div>
                  <div>
                    <dt>Room capacity</dt>
                    <dd>{item.capacity}</dd>
                  </div>
                  <div>
                    <dt>Passes remaining</dt>
                    <dd className="num">
                      {item.passesRemaining} / {item.capacityCount}
                    </dd>
                  </div>
                  <div>
                    <dt>Pass price</dt>
                    <dd>{item.passPrice}</dd>
                  </div>
                  <div>
                    <dt>Acoustics</dt>
                    <dd>{item.roomSpecs.acoustics}</dd>
                  </div>
                  <div>
                    <dt>Seating layout</dt>
                    <dd>{item.roomSpecs.seating}</dd>
                  </div>
                  <div>
                    <dt>Street access</dt>
                    <dd>{item.roomSpecs.access}</dd>
                  </div>
                  <div>
                    <dt>Photo credit</dt>
                    <dd>
                      <a
                        href={item.image.creditUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {item.image.creditAuthor} ({item.image.creditLicense})
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              <aside className="booking-card" aria-label="Pass and enquiry">
                <h2>Request passes or room hire</h2>
                <p className="caption">
                  {roomEnquiryCount > 0
                    ? `${roomEnquiryCount} live ${
                        roomEnquiryCount === 1 ? "request" : "requests"
                      } logged for this room.`
                    : "Requests save directly to Firebase for box-office confirmation."}
                </p>

                <div
                  className="seg-group"
                  role="group"
                  aria-label="Request type"
                >
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={enquiryMode === "attend"}
                    onClick={() => setEnquiryMode("attend")}
                  >
                    Attend event
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    aria-pressed={enquiryMode === "book"}
                    onClick={() => setEnquiryMode("book")}
                  >
                    Hire space
                  </button>
                </div>

                <form onSubmit={handleSubmit} noValidate>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "var(--space-md)",
                    }}
                  >
                    {enquiryMode === "attend" && (
                      <div className="form-field">
                        <label htmlFor="pass-qty">
                          Passes ({item.passPrice} each · Total {totalPassLabel})
                        </label>
                        <select
                          id="pass-qty"
                          value={effectivePassCount}
                          onChange={(e) => setPassCount(Number(e.target.value))}
                        >
                          {Array.from(
                            { length: maxSelectablePasses },
                            (_, idx) => idx + 1
                          ).map((qty) => (
                            <option key={qty} value={qty}>
                              {qty} {qty === 1 ? "pass" : "passes"} (
                              {formatPassPrice(
                                item.priceAmount * qty,
                                item.currencySymbol
                              )}
                              )
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="form-field">
                      <label htmlFor="guest-name">Your name</label>
                      <input
                        id="guest-name"
                        name="name"
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Full name"
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="guest-email">Email address</label>
                      <input
                        id="guest-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="name@example.com"
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="guest-notes">
                        {enquiryMode === "attend"
                          ? "Access or seating note"
                          : "Preferred date and technical note"}
                      </label>
                      <textarea
                        id="guest-notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Optional note for the box office"
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn--primary"
                      disabled={isSubmitting}
                    >
                      {isSubmitting
                        ? "Saving request…"
                        : enquiryMode === "attend"
                        ? item.passStatus === "sold-out"
                          ? `Join waitlist (${effectivePassCount} ${
                              effectivePassCount === 1 ? "pass" : "passes"
                            })`
                          : `Hold ${effectivePassCount} ${
                              effectivePassCount === 1 ? "pass" : "passes"
                            } · ${totalPassLabel}`
                        : "Send room enquiry"}
                    </button>

                    <p className="form-help" aria-live="polite">
                      {formMessage}
                    </p>
                  </div>
                </form>
              </aside>
            </div>

            {related.length > 0 && (
              <section
                className="section"
                aria-labelledby="more-rooms-heading"
              >
                <div className="section-head">
                  <h2 id="more-rooms-heading">More rooms in the directory</h2>
                  <Link href="/#explore" className="venue-card__cta">
                    View all
                  </Link>
                </div>
                <div className="cards-grid">
                  {related.map((rel, idx) => (
                    <VenueCard key={rel.id} item={rel} index={idx} />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}

export default function VenueDetailPage() {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <main id="main" className="detail-page">
            <div className="container">
              <div
                className="clear-panel"
                style={{ padding: "var(--space-2xl)" }}
              >
                <p className="lead">Loading room details…</p>
              </div>
            </div>
          </main>
        }
      >
        <VenueDetailContent />
      </Suspense>
      <Footer />
    </>
  );
}
