"use client";

import { useState } from "react";
import { Download, ExternalLink, MapPin, Search } from "lucide-react";
import {
  CATEGORY_LABELS,
  PHOTO_LIBRARY,
  computePassState,
  formatCapacity,
  formatPassPrice,
  type CategoryKey,
  type VenueEvent,
} from "@/data/listings";
import type { OsmVenueCandidate } from "@/app/api/osm-venues/route";

interface OsmVenueImporterProps {
  existingListings: VenueEvent[];
  onLoadCandidate: (candidate: OsmVenueCandidate) => void;
  onQuickImport: (payload: Omit<VenueEvent, "id" | "slot">) => Promise<VenueEvent>;
}

const FORMAT_OPTIONS: CategoryKey[] = [
  "all",
  "concerts",
  "stage",
  "galleries",
  "rooms",
];

function buildListingFromCandidate(
  candidate: OsmVenueCandidate
): Omit<VenueEvent, "id" | "slot"> {
  const photo =
    PHOTO_LIBRARY.find((p) => p.id === candidate.photoId) ?? PHOTO_LIBRARY[0];
  const passState = computePassState(
    candidate.capacityCount,
    Math.min(45, candidate.capacityCount)
  );
  const defaultPrice = candidate.category === "galleries" ? 0 : 18;
  const currencySymbol = "£";

  return {
    title: candidate.suggestedTitle,
    venueName: candidate.venueName,
    city: candidate.city,
    district: candidate.district,
    category: candidate.category,
    window: "weekend",
    dayLabel: "Sat",
    doorsTime: "19:30",
    setTime: "20:30",
    capacityCount: passState.capacityCount,
    capacityFormat: candidate.capacityFormat,
    capacity: formatCapacity(passState.capacityCount, candidate.capacityFormat),
    passesRemaining: passState.passesRemaining,
    priceAmount: defaultPrice,
    currencySymbol,
    passPrice: formatPassPrice(defaultPrice, currencySymbol),
    passStatus: passState.passStatus,
    passNote: passState.passNote,
    roomSpecs: {
      acoustics: `${candidate.osmTag} room profile`,
      seating: `${passState.capacityCount} ${candidate.capacityFormat} layout`,
      access: candidate.accessNote,
    },
    summary: `Imported from OpenStreetMap (${candidate.address}).${
      candidate.website ? ` Venue site: ${candidate.website}` : ""
    }`,
    image: photo,
  };
}

export function OsmVenueImporter({
  existingListings,
  onLoadCandidate,
  onQuickImport,
}: OsmVenueImporterProps) {
  const [city, setCity] = useState("London");
  const [format, setFormat] = useState<CategoryKey>("all");
  const [isSearching, setIsSearching] = useState(false);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<OsmVenueCandidate[]>([]);
  const [metaNote, setMetaNote] = useState<string>("");

  const isAlreadyListed = (candidate: OsmVenueCandidate) =>
    existingListings.some(
      (item) =>
        item.venueName.trim().toLowerCase() ===
          candidate.venueName.trim().toLowerCase() &&
        item.city.trim().toLowerCase() === candidate.city.trim().toLowerCase()
    );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = city.trim();
    if (trimmed.length < 2) {
      setError("Enter a city name (at least 2 characters).");
      return;
    }

    setIsSearching(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/osm-venues?city=${encodeURIComponent(trimmed)}&format=${encodeURIComponent(
          format
        )}`
      );
      const data = (await res.json()) as {
        city?: string;
        venues?: OsmVenueCandidate[];
        source?: string;
        cached?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || "Could not fetch venues from OpenStreetMap.");
        setResults([]);
        setMetaNote("");
        return;
      }

      const list = data.venues ?? [];
      setResults(list);
      setMetaNote(
        list.length > 0
          ? `Found ${list.length} OpenStreetMap venues in ${data.city ?? trimmed}${
              data.cached ? " (cached)" : ""
            }.`
          : `No matching named venues returned for ${data.city ?? trimmed}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reach OpenStreetMap API."
      );
      setResults([]);
      setMetaNote("");
    } finally {
      setIsSearching(false);
    }
  };

  const handleQuickImport = async (candidate: OsmVenueCandidate) => {
    setImportingKey(candidate.osmKey);
    setError(null);
    try {
      const created = await onQuickImport(buildListingFromCandidate(candidate));
      setMetaNote(`Published "${created.venueName}" to Firebase.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not publish imported venue."
      );
    } finally {
      setImportingKey(null);
    }
  };

  return (
    <section
      aria-labelledby="osm-import-heading"
      style={{ marginBottom: "var(--section-gap-s)" }}
    >
      <div className="clear-panel" style={{ padding: "var(--space-lg)" }}>
        <div className="section-head" style={{ marginBottom: "var(--space-md)" }}>
          <div className="section-head__text">
            <h2 id="osm-import-heading">
              Import real venues (OpenStreetMap + Overpass)
            </h2>
            <p className="lead">
              Discover real theatres, concert halls, galleries, and community
              rooms by city, then load into the form or publish straight to
              Firebase.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch}>
          <div className="admin-form-row">
            <div className="form-field">
              <label htmlFor="osm-city-input">City to discover</label>
              <input
                id="osm-city-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="London, Mumbai, Berlin, Tokyo..."
              />
            </div>
            <div className="form-field">
              <label htmlFor="osm-format-select">OSM venue type</label>
              <select
                id="osm-format-select"
                value={format}
                onChange={(e) => setFormat(e.target.value as CategoryKey)}
              >
                {FORMAT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {CATEGORY_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className="hero__actions"
            style={{ marginTop: "var(--space-md)", alignItems: "center" }}
          >
            <button
              type="submit"
              className="btn btn--primary"
              disabled={isSearching}
            >
              <Search size={16} strokeWidth={1.8} aria-hidden="true" />
              <span>
                {isSearching ? "Querying Overpass…" : "Fetch OSM venues"}
              </span>
            </button>
            {metaNote && <span className="caption">{metaNote}</span>}
          </div>
        </form>

        {error && (
          <p
            className="form-help"
            role="alert"
            style={{ marginTop: "var(--space-md)" }}
          >
            {error}
          </p>
        )}

        {results.length > 0 && (
          <div style={{ marginTop: "var(--space-lg)" }}>
            <table className="schedule-table">
              <thead>
                <tr>
                  <th scope="col">Venue &amp; address</th>
                  <th scope="col">Format / OSM tag</th>
                  <th scope="col">Capacity</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.map((candidate) => {
                  const listed = isAlreadyListed(candidate);
                  const busy = importingKey === candidate.osmKey;
                  return (
                    <tr key={candidate.osmKey} className="schedule-row">
                      <td>
                        <strong>{candidate.venueName}</strong>
                        <div className="caption">
                          <MapPin
                            size={12}
                            strokeWidth={1.8}
                            aria-hidden="true"
                            style={{
                              display: "inline",
                              verticalAlign: "-2px",
                              marginRight: "4px",
                            }}
                          />
                          {candidate.address}
                        </div>
                      </td>
                      <td>
                        <span>{CATEGORY_LABELS[candidate.category]}</span>
                        <div className="caption">{candidate.osmTag}</div>
                      </td>
                      <td className="num">
                        {candidate.capacityCount} {candidate.capacityFormat}
                      </td>
                      <td>
                        <div className="admin-table-actions">
                          <button
                            type="button"
                            className="btn btn--quiet"
                            onClick={() => onLoadCandidate(candidate)}
                          >
                            Load in form
                          </button>
                          <button
                            type="button"
                            className="btn btn--clear"
                            disabled={listed || busy}
                            onClick={() => void handleQuickImport(candidate)}
                          >
                            <Download
                              size={14}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                            <span>
                              {listed
                                ? "Listed"
                                : busy
                                ? "Saving…"
                                : "Quick import"}
                            </span>
                          </button>
                          <a
                            href={candidate.osmUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="icon-btn"
                            aria-label={`Inspect ${candidate.venueName} on OpenStreetMap`}
                            title="Open in OpenStreetMap"
                          >
                            <ExternalLink
                              size={16}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
