"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Plus,
  Search,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  FAQ_ITEMS,
  type CategoryKey,
} from "@/data/listings";
import type { OsmVenueCandidate } from "@/app/api/osm-venues/route";
import { useListings } from "@/context/ListingsContext";
import { RefractLightCanvas } from "./RefractLightCanvas";
import { VenueCard } from "./VenueCard";

function buildAdminImportHref(candidate: OsmVenueCandidate): string {
  const params = new URLSearchParams({
    osmName: candidate.venueName,
    osmCity: candidate.city,
    osmDistrict: candidate.district,
    osmCat: candidate.category,
    osmCap: String(candidate.capacityCount),
    osmFmt: candidate.capacityFormat,
    osmAddr: candidate.address,
    osmAccess: candidate.accessNote,
    osmTag: candidate.osmTag,
    osmPhoto: candidate.photoId,
  });
  if (candidate.website) {
    params.set("osmSite", candidate.website);
  }
  return `/admin?${params.toString()}`;
}

const CATEGORIES: CategoryKey[] = [
  "all",
  "concerts",
  "stage",
  "galleries",
  "rooms",
];

export function LandingPageClient() {
  const { listings, isReady, dbError } = useListings();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryKey>("all");
  const [cityFilter, setCityFilter] = useState<string>("All cities");
  const [scheduleCity, setScheduleCity] = useState<string>("All cities");
  const [osmResults, setOsmResults] = useState<OsmVenueCandidate[]>([]);
  const [osmSearchedQuery, setOsmSearchedQuery] = useState("");
  const [isSearchingOsm, setIsSearchingOsm] = useState(false);
  const [osmError, setOsmError] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.add("js");
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px" }
    );

    const nodes = document.querySelectorAll("[data-reveal]");
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) {
        el.classList.add("is-in");
      } else {
        io.observe(el);
      }
    });

    return () => {
      io.disconnect();
    };
  }, [listings, category, cityFilter, query]);

  const cities = useMemo(() => {
    const unique = Array.from(new Set(listings.map((item) => item.city)));
    return ["All cities", ...unique];
  }, [listings]);

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (cityFilter !== "All cities" && item.city !== cityFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.venueName.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q)
      );
    });
  }, [listings, category, cityFilter, query]);

  const scheduleRows = useMemo(() => {
    return listings.filter(
      (item) => scheduleCity === "All cities" || item.city === scheduleCity
    );
  }, [listings, scheduleCity]);

  const unlistedOsmResults = useMemo(() => {
    return osmResults.filter(
      (candidate) =>
        !listings.some(
          (item) =>
            item.venueName.trim().toLowerCase() ===
              candidate.venueName.trim().toLowerCase() &&
            item.city.trim().toLowerCase() ===
              candidate.city.trim().toLowerCase()
        )
    );
  }, [osmResults, listings]);

  const heroPreviewRows = listings.slice(0, 4);

  const runOsmSearch = async (searchText: string, format: CategoryKey) => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2) {
      setOsmResults([]);
      setOsmSearchedQuery("");
      setOsmError(null);
      return;
    }

    setIsSearchingOsm(true);
    setOsmError(null);
    setOsmSearchedQuery(trimmed);
    try {
      const res = await fetch(
        `/api/osm-venues?q=${encodeURIComponent(
          trimmed
        )}&format=${encodeURIComponent(format)}`
      );
      const data = (await res.json()) as {
        venues?: OsmVenueCandidate[];
        error?: string;
      };
      if (!res.ok) {
        setOsmResults([]);
        setOsmError(data.error || "Could not search OpenStreetMap right now.");
        return;
      }
      setOsmResults(data.venues ?? []);
    } catch (err) {
      setOsmResults([]);
      setOsmError(
        err instanceof Error
          ? err.message
          : "Could not reach OpenStreetMap search."
      );
    } finally {
      setIsSearchingOsm(false);
    }
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = document.getElementById("explore");
    target?.scrollIntoView({ behavior: "smooth" });
    void runOsmSearch(query, category);
  };

  const scrollRail = (dir: -1 | 1) => {
    if (!railRef.current) return;
    railRef.current.scrollBy({ left: dir * 380, behavior: "smooth" });
  };

  return (
    <main id="main">
      {/* Section 1: Sunlit Stage Hero */}
      <section className="hero" aria-labelledby="hero-heading">
        <div className="container hero__grid">
          <div className="hero__copy">
            <h1 id="hero-heading" className="hero__head">
              Discover remarkable rooms and live nights.
            </h1>
            <p className="lead hero__lead">
              Browse concert halls, galleries, and intimate stages across{" "}
              {Math.max(1, cities.length - 1)}{" "}
              {cities.length - 1 === 1 ? "city" : "cities"}.
            </p>
            {dbError && (
              <p className="form-help" role="alert">
                Database sync notice: {dbError}
              </p>
            )}

            <form className="hero__finder" onSubmit={handleHeroSearch}>
              <div className="hero__finder-input-wrap">
                <Search
                  size={18}
                  strokeWidth={1.8}
                  className="hero__finder-icon"
                  aria-hidden="true"
                />
                <label htmlFor="hero-search" className="visually-hidden">
                  Search city, venue, or event
                </label>
                <input
                  id="hero-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city, venue, or tonight's bill"
                />
              </div>
              <button type="submit" className="btn btn--primary">
                Find rooms
              </button>
            </form>

            <div className="hero__actions">
              <a className="btn btn--clear" href="#explore">
                Browse {listings.length} listings
              </a>
              <Link className="btn btn--quiet" href="/admin">
                Open listing admin
              </Link>
            </div>
          </div>

          <div className="hero__stage">
            <RefractLightCanvas />

            <div
              className="hero-bill-panel"
              data-slot="hero-bill"
              data-kind="product"
              data-alt="Live upcoming doors schedule card"
            >
              <div className="hero-bill-panel__head">
                <h2 className="hero-bill-panel__title">Next doors open</h2>
                <span className="caption">Select any room</span>
              </div>

              <ul className="hero-bill-rows">
                {heroPreviewRows.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/venues/${item.id}`}
                      className="hero-bill-row"
                    >
                      <span className="hero-bill-row__time">
                        {item.doorsTime}
                      </span>
                      <div>
                        <span className="hero-bill-row__name">
                          {item.title}
                        </span>
                        <span className="hero-bill-row__sub">
                          {item.venueName}, {item.city}
                        </span>
                      </div>
                      <span
                        className={`status-pill ${
                          item.passStatus === "open"
                            ? "status-pill--open"
                            : "status-pill--full"
                        }`}
                      >
                        {item.passStatus === "open" ? item.passPrice : "Full"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="hero-bill-panel__foot">
                <span className="caption">Updated from Listing admin</span>
                <Link href="/admin" className="venue-card__cta">
                  Publish a listing
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Curated Venue & Event Cards Grid */}
      <section
        id="explore"
        className="section"
        aria-labelledby="explore-heading"
      >
        <div className="container">
          <div className="section-head">
            <div className="section-head__text">
              <h2 id="explore-heading">Open venues and events</h2>
              <p className="lead">
                Select any card to inspect room acoustics, seating, and passes.
              </p>
            </div>
            <Link href="/admin" className="btn btn--clear">
              Add listing in admin
            </Link>
          </div>

          <div className="filter-bar">
            <div
              className="seg-group"
              role="group"
              aria-label="Filter by room format"
            >
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="seg-btn"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="seg-group">
              <label htmlFor="city-filter" className="visually-hidden">
                Filter by city
              </label>
              <select
                id="city-filter"
                className="select-control"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isReady ? (
            <div className="clear-panel" style={{ padding: "var(--space-xl)" }}>
              <p className="lead">Loading live rooms from Firebase…</p>
            </div>
          ) : filteredListings.length > 0 ? (
            <div className="cards-grid">
              {filteredListings.map((item, idx) => (
                <VenueCard key={item.id} item={item} index={idx} />
              ))}
            </div>
          ) : (
            <div className="clear-panel" style={{ padding: "var(--space-xl)" }}>
              <p className="lead">
                No listed Utsav Hub venues or events match your current search.
              </p>
              <div
                className="hero__actions"
                style={{ marginTop: "var(--space-md)" }}
              >
                {query.trim().length >= 2 && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={isSearchingOsm}
                    onClick={() => void runOsmSearch(query, category)}
                  >
                    <Search size={16} strokeWidth={1.8} aria-hidden="true" />
                    <span>
                      {isSearchingOsm
                        ? "Searching OpenStreetMap…"
                        : `Search OpenStreetMap for "${query.trim()}"`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--clear"
                  onClick={() => {
                    setQuery("");
                    setCategory("all");
                    setCityFilter("All cities");
                    setOsmResults([]);
                    setOsmSearchedQuery("");
                    setOsmError(null);
                  }}
                >
                  Reset filters
                </button>
              </div>
            </div>
          )}

          {(isSearchingOsm ||
            osmError ||
            unlistedOsmResults.length > 0 ||
            (osmSearchedQuery && !isSearchingOsm)) && (
            <div style={{ marginTop: "var(--space-xl)" }}>
              <div
                className="section-head"
                style={{ marginBottom: "var(--space-md)" }}
              >
                <div className="section-head__text">
                  <h3>
                    {isSearchingOsm
                      ? `Searching OpenStreetMap for "${osmSearchedQuery}"…`
                      : `Also on OpenStreetMap for "${osmSearchedQuery}"`}
                  </h3>
                  <p className="caption">
                    Real venues from OpenStreetMap not listed on Utsav Hub yet.
                  </p>
                </div>
                {unlistedOsmResults.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--quiet"
                    onClick={() => {
                      setOsmResults([]);
                      setOsmSearchedQuery("");
                      setOsmError(null);
                    }}
                  >
                    Clear OSM results
                  </button>
                )}
              </div>

              {osmError ? (
                <div className="clear-panel" style={{ padding: "var(--space-md)" }}>
                  <p className="caption">{osmError}</p>
                </div>
              ) : unlistedOsmResults.length > 0 ? (
                <div className="cards-grid">
                  {unlistedOsmResults.slice(0, 6).map((candidate) => (
                    <article key={candidate.osmKey} className="venue-card">
                      <div className="venue-card__body">
                        <div className="venue-card__top">
                          <span className="venue-card__cat">
                            {CATEGORY_LABELS[candidate.category]}
                          </span>
                          <span className="status-pill status-pill--full">
                            Unlisted · OSM
                          </span>
                        </div>

                        <h4 className="venue-card__title">
                          {candidate.venueName}
                        </h4>

                        <p className="venue-card__place">
                          <MapPin
                            size={13}
                            strokeWidth={1.8}
                            aria-hidden="true"
                            style={{
                              display: "inline",
                              verticalAlign: "-2px",
                              marginRight: "4px",
                            }}
                          />
                          {candidate.address} ({candidate.city})
                        </p>

                        <p className="caption" style={{ marginTop: "var(--space-xs)" }}>
                          {candidate.accessNote} · ~{candidate.capacityCount}{" "}
                          {candidate.capacityFormat}
                        </p>

                        <div
                          className="venue-card__foot"
                          style={{ marginTop: "var(--space-md)" }}
                        >
                          <Link
                            href={buildAdminImportHref(candidate)}
                            className="venue-card__cta"
                          >
                            <Plus
                              size={14}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                            <span>List this venue</span>
                          </Link>
                          <a
                            href={candidate.osmUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="venue-card__cta"
                          >
                            <span>OSM map</span>
                            <ExternalLink
                              size={13}
                              strokeWidth={1.8}
                              aria-hidden="true"
                            />
                          </a>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : !isSearchingOsm ? (
                <div className="clear-panel" style={{ padding: "var(--space-md)" }}>
                  <p className="caption">
                    No additional unlisted venues found on OpenStreetMap for &ldquo;
                    {osmSearchedQuery}&rdquo;.
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      {/* Section 3: Interactive City Timetable */}
      <section
        id="schedule"
        className="section"
        aria-labelledby="schedule-heading"
      >
        <div className="container">
          <div className="section-head">
            <div className="section-head__text">
              <h2 id="schedule-heading">Week timetable by city</h2>
              <p className="lead">
                Door times, room capacities, and pass availability in one view.
              </p>
            </div>

            <div
              className="seg-group"
              role="group"
              aria-label="Filter timetable by city"
            >
              {cities.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="seg-btn"
                  aria-pressed={scheduleCity === c}
                  onClick={() => setScheduleCity(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <table className="schedule-table">
            <thead>
              <tr>
                <th scope="col">Doors</th>
                <th scope="col">Bill and room</th>
                <th scope="col">City</th>
                <th scope="col">Capacity</th>
                <th scope="col">Pass</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {scheduleRows.map((item) => (
                <tr key={item.id} className="schedule-row">
                  <td className="num">
                    {item.dayLabel} {item.doorsTime}
                  </td>
                  <td>
                    <Link
                      href={`/venues/${item.id}`}
                      className="schedule-row__link"
                    >
                      {item.title}
                    </Link>
                    <div className="caption">{item.venueName}</div>
                  </td>
                  <td>
                    {item.district}, {item.city}
                  </td>
                  <td className="num">{item.capacity}</td>
                  <td>
                    <span
                      className={`status-pill ${
                        item.passStatus === "open"
                          ? "status-pill--open"
                          : "status-pill--full"
                      }`}
                    >
                      {item.passStatus === "open"
                        ? `${item.passPrice} (${item.passesRemaining} left)`
                        : "First tier full"}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/venues/${item.id}`}
                      className="venue-card__cta"
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Architectural Spaces Rail */}
      <section
        id="spaces"
        className="section"
        aria-labelledby="spaces-heading"
      >
        <div className="container">
          <div className="section-head">
            <div className="section-head__text">
              <h2 id="spaces-heading">Architectural spaces</h2>
              <p className="lead">
                Concert halls, brick foundries, and daylight foyers ready for
                inspection.
              </p>
            </div>

            <div className="seg-group">
              <button
                type="button"
                className="icon-btn"
                aria-label="Scroll spaces left"
                onClick={() => scrollRail(-1)}
              >
                <ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="Scroll spaces right"
                onClick={() => scrollRail(1)}
              >
                <ChevronRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div ref={railRef} className="rail" tabIndex={0} aria-label="Spaces gallery">
          {listings.map((item) => (
            <Link
              key={item.id}
              href={`/venues/${item.id}`}
              className="rail-item"
            >
              <figure
                className="rail-item__photo"
                data-slot={`rail-${item.id}`}
                data-alt={item.image.alt}
              >
                <img
                  src={item.image.src}
                  width={item.image.width}
                  height={item.image.height}
                  alt={item.image.alt}
                  loading="lazy"
                  style={
                    item.image.objectPosition
                      ? { objectPosition: item.image.objectPosition }
                      : undefined
                  }
                />
              </figure>
              <span className="rail-item__title">{item.venueName}</span>
              <span className="rail-item__meta">
                {item.city}, {item.capacity}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 5: Host Conversion & FAQ */}
      <section
        id="host"
        className="section--band"
        aria-labelledby="host-heading"
      >
        <div className="container host-grid">
          <div className="host-cta-box">
            <h2 id="host-heading">Publish a venue or bill</h2>
            <p className="lead">
              Manage room specs, doors times, and pass allocations directly.
            </p>
            <div className="hero__actions">
              <Link href="/admin" className="btn btn--primary">
                Open listing admin
              </Link>
              <a href="#explore" className="btn btn--quiet">
                Back to top listings
              </a>
            </div>
          </div>

          <div>
            <div className="faq-list">
              {FAQ_ITEMS.map((faq) => (
                <details key={faq.q} className="faq-item">
                  <summary>
                    <span>{faq.q}</span>
                    <ChevronDown size={18} strokeWidth={1.8} aria-hidden="true" />
                  </summary>
                  <p>{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
