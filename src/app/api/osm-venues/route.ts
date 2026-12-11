import https from "node:https";
import type { NextRequest } from "next/server";
import type { CapacityFormat, CategoryKey } from "@/data/listings";

export interface OsmVenueCandidate {
  osmKey: string;
  venueName: string;
  suggestedTitle: string;
  category: Exclude<CategoryKey, "all">;
  capacityFormat: CapacityFormat;
  capacityCount: number;
  city: string;
  district: string;
  address: string;
  accessNote: string;
  website?: string;
  osmUrl: string;
  osmTag: string;
  photoId: string;
}

interface NominatimPlace {
  lat: string;
  lon: string;
  display_name: string;
  boundingbox?: [string, string, string, string];
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
  };
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const REQUEST_HEADERS = {
  "User-Agent": "Doorlist-Venue-Importer/0.1 (utsav-hub)",
  Accept: "application/json",
};

function pickOverpassEndpoints(lat: number, lon: number): string[] {
  // ovp.dresel.systems serves fast regional extracts (free, no API key, requires User-Agent)
  let regional = "https://ovp.dresel.systems/api/interpreter"; // Europe default
  if (lon < -30) {
    if (lat >= 15) {
      regional = "https://ovp.dresel.systems/api-na/interpreter";
    } else if (lat >= 7) {
      regional = "https://ovp.dresel.systems/api-ca/interpreter";
    } else {
      regional = "https://ovp.dresel.systems/api-sa/interpreter";
    }
  } else if (lon > 110 && lat < -8) {
    regional = "https://ovp.dresel.systems/api-oc/interpreter";
  } else if (lon >= 35 && lat >= -5) {
    regional = "https://ovp.dresel.systems/api-as/interpreter";
  } else if (lat < 35 && lon >= -20 && lon <= 55) {
    regional = "https://ovp.dresel.systems/api-af/interpreter";
  }

  return [regional, "https://overpass-api.de/api/interpreter"];
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map<
  string,
  { expiresAt: number; payload: { city: string; venues: OsmVenueCandidate[]; source: string } }
>();

const CATEGORY_DEFAULTS: Record<
  Exclude<CategoryKey, "all">,
  {
    capacityFormat: CapacityFormat;
    capacityCount: number;
    photoId: string;
    titleSuffix: string;
  }
> = {
  concerts: {
    capacityFormat: "standing",
    capacityCount: 280,
    photoId: "timber-foyer",
    titleSuffix: "Live Session",
  },
  stage: {
    capacityFormat: "seated",
    capacityCount: 340,
    photoId: "opera-stage",
    titleSuffix: "Evening Bill",
  },
  galleries: {
    capacityFormat: "timed",
    capacityCount: 120,
    photoId: "brick-gallery",
    titleSuffix: "Late Viewing",
  },
  rooms: {
    capacityFormat: "mixed",
    capacityCount: 180,
    photoId: "glass-atrium",
    titleSuffix: "Open House",
  },
};

function clampBbox(
  bbox: [string, string, string, string] | undefined,
  lat: number,
  lon: number
): [number, number, number, number] {
  const maxSpan = 0.14;
  if (!bbox) {
    return [lat - 0.08, lon - 0.08, lat + 0.08, lon + 0.08];
  }
  const south = Number.parseFloat(bbox[0]);
  const north = Number.parseFloat(bbox[1]);
  const west = Number.parseFloat(bbox[2]);
  const east = Number.parseFloat(bbox[3]);
  if ([south, north, west, east].some((v) => !Number.isFinite(v))) {
    return [lat - 0.08, lon - 0.08, lat + 0.08, lon + 0.08];
  }
  const latSpan = Math.min(maxSpan, Math.max(0.05, (north - south) / 2));
  const lonSpan = Math.min(maxSpan, Math.max(0.05, (east - west) / 2));
  return [lat - latSpan, lon - lonSpan, lat + latSpan, lon + lonSpan];
}

function classifyOsmTags(tags: Record<string, string>): {
  category: Exclude<CategoryKey, "all">;
  osmTag: string;
} {
  const amenity = tags.amenity ?? "";
  const tourism = tags.tourism ?? "";

  if (tourism === "gallery") {
    return { category: "galleries", osmTag: "tourism=gallery" };
  }
  if (amenity === "theatre") {
    return { category: "stage", osmTag: "amenity=theatre" };
  }
  if (amenity === "arts_centre") {
    return { category: "stage", osmTag: "amenity=arts_centre" };
  }
  if (
    amenity === "music_venue" ||
    amenity === "concert_hall" ||
    amenity === "nightclub"
  ) {
    return { category: "concerts", osmTag: `amenity=${amenity}` };
  }
  return {
    category: "rooms",
    osmTag: amenity ? `amenity=${amenity}` : "venue",
  };
}

function buildOverpassQuery(
  bbox: [number, number, number, number],
  format: CategoryKey
): string {
  const [s, w, n, e] = bbox.map((v) => v.toFixed(5));
  const selectors: string[] = [];

  if (format === "all" || format === "concerts") {
    selectors.push(
      `nwr["amenity"="music_venue"]["name"](${s},${w},${n},${e});`,
      `nwr["amenity"="concert_hall"]["name"](${s},${w},${n},${e});`,
      `nwr["amenity"="nightclub"]["name"](${s},${w},${n},${e});`
    );
  }
  if (format === "all" || format === "stage") {
    selectors.push(
      `nwr["amenity"="theatre"]["name"](${s},${w},${n},${e});`,
      `nwr["amenity"="arts_centre"]["name"](${s},${w},${n},${e});`
    );
  }
  if (format === "all" || format === "galleries") {
    selectors.push(`nwr["tourism"="gallery"]["name"](${s},${w},${n},${e});`);
  }
  if (format === "all" || format === "rooms") {
    selectors.push(
      `nwr["amenity"="events_venue"]["name"](${s},${w},${n},${e});`,
      `nwr["amenity"="community_centre"]["name"](${s},${w},${n},${e});`
    );
  }

  return `[out:json][timeout:12];(\n${selectors.join("\n")}\n);out center tags 35;`;
}

function parseCapacity(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const match = raw.replace(/,/g, "").match(/\d+/);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 10000) : fallback;
}

function mapElement(
  el: OverpassElement,
  resolvedCity: string
): OsmVenueCandidate | null {
  const tags = el.tags;
  if (!tags?.name) return null;

  const { category, osmTag } = classifyOsmTags(tags);
  const defaults = CATEGORY_DEFAULTS[category];
  const district =
    tags["addr:suburb"] ||
    tags["addr:neighbourhood"] ||
    tags["addr:quarter"] ||
    tags["addr:district"] ||
    tags["addr:street"] ||
    "Central";

  const streetLine = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");
  const address = [streetLine, district, tags["addr:postcode"]]
    .filter(Boolean)
    .join(", ");

  const accessNote =
    tags.wheelchair === "yes"
      ? "Step-free access (OSM verified)"
      : tags.wheelchair === "limited"
      ? "Limited step-free access (OSM)"
      : "Confirm step-free access with venue";

  return {
    osmKey: `${el.type}-${el.id}`,
    venueName: tags.name,
    suggestedTitle: `${tags.name}: ${defaults.titleSuffix}`,
    category,
    capacityFormat: defaults.capacityFormat,
    capacityCount: parseCapacity(tags.capacity, defaults.capacityCount),
    city: tags["addr:city"] || resolvedCity,
    district,
    address: address || `${district}, ${resolvedCity}`,
    accessNote,
    website: tags.website || tags["contact:website"],
    osmUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    osmTag,
    photoId: defaults.photoId,
  };
}

function requestIpv4Json<T>(
  url: string,
  options: {
    method: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    timeoutMs: number;
  }
): Promise<{ status: number; contentType: string; data: T }> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      ...REQUEST_HEADERS,
      ...options.headers,
    };
    if (options.body !== undefined) {
      headers["Content-Length"] = String(Buffer.byteLength(options.body));
    }

    const req = https.request(
      url,
      {
        method: options.method,
        family: 4, // Avoid Node 20 undici/IPv6 stall on Windows
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          const status = res.statusCode ?? 0;
          const contentType = String(res.headers["content-type"] ?? "");
          if (status < 200 || status >= 300) {
            reject(new Error(`${url} returned HTTP ${status}`));
            return;
          }
          if (!contentType.includes("json")) {
            reject(new Error(`${url} returned non-JSON response (${contentType})`));
            return;
          }
          try {
            resolve({ status, contentType, data: JSON.parse(text) as T });
          } catch {
            reject(new Error(`${url} returned invalid JSON`));
          }
        });
      }
    );

    req.setTimeout(options.timeoutMs, () => {
      req.destroy(new Error(`Request timed out after ${options.timeoutMs}ms`));
    });
    req.on("error", reject);
    if (options.body !== undefined) {
      req.write(options.body);
    }
    req.end();
  });
}

async function queryOverpass(
  query: string,
  endpoints: string[]
): Promise<{
  elements: OverpassElement[];
  endpoint: string;
}> {
  let lastError: Error | null = null;
  for (const endpoint of endpoints) {
    try {
      const { data } = await requestIpv4Json<{ elements?: OverpassElement[] }>(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          },
          body: `data=${encodeURIComponent(query)}`,
          timeoutMs: 12000,
        }
      );
      return { elements: data.elements ?? [], endpoint };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Overpass fetch failed");
    }
  }
  throw lastError ?? new Error("All Overpass endpoints failed.");
}

export async function GET(request: NextRequest) {
  const cityInput = (request.nextUrl.searchParams.get("city") ?? "").trim();
  const formatParam = (request.nextUrl.searchParams.get("format") ?? "all") as CategoryKey;
  const format: CategoryKey = ["all", "concerts", "stage", "galleries", "rooms"].includes(
    formatParam
  )
    ? formatParam
    : "all";

  if (cityInput.length < 2) {
    return Response.json(
      { error: "Enter at least 2 characters for a city name." },
      { status: 400 }
    );
  }

  const cacheKey = `${cityInput.toLowerCase()}::${format}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return Response.json({ ...cached.payload, cached: true });
  }

  try {
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      cityInput
    )}&format=jsonv2&limit=1&addressdetails=1`;

    const { data: places } = await requestIpv4Json<NominatimPlace[]>(
      nominatimUrl,
      {
        method: "GET",
        timeoutMs: 10000,
      }
    );
    const place = places[0];
    if (!place) {
      return Response.json(
        { error: `Could not find coordinates for "${cityInput}".` },
        { status: 404 }
      );
    }

    const lat = Number.parseFloat(place.lat);
    const lon = Number.parseFloat(place.lon);
    const resolvedCity =
      place.address?.city ||
      place.address?.town ||
      place.address?.village ||
      cityInput;

    const bbox = clampBbox(place.boundingbox, lat, lon);
    const query = buildOverpassQuery(bbox, format);
    const endpoints = pickOverpassEndpoints(lat, lon);
    const { elements, endpoint } = await queryOverpass(query, endpoints);

    const seenNames = new Set<string>();
    const venues: OsmVenueCandidate[] = [];
    for (const el of elements) {
      const candidate = mapElement(el, resolvedCity);
      if (!candidate) continue;
      const dedupeKey = candidate.venueName.toLowerCase();
      if (seenNames.has(dedupeKey)) continue;
      seenNames.add(dedupeKey);
      venues.push(candidate);
      if (venues.length >= 24) break;
    }

    const payload = {
      city: resolvedCity,
      venues,
      source: endpoint,
    };
    cache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload,
    });

    return Response.json({ ...payload, cached: false });
  } catch (err) {
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to query OpenStreetMap Overpass API.",
      },
      { status: 502 }
    );
  }
}
