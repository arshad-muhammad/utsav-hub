export type CategoryKey = "all" | "concerts" | "stage" | "galleries" | "rooms";
export type WindowKey = "tonight" | "weekend" | "week";
export type PassStatus = "open" | "sold-out";
export type CapacityFormat = "standing" | "seated" | "timed" | "mixed";
export type EnquiryMode = "attend" | "book";
export type EnquiryKind = "hold" | "waitlist" | "hire";
export type EnquiryStatus = "pending" | "confirmed" | "declined";

export interface LibraryPhoto {
  id: string;
  label: string;
  src: string;
  width: number;
  height: number;
  alt: string;
  objectPosition?: string;
  creditAuthor: string;
  creditLicense: string;
  creditUrl: string;
}

export const PHOTO_LIBRARY: LibraryPhoto[] = [
  {
    id: "timber-foyer",
    label: "Timber Skylight Hall",
    src: "/images/venues/jinan-grand-theater-20150520-rm-170343-1920.jpg",
    width: 1920,
    height: 1440,
    alt: "Theatre foyer with timber-ribbed walls rising to a long skylight",
    creditAuthor: "Ermell",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Jinan_Grand_Theater-20150520-RM-170343.jpg",
  },
  {
    id: "brick-gallery",
    label: "Brick Foundry Gallery",
    src: "/images/venues/pinacoteca-de-sao-paulo-6-1920.jpg",
    width: 1920,
    height: 1280,
    alt: "Gallery with brick walls, hanging glass lamps and rocking chairs on a rug",
    creditAuthor: "Wilfredor",
    creditLicense: "CC0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Pinacoteca_de_S%C3%A3o_Paulo_6.jpg",
  },
  {
    id: "opera-stage",
    label: "Tiered Lyric Auditorium",
    src: "/images/venues/la-fenice-opera-house-from-the-stage-1920.jpg",
    width: 1920,
    height: 1526,
    alt: "Opera house auditorium from the stage with tiered boxes and seats",
    creditAuthor: "Pietro Tessarin",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:La_Fenice_Opera_House_from_the_stage.jpg",
  },
  {
    id: "glass-atrium",
    label: "Glass Lattice Atrium",
    src: "/images/venues/shenzhen-concert-hall-foyer-20110101-rm-231522-1920.jpg",
    width: 1920,
    height: 2560,
    alt: "Concert hall foyer with a glass lattice wall and timber columns",
    creditAuthor: "Ermell",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Shenzhen_Concert_Hall_Foyer-20110101-RM-231522.jpg",
  },
  {
    id: "white-gallery",
    label: "Daylight Art Room",
    src: "/images/venues/christchurch-art-gallery-interior-002-1920.jpg",
    width: 1920,
    height: 1281,
    alt: "Gallery room with grey walls, framed paintings and a bench on timber floor",
    creditAuthor: "Sgerbic",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Christchurch_art_gallery_interior_002.jpg",
  },
  {
    id: "stage-circles",
    label: "Black-Box Dance Stage",
    src: "/images/venues/783-3-3-dancers-performing-on-stage-v-p-1920.jpg",
    width: 1920,
    height: 1280,
    alt: "Dancers silhouetted against stage light circles",
    creditAuthor: "Virtual-Pano",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:783_3_(%2B_3)_dancers_performing_on_stage_V-P.jpg",
  },
  {
    id: "curved-hall",
    label: "Coastal Shell Hall",
    src: "/images/venues/auditorio-de-tenerife-santa-cruz-de-tenerife-espana-2012-12--1920.jpg",
    width: 1920,
    height: 1135,
    alt: "White curved concert hall roof lit beside the sea",
    creditAuthor: "Diego Delso",
    creditLicense: "CC BY-SA 3.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Auditorio_de_Tenerife,_Santa_Cruz_de_Tenerife,_Espa%C3%B1a,_2012-12-15,_DD_24.jpg",
  },
  {
    id: "photo-wing",
    label: "Minimal Photo Wing",
    src: "/images/venues/001-2011-10-02-einsamkeit-1920.jpg",
    width: 1920,
    height: 1162,
    alt: "White gallery room with framed photographs and a lone visitor",
    objectPosition: "8% 75%",
    creditAuthor: "Friedrich Haag",
    creditLicense: "CC BY-SA 4.0",
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:001_2011_10_02_Einsamkeit.jpg",
  },
];

export interface VenueEvent {
  id: string;
  slot: string;
  title: string;
  venueName: string;
  district: string;
  city: string;
  category: Exclude<CategoryKey, "all">;
  window: WindowKey;
  dayLabel: string;
  doorsTime: string;
  setTime: string;
  capacityCount: number;
  capacityFormat: CapacityFormat;
  capacity: string;
  passesRemaining: number;
  priceAmount: number;
  currencySymbol: string;
  passPrice: string;
  passStatus: PassStatus;
  passNote: string;
  featured?: boolean;
  createdAt?: number;
  roomSpecs: {
    acoustics: string;
    seating: string;
    access: string;
  };
  summary: string;
  image: {
    src: string;
    width: number;
    height: number;
    alt: string;
    objectPosition?: string;
    creditAuthor: string;
    creditLicense: string;
    creditUrl: string;
  };
}

export interface BookingEnquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  venueName: string;
  mode: EnquiryMode;
  kind: EnquiryKind;
  passCount: number | null;
  totalPriceLabel: string;
  guestName: string;
  guestEmail: string;
  notes: string;
  status: EnquiryStatus;
  inventoryAdjusted: boolean;
  createdAt: number;
}

export function formatPassPrice(
  priceAmount: number,
  currencySymbol: string
): string {
  const safeAmount = Math.max(0, Math.round(priceAmount));
  if (safeAmount === 0) return "Free";
  return `${currencySymbol}${safeAmount.toLocaleString("en-US")}`;
}

export function formatCapacity(
  capacityCount: number,
  capacityFormat: CapacityFormat
): string {
  const safeCount = Math.max(1, Math.round(capacityCount));
  return `${safeCount.toLocaleString("en-US")} ${capacityFormat}`;
}

export function computePassState(
  capacityCount: number,
  passesRemaining: number
): {
  capacityCount: number;
  passesRemaining: number;
  passStatus: PassStatus;
  passNote: string;
} {
  const safeCap = Math.max(1, Math.round(capacityCount));
  const safeRemaining = Math.min(safeCap, Math.max(0, Math.round(passesRemaining)));
  const passStatus: PassStatus = safeRemaining > 0 ? "open" : "sold-out";
  const passNote =
    safeRemaining > 0
      ? `${safeRemaining} of ${safeCap} passes open`
      : "First allocation full";
  return {
    capacityCount: safeCap,
    passesRemaining: safeRemaining,
    passStatus,
    passNote,
  };
}

export const CATEGORY_LABELS: Record<CategoryKey, string> = {
  all: "All formats",
  concerts: "Concerts",
  stage: "Stage",
  galleries: "Galleries",
  rooms: "Foyers",
};

export const WINDOW_LABELS: Record<WindowKey, string> = {
  tonight: "Tonight",
  weekend: "This weekend",
  week: "This week",
};

export const CAPACITY_FORMATS: CapacityFormat[] = [
  "standing",
  "seated",
  "timed",
  "mixed",
];

export const CURRENCY_OPTIONS = ["£", "€", "$", "¥", "₹"] as const;

export const FAQ_ITEMS = [
  {
    q: "How do admin listings go live?",
    a: "Saved venues write directly to Firebase Realtime Database and sync immediately to the directory grid, timetable, and detail page.",
  },
  {
    q: "How are pass holds and room hire requests handled?",
    a: "Pass holds atomically reserve remaining room capacity in Firebase, while room hire requests appear live in the Listing admin panel for confirmation.",
  },
  {
    q: "What specs appear on each room page?",
    a: "Acoustics, seating layout, street access, live remaining pass counts, pricing calculations, doors times, and hire request controls.",
  },
];
