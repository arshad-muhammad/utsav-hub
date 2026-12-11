"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from "firebase/database";
import {
  computePassState,
  formatCapacity,
  formatPassPrice,
  type BookingEnquiry,
  type CapacityFormat,
  type EnquiryKind,
  type EnquiryMode,
  type EnquiryStatus,
  type VenueEvent,
} from "@/data/listings";
import { db, getFirebaseAnalytics } from "@/lib/firebase";

const VISITOR_ID_KEY = "doorlist_visitor_id";

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `visitor-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
    window.localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return "browser-default";
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function parseIntSafe(input: unknown, fallback: number): number {
  if (typeof input === "number" && Number.isFinite(input)) {
    return Math.round(input);
  }
  if (typeof input === "string") {
    const match = input.replace(/,/g, "").match(/\d+/);
    if (match) return Number.parseInt(match[0], 10);
  }
  return fallback;
}

function normalizeListingRecord(id: string, raw: Partial<VenueEvent>): VenueEvent {
  const capacityFormat: CapacityFormat =
    raw.capacityFormat === "seated" ||
    raw.capacityFormat === "timed" ||
    raw.capacityFormat === "mixed" ||
    raw.capacityFormat === "standing"
      ? raw.capacityFormat
      : "standing";

  const capacityCount = Math.max(
    1,
    parseIntSafe(raw.capacityCount ?? raw.capacity, 200)
  );
  const defaultRemaining =
    raw.passStatus === "sold-out" ? 0 : Math.min(capacityCount, 40);
  const rawRemaining =
    typeof raw.passesRemaining === "number" &&
    Number.isFinite(raw.passesRemaining)
      ? raw.passesRemaining
      : defaultRemaining;

  const passState = computePassState(capacityCount, rawRemaining);
  const priceAmount = Math.max(0, parseIntSafe(raw.priceAmount, 0));
  const currencySymbol = raw.currencySymbol ?? "£";
  const passPrice =
    raw.passPrice || formatPassPrice(priceAmount, currencySymbol);

  return {
    id: raw.id || id,
    slot: raw.slot || `space-${id}`,
    title: raw.title || "Untitled venue",
    venueName: raw.venueName || "Venue",
    district: raw.district || "Central",
    city: raw.city || "London",
    category: raw.category || "concerts",
    window: raw.window || "tonight",
    dayLabel: raw.dayLabel || "Fri",
    doorsTime: raw.doorsTime || "19:30",
    setTime: raw.setTime || "20:30",
    capacityCount: passState.capacityCount,
    capacityFormat,
    capacity: formatCapacity(passState.capacityCount, capacityFormat),
    passesRemaining: passState.passesRemaining,
    priceAmount,
    currencySymbol,
    passPrice,
    passStatus: passState.passStatus,
    passNote: passState.passNote,
    featured: Boolean(raw.featured),
    createdAt: raw.createdAt ?? 0,
    roomSpecs: {
      acoustics: raw.roomSpecs?.acoustics || "Natural acoustic hall",
      seating: raw.roomSpecs?.seating || "Mixed stalls",
      access: raw.roomSpecs?.access || "Step-free street entrance",
    },
    summary: raw.summary || "",
    image: raw.image || {
      src: "/images/venues/jinan-grand-theater-20150520-rm-170343-1920.jpg",
      width: 1920,
      height: 1440,
      alt: raw.title || "Venue room",
      creditAuthor: "Ermell",
      creditLicense: "CC BY-SA 4.0",
      creditUrl:
        "https://commons.wikimedia.org/wiki/File:Jinan_Grand_Theater-20150520-RM-170343.jpg",
    },
  };
}

function normalizeListingList(
  raw: Record<string, Partial<VenueEvent>> | null
): VenueEvent[] {
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw)
    .map(([key, val]) => normalizeListingRecord(key, val))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

function normalizeEnquiries(
  raw: Record<string, Omit<BookingEnquiry, "id">> | null
): BookingEnquiry[] {
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw)
    .map(([id, val]) => ({
      ...val,
      id,
      kind: val.kind || (val.mode === "book" ? "hire" : "hold"),
      totalPriceLabel: val.totalPriceLabel || "—",
      inventoryAdjusted: Boolean(val.inventoryAdjusted),
    }))
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export interface NewEnquiryInput {
  listingId: string;
  mode: EnquiryMode;
  passCount: number | null;
  guestName: string;
  guestEmail: string;
  notes: string;
}

interface ListingsContextValue {
  listings: VenueEvent[];
  shortlistedIds: string[];
  enquiries: BookingEnquiry[];
  isReady: boolean;
  dbError: string | null;
  addListing: (item: Omit<VenueEvent, "id" | "slot">) => Promise<VenueEvent>;
  updateListing: (id: string, patch: Partial<VenueEvent>) => Promise<void>;
  deleteListing: (id: string) => Promise<void>;
  toggleShortlist: (id: string) => Promise<void>;
  getListingById: (id: string) => VenueEvent | undefined;
  submitEnquiry: (input: NewEnquiryInput) => Promise<BookingEnquiry>;
  updateEnquiryStatus: (id: string, status: EnquiryStatus) => Promise<void>;
  deleteEnquiry: (id: string) => Promise<void>;
}

const ListingsContext = createContext<ListingsContextValue | null>(null);

export function ListingsProvider({ children }: { children: React.ReactNode }) {
  const [listings, setListings] = useState<VenueEvent[]>([]);
  const [shortlistedIds, setShortlistedIds] = useState<string[]>([]);
  const [enquiries, setEnquiries] = useState<BookingEnquiry[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const visitorIdRef = useRef<string | null>(null);

  useEffect(() => {
    void getFirebaseAnalytics();
    const currentVisitorId = getOrCreateVisitorId();
    visitorIdRef.current = currentVisitorId;

    let active = true;

    const unsubListings = onValue(
      ref(db, "listings"),
      (snapshot) => {
        if (!active) return;
        const val = snapshot.val() as Record<string, Partial<VenueEvent>> | null;
        setListings(val ? normalizeListingList(val) : []);
        setDbError(null);
        setIsReady(true);
      },
      (err) => {
        if (!active) return;
        setDbError(err.message);
        setIsReady(true);
      }
    );

    const unsubEnquiries = onValue(
      ref(db, "enquiries"),
      (snapshot) => {
        if (!active) return;
        const val = snapshot.val() as Record<
          string,
          Omit<BookingEnquiry, "id">
        > | null;
        setEnquiries(normalizeEnquiries(val));
      },
      (err) => {
        if (!active) return;
        setDbError(err.message);
      }
    );

    let unsubShortlist = () => {};
    if (currentVisitorId && currentVisitorId !== "server") {
      const shortlistRef = ref(db, `shortlists/${currentVisitorId}`);
      unsubShortlist = onValue(
        shortlistRef,
        (snapshot) => {
          if (!active) return;
          if (!snapshot.exists()) {
            setShortlistedIds([]);
            return;
          }
          const val = snapshot.val() as { ids?: string[] } | string[] | null;
          if (Array.isArray(val)) {
            setShortlistedIds(val);
          } else if (val && Array.isArray(val.ids)) {
            setShortlistedIds(val.ids);
          } else {
            setShortlistedIds([]);
          }
        },
        () => {
          if (!active) return;
          setShortlistedIds([]);
        }
      );
    }

    return () => {
      active = false;
      unsubListings();
      unsubEnquiries();
      unsubShortlist();
    };
  }, []);

  const addListing = useCallback(
    async (item: Omit<VenueEvent, "id" | "slot">): Promise<VenueEvent> => {
      const slugBase = item.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const id = `${slugBase || "venue"}-${Date.now().toString(36)}`;
      const normalized = normalizeListingRecord(id, {
        ...item,
        id,
        slot: `space-${id}`,
        createdAt: Date.now(),
      });
      const created = stripUndefined(normalized);
      await set(ref(db, `listings/${id}`), created);
      return created;
    },
    []
  );

  const updateListing = useCallback(
    async (id: string, patch: Partial<VenueEvent>): Promise<void> => {
      const existing = listings.find((entry) => entry.id === id);
      const merged = normalizeListingRecord(id, {
        ...existing,
        ...patch,
      });
      await set(ref(db, `listings/${id}`), stripUndefined(merged));
    },
    [listings]
  );

  const deleteListing = useCallback(
    async (id: string): Promise<void> => {
      await remove(ref(db, `listings/${id}`));
      const vid = visitorIdRef.current;
      if (vid && vid !== "server" && shortlistedIds.includes(id)) {
        const nextIds = shortlistedIds.filter((x) => x !== id);
        await set(ref(db, `shortlists/${vid}`), {
          ids: nextIds,
          updatedAt: Date.now(),
        });
      }
    },
    [shortlistedIds]
  );

  const toggleShortlist = useCallback(
    async (id: string): Promise<void> => {
      const nextIds = shortlistedIds.includes(id)
        ? shortlistedIds.filter((x) => x !== id)
        : [...shortlistedIds, id];
      setShortlistedIds(nextIds);
      const vid = visitorIdRef.current;
      if (vid && vid !== "server") {
        await set(ref(db, `shortlists/${vid}`), {
          ids: nextIds,
          updatedAt: Date.now(),
        });
      }
    },
    [shortlistedIds]
  );

  const getListingById = useCallback(
    (id: string) => listings.find((item) => item.id === id),
    [listings]
  );

  const restorePassesForListing = useCallback(
    async (listingId: string, count: number): Promise<void> => {
      if (count <= 0) return;
      await runTransaction(ref(db, `listings/${listingId}`), (current) => {
        if (!current) return current;
        const normalized = normalizeListingRecord(
          listingId,
          current as Partial<VenueEvent>
        );
        const passState = computePassState(
          normalized.capacityCount,
          normalized.passesRemaining + count
        );
        return stripUndefined({
          ...normalized,
          ...passState,
        });
      });
    },
    []
  );

  const submitEnquiry = useCallback(
    async (input: NewEnquiryInput): Promise<BookingEnquiry> => {
      const targetListing = listings.find((l) => l.id === input.listingId);
      if (!targetListing) {
        throw new Error("Listing no longer exists in Firebase.");
      }

      let kind: EnquiryKind = input.mode === "book" ? "hire" : "hold";
      let inventoryAdjusted = false;
      const requestedPasses =
        input.mode === "attend" ? Math.max(1, Math.round(input.passCount ?? 1)) : null;

      if (input.mode === "attend" && requestedPasses !== null) {
        const txState: {
          outcome: "held" | "waitlist" | "insufficient";
          availableCount: number;
        } = { outcome: "held", availableCount: 0 };

        await runTransaction(
          ref(db, `listings/${input.listingId}`),
          (current) => {
            if (!current) return current;
            const normalized = normalizeListingRecord(
              input.listingId,
              current as Partial<VenueEvent>
            );
            txState.availableCount = normalized.passesRemaining;

            if (normalized.passesRemaining === 0) {
              txState.outcome = "waitlist";
              return current;
            }
            if (normalized.passesRemaining < requestedPasses) {
              txState.outcome = "insufficient";
              return;
            }

            txState.outcome = "held";
            const passState = computePassState(
              normalized.capacityCount,
              normalized.passesRemaining - requestedPasses
            );
            return stripUndefined({
              ...normalized,
              ...passState,
            });
          }
        );

        if (txState.outcome === "insufficient") {
          throw new Error(
            `Only ${txState.availableCount} ${
              txState.availableCount === 1 ? "pass" : "passes"
            } remaining for this event.`
          );
        }

        if (txState.outcome === "waitlist") {
          kind = "waitlist";
          inventoryAdjusted = false;
        } else {
          kind = "hold";
          inventoryAdjusted = true;
        }
      }

      const totalPriceLabel =
        input.mode === "book"
          ? "Room hire quote"
          : requestedPasses !== null
          ? formatPassPrice(
              targetListing.priceAmount * requestedPasses,
              targetListing.currencySymbol
            )
          : targetListing.passPrice;

      const newRef = push(ref(db, "enquiries"));
      const id = newRef.key || `req-${Date.now().toString(36)}`;
      const record: Omit<BookingEnquiry, "id"> = stripUndefined({
        listingId: input.listingId,
        listingTitle: targetListing.title,
        venueName: targetListing.venueName,
        mode: input.mode,
        kind,
        passCount: requestedPasses,
        totalPriceLabel,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        notes: input.notes,
        status: "pending" as const,
        inventoryAdjusted,
        createdAt: Date.now(),
      });
      await set(newRef, record);
      return { id, ...record };
    },
    [listings]
  );

  const updateEnquiryStatus = useCallback(
    async (id: string, nextStatus: EnquiryStatus): Promise<void> => {
      const target = enquiries.find((e) => e.id === id);
      if (!target) return;

      if (
        target.inventoryAdjusted &&
        target.passCount &&
        target.status !== "declined" &&
        nextStatus === "declined"
      ) {
        await restorePassesForListing(target.listingId, target.passCount);
        await update(ref(db, `enquiries/${id}`), {
          status: nextStatus,
          inventoryAdjusted: false,
        });
        return;
      }

      if (
        !target.inventoryAdjusted &&
        target.kind === "hold" &&
        target.passCount &&
        target.status === "declined" &&
        nextStatus !== "declined"
      ) {
        let insufficient = false;
        await runTransaction(
          ref(db, `listings/${target.listingId}`),
          (current) => {
            if (!current) return current;
            const normalized = normalizeListingRecord(
              target.listingId,
              current as Partial<VenueEvent>
            );
            if (normalized.passesRemaining < (target.passCount ?? 0)) {
              insufficient = true;
              return;
            }
            const passState = computePassState(
              normalized.capacityCount,
              normalized.passesRemaining - (target.passCount ?? 0)
            );
            return stripUndefined({ ...normalized, ...passState });
          }
        );
        if (insufficient) {
          throw new Error("Not enough remaining passes to re-open this hold.");
        }
        await update(ref(db, `enquiries/${id}`), {
          status: nextStatus,
          inventoryAdjusted: true,
        });
        return;
      }

      await update(ref(db, `enquiries/${id}`), { status: nextStatus });
    },
    [enquiries, restorePassesForListing]
  );

  const deleteEnquiry = useCallback(
    async (id: string): Promise<void> => {
      const target = enquiries.find((e) => e.id === id);
      if (
        target &&
        target.inventoryAdjusted &&
        target.passCount &&
        target.status !== "declined"
      ) {
        await restorePassesForListing(target.listingId, target.passCount);
      }
      await remove(ref(db, `enquiries/${id}`));
    },
    [enquiries, restorePassesForListing]
  );

  return (
    <ListingsContext.Provider
      value={{
        listings,
        shortlistedIds,
        enquiries,
        isReady,
        dbError,
        addListing,
        updateListing,
        deleteListing,
        toggleShortlist,
        getListingById,
        submitEnquiry,
        updateEnquiryStatus,
        deleteEnquiry,
      }}
    >
      {children}
    </ListingsContext.Provider>
  );
}

export function useListings() {
  const ctx = useContext(ListingsContext);
  if (!ctx) {
    throw new Error("useListings must be used inside ListingsProvider");
  }
  return ctx;
}
