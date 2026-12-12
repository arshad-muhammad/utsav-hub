"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  CAPACITY_FORMATS,
  CATEGORY_LABELS,
  CURRENCY_OPTIONS,
  PHOTO_LIBRARY,
  WINDOW_LABELS,
  computePassState,
  formatCapacity,
  formatPassPrice,
  type CapacityFormat,
  type CategoryKey,
  type EnquiryStatus,
  type VenueEvent,
  type WindowKey,
} from "@/data/listings";
import { useListings } from "@/context/ListingsContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { VenueCard } from "@/components/VenueCard";
import { OsmVenueImporter } from "@/components/OsmVenueImporter";
import type { OsmVenueCandidate } from "@/app/api/osm-venues/route";

interface FormState {
  title: string;
  venueName: string;
  city: string;
  district: string;
  category: Exclude<CategoryKey, "all">;
  window: WindowKey;
  dayLabel: string;
  doorsTime: string;
  setTime: string;
  capacityCount: number;
  capacityFormat: CapacityFormat;
  passesRemaining: number;
  currencySymbol: string;
  priceAmount: number;
  acoustics: string;
  seating: string;
  access: string;
  summary: string;
  photoId: string;
  customImageUrl: string;
}

const DEFAULT_FORM: FormState = {
  title: "",
  venueName: "",
  city: "London",
  district: "",
  category: "concerts",
  window: "tonight",
  dayLabel: "Fri",
  doorsTime: "19:30",
  setTime: "20:30",
  capacityCount: 280,
  capacityFormat: "standing",
  passesRemaining: 64,
  currencySymbol: "£",
  priceAmount: 20,
  acoustics: "Timber floor, natural room decay",
  seating: "Open standing and side balcony",
  access: "Step-free street entrance",
  summary: "",
  photoId: PHOTO_LIBRARY[0].id,
  customImageUrl: "",
};

function listingToForm(target: VenueEvent): FormState {
  const matchedPhoto = PHOTO_LIBRARY.find((p) => p.src === target.image.src);
  return {
    title: target.title,
    venueName: target.venueName,
    city: target.city,
    district: target.district,
    category: target.category,
    window: target.window,
    dayLabel: target.dayLabel,
    doorsTime: target.doorsTime,
    setTime: target.setTime,
    capacityCount: target.capacityCount,
    capacityFormat: target.capacityFormat,
    passesRemaining: target.passesRemaining,
    currencySymbol: target.currencySymbol,
    priceAmount: target.priceAmount,
    acoustics: target.roomSpecs.acoustics,
    seating: target.roomSpecs.seating,
    access: target.roomSpecs.access,
    summary: target.summary,
    photoId: matchedPhoto ? matchedPhoto.id : PHOTO_LIBRARY[0].id,
    customImageUrl: matchedPhoto ? "" : target.image.src,
  };
}

const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined",
};

function candidateToForm(candidate: OsmVenueCandidate): FormState {
  return {
    ...DEFAULT_FORM,
    title: candidate.suggestedTitle,
    venueName: candidate.venueName,
    city: candidate.city,
    district: candidate.district,
    category: candidate.category,
    window: "weekend",
    dayLabel: "Sat",
    capacityCount: candidate.capacityCount,
    capacityFormat: candidate.capacityFormat,
    passesRemaining: Math.min(45, candidate.capacityCount),
    priceAmount: candidate.category === "galleries" ? 0 : 18,
    acoustics: `${candidate.osmTag} room profile`,
    seating: `${candidate.capacityCount} ${candidate.capacityFormat} layout`,
    access: candidate.accessNote,
    summary: `Imported from OpenStreetMap (${candidate.address}).${
      candidate.website ? ` Venue site: ${candidate.website}` : ""
    }`,
    photoId: candidate.photoId,
    customImageUrl: "",
  };
}

function AdminWorkspaceForm({
  initialListing,
  initialOsmCandidate,
}: {
  initialListing?: VenueEvent;
  initialOsmCandidate?: OsmVenueCandidate;
}) {
  const {
    listings,
    enquiries,
    isReady,
    dbError,
    addListing,
    updateListing,
    deleteListing,
    updateEnquiryStatus,
    deleteEnquiry,
  } = useListings();

  const [editingId, setEditingId] = useState<string | null>(
    () => initialListing?.id ?? null
  );
  const [form, setForm] = useState<FormState>(() =>
    initialListing
      ? listingToForm(initialListing)
      : initialOsmCandidate
      ? candidateToForm(initialOsmCandidate)
      : DEFAULT_FORM
  );
  const [tableFilter, setTableFilter] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    createdId?: string;
  } | null>(() =>
    initialOsmCandidate
      ? {
          text: `Loaded "${initialOsmCandidate.venueName}" from OpenStreetMap. Review and publish when ready.`,
        }
      : null
  );

  const selectedPhoto =
    PHOTO_LIBRARY.find((p) => p.id === form.photoId) || PHOTO_LIBRARY[0];

  const resolvedImage = useMemo(() => {
    const customUrl = form.customImageUrl.trim();
    if (customUrl) {
      return {
        src: customUrl,
        width: 1920,
        height: 1280,
        alt: form.title.trim() || "Venue photograph",
        creditAuthor: "Host photograph",
        creditLicense: "Listing asset",
        creditUrl: customUrl,
      };
    }
    return selectedPhoto;
  }, [form.customImageUrl, form.title, selectedPhoto]);

  const livePassState = useMemo(
    () => computePassState(form.capacityCount, form.passesRemaining),
    [form.capacityCount, form.passesRemaining]
  );

  const livePreviewItem: VenueEvent = useMemo(
    () => ({
      id: editingId || "preview",
      slot: "admin-preview",
      title: form.title.trim() || "Untitled event or showcase",
      venueName: form.venueName.trim() || "Venue name",
      district: form.district.trim() || "Central",
      city: form.city.trim() || "London",
      category: form.category,
      window: form.window,
      dayLabel: form.dayLabel.trim() || "Fri",
      doorsTime: form.doorsTime.trim() || "19:30",
      setTime: form.setTime.trim() || "20:30",
      capacityCount: livePassState.capacityCount,
      capacityFormat: form.capacityFormat,
      capacity: formatCapacity(
        livePassState.capacityCount,
        form.capacityFormat
      ),
      passesRemaining: livePassState.passesRemaining,
      priceAmount: Math.max(0, form.priceAmount),
      currencySymbol: form.currencySymbol,
      passPrice: formatPassPrice(form.priceAmount, form.currencySymbol),
      passStatus: livePassState.passStatus,
      passNote: livePassState.passNote,
      roomSpecs: {
        acoustics: form.acoustics,
        seating: form.seating,
        access: form.access,
      },
      summary:
        form.summary.trim() ||
        "Room overview and production notes appear on the detail page.",
      image: resolvedImage,
    }),
    [editingId, form, livePassState, resolvedImage]
  );

  const openCount = listings.filter((i) => i.passStatus === "open").length;
  const totalOpenPasses = listings.reduce(
    (sum, item) => sum + item.passesRemaining,
    0
  );
  const totalCapacity = listings.reduce(
    (sum, item) => sum + item.capacityCount,
    0
  );
  const pendingEnquiryCount = enquiries.filter(
    (e) => e.status === "pending"
  ).length;

  const filteredTableRows = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.venueName.toLowerCase().includes(q) ||
        i.city.toLowerCase().includes(q)
    );
  }, [listings, tableFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.venueName.trim() || !form.city.trim()) {
      setStatusMessage({
        text: "Enter an event title, venue name, and city to publish.",
      });
      return;
    }

    const passState = computePassState(
      form.capacityCount,
      form.passesRemaining
    );
    const safePrice = Math.max(0, Math.round(form.priceAmount));

    const payload: Omit<VenueEvent, "id" | "slot"> = {
      title: form.title.trim(),
      venueName: form.venueName.trim(),
      city: form.city.trim(),
      district: form.district.trim() || "Central",
      category: form.category,
      window: form.window,
      dayLabel: form.dayLabel.trim() || "Fri",
      doorsTime: form.doorsTime.trim() || "19:30",
      setTime: form.setTime.trim() || "20:30",
      capacityCount: passState.capacityCount,
      capacityFormat: form.capacityFormat,
      capacity: formatCapacity(passState.capacityCount, form.capacityFormat),
      passesRemaining: passState.passesRemaining,
      priceAmount: safePrice,
      currencySymbol: form.currencySymbol,
      passPrice: formatPassPrice(safePrice, form.currencySymbol),
      passStatus: passState.passStatus,
      passNote: passState.passNote,
      roomSpecs: {
        acoustics: form.acoustics.trim() || "Natural acoustic hall",
        seating: form.seating.trim() || "Mixed stalls",
        access: form.access.trim() || "Step-free entry",
      },
      summary:
        form.summary.trim() ||
        "Listed through the Utsav Hub admin workspace with verified room details.",
      image: resolvedImage,
    };

    setIsSaving(true);
    try {
      if (editingId) {
        await updateListing(editingId, payload);
        setStatusMessage({
          text: `Updated "${payload.title}" in Firebase across the live directory.`,
          createdId: editingId,
        });
        setEditingId(null);
        setForm(DEFAULT_FORM);
      } else {
        const created = await addListing(payload);
        setStatusMessage({
          text: `Published "${created.title}" to Firebase. It is now live on the landing page.`,
          createdId: created.id,
        });
        setForm(DEFAULT_FORM);
      }
    } catch (err) {
      setStatusMessage({
        text:
          err instanceof Error
            ? `Failed to save listing: ${err.message}`
            : "Failed to save listing to Firebase.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadForEdit = (item: VenueEvent) => {
    setEditingId(item.id);
    setForm(listingToForm(item));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLoadOsmCandidate = (candidate: OsmVenueCandidate) => {
    setEditingId(null);
    setForm(candidateToForm(candidate));
    setStatusMessage({
      text: `Loaded "${candidate.venueName}" from OpenStreetMap into the form. Review and publish when ready.`,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleTogglePassStatus = async (item: VenueEvent) => {
    try {
      const nextRemaining =
        item.passStatus === "open" ? 0 : Math.min(25, item.capacityCount);
      await updateListing(item.id, computePassState(item.capacityCount, nextRemaining));
    } catch (err) {
      setStatusMessage({
        text:
          err instanceof Error
            ? `Could not update status: ${err.message}`
            : "Could not update pass status.",
      });
    }
  };

  const handleEnquiryStatus = async (id: string, status: EnquiryStatus) => {
    try {
      await updateEnquiryStatus(id, status);
    } catch (err) {
      setStatusMessage({
        text:
          err instanceof Error
            ? `Could not update request: ${err.message}`
            : "Could not update request status.",
      });
    }
  };

  return (
    <main id="main" className="admin-page">
      <div className="container">
        <div className="admin-header">
          <div>
            <h1>Listing admin panel</h1>
            <p className="lead" style={{ marginTop: "var(--space-xs)" }}>
              Create, edit, and manage venue listings and live requests synced
              with Firebase Realtime Database.
            </p>
            {dbError && (
              <p
                className="form-help"
                role="alert"
                style={{ marginTop: "var(--space-xs)" }}
              >
                Firebase sync notice: {dbError}
              </p>
            )}
          </div>
          <div className="hero__actions">
            <Link href="/" className="btn btn--clear">
              View landing page
            </Link>
          </div>
        </div>

        <div className="admin-stats">
          <div className="admin-stat">
            <span className="admin-stat__num">{listings.length}</span>
            <span className="admin-stat__label">
              Published listings ({openCount} open)
            </span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__num">
              {totalOpenPasses.toLocaleString("en-US")}
            </span>
            <span className="admin-stat__label">
              Open passes across {totalCapacity.toLocaleString("en-US")} capacity
            </span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__num">
              {listings.length - openCount}
            </span>
            <span className="admin-stat__label">First tier full</span>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__num">{enquiries.length}</span>
            <span className="admin-stat__label">
              Requests ({pendingEnquiryCount} pending)
            </span>
          </div>
        </div>

        <div className="admin-workspace">
          <form
            className="admin-form-card"
            onSubmit={handleSubmit}
            noValidate
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "var(--space-md)",
              }}
            >
              <h2>{editingId ? "Edit listing" : "Publish a new listing"}</h2>
              {editingId && (
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => {
                    setEditingId(null);
                    setForm(DEFAULT_FORM);
                  }}
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-title">Event or showcase title</label>
                <input
                  id="admin-title"
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Midnight Quartet & Tape Loops"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-venue">Venue name</label>
                <input
                  id="admin-venue"
                  type="text"
                  value={form.venueName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, venueName: e.target.value }))
                  }
                  placeholder="The Foundry Hall"
                  required
                />
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-city">City</label>
                <input
                  id="admin-city"
                  type="text"
                  value={form.city}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, city: e.target.value }))
                  }
                  placeholder="London"
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-district">District or street</label>
                <input
                  id="admin-district"
                  type="text"
                  value={form.district}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, district: e.target.value }))
                  }
                  placeholder="Hackney Wick"
                />
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-cat">Format category</label>
                <select
                  id="admin-cat"
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      category: e.target.value as Exclude<CategoryKey, "all">,
                    }))
                  }
                >
                  <option value="concerts">Concerts</option>
                  <option value="stage">Stage</option>
                  <option value="galleries">Galleries</option>
                  <option value="rooms">Foyers</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="admin-window">Schedule window</label>
                <select
                  id="admin-window"
                  value={form.window}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      window: e.target.value as WindowKey,
                    }))
                  }
                >
                  {(Object.keys(WINDOW_LABELS) as WindowKey[]).map((key) => (
                    <option key={key} value={key}>
                      {WINDOW_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-day">Day</label>
                <input
                  id="admin-day"
                  type="text"
                  value={form.dayLabel}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dayLabel: e.target.value }))
                  }
                  placeholder="Fri"
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-doors">Doors time</label>
                <input
                  id="admin-doors"
                  type="text"
                  value={form.doorsTime}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, doorsTime: e.target.value }))
                  }
                  placeholder="19:30"
                />
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-set-time">Main bill / start time</label>
                <input
                  id="admin-set-time"
                  type="text"
                  value={form.setTime}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, setTime: e.target.value }))
                  }
                  placeholder="20:30"
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-cap-format">Room setup</label>
                <select
                  id="admin-cap-format"
                  value={form.capacityFormat}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      capacityFormat: e.target.value as CapacityFormat,
                    }))
                  }
                >
                  {CAPACITY_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt.charAt(0).toUpperCase() + fmt.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-capacity">Total capacity</label>
                <input
                  id="admin-capacity"
                  type="number"
                  min={1}
                  step={1}
                  value={form.capacityCount}
                  onChange={(e) => {
                    const nextCap = Math.max(
                      1,
                      Number.parseInt(e.target.value || "1", 10) || 1
                    );
                    setForm((f) => ({
                      ...f,
                      capacityCount: nextCap,
                      passesRemaining: Math.min(f.passesRemaining, nextCap),
                    }));
                  }}
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-remaining">
                  Passes remaining (0 = full)
                </label>
                <input
                  id="admin-remaining"
                  type="number"
                  min={0}
                  max={form.capacityCount}
                  step={1}
                  value={form.passesRemaining}
                  onChange={(e) => {
                    const raw = Number.parseInt(e.target.value || "0", 10);
                    const clamped = Math.min(
                      form.capacityCount,
                      Math.max(0, Number.isNaN(raw) ? 0 : raw)
                    );
                    setForm((f) => ({ ...f, passesRemaining: clamped }));
                  }}
                />
              </div>
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-currency">Currency</label>
                <select
                  id="admin-currency"
                  value={form.currencySymbol}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, currencySymbol: e.target.value }))
                  }
                >
                  {CURRENCY_OPTIONS.map((sym) => (
                    <option key={sym} value={sym}>
                      {sym}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="admin-price">Pass price (0 = Free)</label>
                <input
                  id="admin-price"
                  type="number"
                  min={0}
                  step={1}
                  value={form.priceAmount}
                  onChange={(e) => {
                    const val = Math.max(
                      0,
                      Number.parseInt(e.target.value || "0", 10) || 0
                    );
                    setForm((f) => ({ ...f, priceAmount: val }));
                  }}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="admin-acoustics">Room acoustics</label>
              <input
                id="admin-acoustics"
                type="text"
                value={form.acoustics}
                onChange={(e) =>
                  setForm((f) => ({ ...f, acoustics: e.target.value }))
                }
              />
            </div>

            <div className="admin-form-row">
              <div className="form-field">
                <label htmlFor="admin-seating">Seating layout</label>
                <input
                  id="admin-seating"
                  type="text"
                  value={form.seating}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, seating: e.target.value }))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="admin-access">Street access</label>
                <input
                  id="admin-access"
                  type="text"
                  value={form.access}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, access: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="admin-summary">Room description</label>
              <textarea
                id="admin-summary"
                value={form.summary}
                onChange={(e) =>
                  setForm((f) => ({ ...f, summary: e.target.value }))
                }
                placeholder="Describe sightlines, sound profile, and atmosphere for visitors."
              />
            </div>

            <div className="form-field">
              <label>Select architectural photograph</label>
              <div className="photo-picker">
                {PHOTO_LIBRARY.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    className="photo-pick-btn"
                    aria-pressed={
                      !form.customImageUrl.trim() && form.photoId === photo.id
                    }
                    aria-label={photo.label}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        photoId: photo.id,
                        customImageUrl: "",
                      }))
                    }
                  >
                    <img src={photo.src} alt={photo.label} />
                  </button>
                ))}
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="admin-photo-url">
                Or custom photograph URL (optional)
              </label>
              <input
                id="admin-photo-url"
                type="url"
                value={form.customImageUrl}
                onChange={(e) =>
                  setForm((f) => ({ ...f, customImageUrl: e.target.value }))
                }
                placeholder="https://..."
              />
            </div>

            <div className="hero__actions">
              <button
                type="submit"
                className="btn btn--primary"
                disabled={isSaving}
              >
                {editingId ? (
                  <Check size={18} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Plus size={18} strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>
                  {isSaving
                    ? "Saving to Firebase…"
                    : editingId
                    ? "Save changes"
                    : "Publish listing"}
                </span>
              </button>
            </div>

            {statusMessage && (
              <div
                className="clear-panel"
                style={{ padding: "var(--space-md)" }}
                role="status"
                aria-live="polite"
              >
                <p>{statusMessage.text}</p>
                {statusMessage.createdId && (
                  <div
                    className="hero__actions"
                    style={{ marginTop: "var(--space-sm)" }}
                  >
                    <Link
                      href={`/venues/${statusMessage.createdId}`}
                      className="venue-card__cta"
                    >
                      Open detail page
                    </Link>
                    <Link href="/" className="venue-card__cta">
                      See on landing page
                    </Link>
                  </div>
                )}
              </div>
            )}
          </form>

          <div className="admin-preview-sticky">
            <h2>Live card preview</h2>
            <p className="caption">
              Updates as you type. Shows how the listing renders on the main
              grid.
            </p>
            <VenueCard item={livePreviewItem} previewOnly />
          </div>
        </div>

        <OsmVenueImporter
          existingListings={listings}
          onLoadCandidate={handleLoadOsmCandidate}
          onQuickImport={addListing}
        />

        <section
          aria-labelledby="inventory-heading"
          style={{ marginBottom: "var(--section-gap-s)" }}
        >
          <div className="section-head">
            <div className="section-head__text">
              <h2 id="inventory-heading">Active directory inventory</h2>
              <p className="lead">
                Toggle pass status, inspect live pages, or edit any room below.
              </p>
            </div>
            <div className="form-field admin-filter-field">
              <label htmlFor="admin-filter" className="visually-hidden">
                Filter inventory table
              </label>
              <input
                id="admin-filter"
                type="search"
                value={tableFilter}
                onChange={(e) => setTableFilter(e.target.value)}
                placeholder="Filter listings by title or city"
              />
            </div>
          </div>

          {!isReady ? (
            <div className="clear-panel" style={{ padding: "var(--space-lg)" }}>
              <p className="lead">Loading inventory from Firebase…</p>
            </div>
          ) : (
            <table className="schedule-table">
              <thead>
                <tr>
                  <th scope="col">Title and room</th>
                  <th scope="col">Format</th>
                  <th scope="col">City</th>
                  <th scope="col">Doors</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTableRows.map((item) => (
                  <tr key={item.id} className="schedule-row">
                    <td>
                      <Link
                        href={`/venues/${item.id}`}
                        className="schedule-row__link"
                      >
                        {item.title}
                      </Link>
                      <div className="caption">{item.venueName}</div>
                    </td>
                    <td>{CATEGORY_LABELS[item.category]}</td>
                    <td>{item.city}</td>
                    <td className="num">
                      {item.dayLabel} {item.doorsTime}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`status-pill admin-table-status ${
                          item.passStatus === "open"
                            ? "status-pill--open"
                            : "status-pill--full"
                        }`}
                        onClick={() => void handleTogglePassStatus(item)}
                        aria-label={`Toggle pass availability for ${item.title}`}
                        title="Click to toggle availability"
                      >
                        {item.passStatus === "open"
                          ? `${item.passPrice} (${item.passesRemaining}/${item.capacityCount})`
                          : `Full (0/${item.capacityCount})`}
                      </button>
                    </td>
                    <td>
                      <div className="admin-table-actions">
                        <Link
                          href={`/venues/${item.id}`}
                          className="icon-btn"
                          aria-label={`View ${item.title}`}
                          title="View detail page"
                        >
                          <ExternalLink
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </Link>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Edit ${item.title}`}
                          title="Edit listing"
                          onClick={() => handleLoadForEdit(item)}
                        >
                          <Pencil
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Delete ${item.title}`}
                          title="Delete listing"
                          onClick={() => void deleteListing(item.id)}
                        >
                          <Trash2
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section aria-labelledby="enquiries-heading">
          <div className="section-head">
            <div className="section-head__text">
              <h2 id="enquiries-heading">Pass holds &amp; room enquiries</h2>
              <p className="lead">
                Live visitor requests submitted from venue pages. Declining or
                deleting an active hold restores passes automatically.
              </p>
            </div>
          </div>

          {enquiries.length > 0 ? (
            <table className="schedule-table">
              <thead>
                <tr>
                  <th scope="col">Guest</th>
                  <th scope="col">Room / bill</th>
                  <th scope="col">Request</th>
                  <th scope="col">Notes</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {enquiries.map((req) => (
                  <tr key={req.id} className="schedule-row">
                    <td>
                      <strong>{req.guestName}</strong>
                      <div className="caption">{req.guestEmail}</div>
                    </td>
                    <td>
                      <Link
                        href={`/venues/${req.listingId}`}
                        className="schedule-row__link"
                      >
                        {req.listingTitle}
                      </Link>
                      <div className="caption">{req.venueName}</div>
                    </td>
                    <td>
                      {req.mode === "attend" ? (
                        <>
                          <span>
                            {req.kind === "waitlist" ? "Waitlist: " : ""}
                            {req.passCount ?? 1}{" "}
                            {req.passCount === 1 ? "pass" : "passes"}
                          </span>
                          <div className="caption">{req.totalPriceLabel}</div>
                        </>
                      ) : (
                        "Room hire"
                      )}
                    </td>
                    <td>
                      <span className="caption">
                        {req.notes || "No note"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          req.status === "confirmed"
                            ? "status-pill--open"
                            : "status-pill--full"
                        }`}
                      >
                        {ENQUIRY_STATUS_LABELS[req.status]}
                      </span>
                    </td>
                    <td>
                      <div className="admin-table-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Confirm request from ${req.guestName}`}
                          title="Confirm request"
                          onClick={() =>
                            void handleEnquiryStatus(req.id, "confirmed")
                          }
                        >
                          <Check
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Decline request from ${req.guestName}`}
                          title="Decline request"
                          onClick={() =>
                            void handleEnquiryStatus(req.id, "declined")
                          }
                        >
                          <X size={16} strokeWidth={1.8} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Delete request from ${req.guestName}`}
                          title="Delete request"
                          onClick={() => void deleteEnquiry(req.id)}
                        >
                          <Trash2
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="clear-panel" style={{ padding: "var(--space-lg)" }}>
              <p className="lead">
                No pass holds or room hire enquiries yet. Submit a request on
                any venue detail page to see it appear here in real time.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function AdminWorkspace() {
  const searchParams = useSearchParams();
  const editParam = searchParams.get("edit");
  const osmName = searchParams.get("osmName");
  const { getListingById, isReady } = useListings();
  const initialListing = editParam ? getListingById(editParam) : undefined;

  const initialOsmCandidate: OsmVenueCandidate | undefined =
    !editParam && osmName
      ? {
          osmKey: `query-${osmName}`,
          venueName: osmName,
          suggestedTitle: `${osmName}: Live Session`,
          category: (["concerts", "stage", "galleries", "rooms"].includes(
            searchParams.get("osmCat") ?? ""
          )
            ? searchParams.get("osmCat")
            : "concerts") as Exclude<CategoryKey, "all">,
          capacityFormat: (["standing", "seated", "timed", "mixed"].includes(
            searchParams.get("osmFmt") ?? ""
          )
            ? searchParams.get("osmFmt")
            : "standing") as CapacityFormat,
          capacityCount: Math.max(
            1,
            Number.parseInt(searchParams.get("osmCap") ?? "200", 10) || 200
          ),
          city: searchParams.get("osmCity") || "London",
          district: searchParams.get("osmDistrict") || "Central",
          address: searchParams.get("osmAddr") || "",
          accessNote:
            searchParams.get("osmAccess") || "Confirm step-free access with venue",
          website: searchParams.get("osmSite") || undefined,
          osmUrl: "https://www.openstreetmap.org",
          osmTag: searchParams.get("osmTag") || "venue",
          photoId: searchParams.get("osmPhoto") || PHOTO_LIBRARY[0].id,
        }
      : undefined;

  return (
    <AdminWorkspaceForm
      key={`${editParam ?? osmName ?? "new"}-${isReady ? "ready" : "ssr"}`}
      initialListing={initialListing}
      initialOsmCandidate={initialOsmCandidate}
    />
  );
}

export default function AdminPage() {
  return (
    <>
      <Navbar />
      <Suspense fallback={<div className="container">Loading admin panel…</div>}>
        <AdminWorkspace />
      </Suspense>
      <Footer />
    </>
  );
}
