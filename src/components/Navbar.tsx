"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Menu, X } from "lucide-react";
import { useListings } from "@/context/ListingsContext";
import { ShortlistDrawer } from "./ShortlistDrawer";

const NAV_ITEMS = [
  { href: "/#explore", label: "Explore", matchPath: "/" },
  { href: "/#schedule", label: "Schedule" },
  { href: "/#spaces", label: "Spaces" },
  { href: "/admin", label: "Listing admin", matchPath: "/admin" },
] as const;

interface NavLinksProps {
  menuOpen: boolean;
  onNavigate: () => void;
  pathname?: string | null;
}

function NavLinksMarkup({ menuOpen, onNavigate, pathname = null }: NavLinksProps) {
  return (
    <ul
      id="primary-nav-links"
      className={`nav-links${menuOpen ? " is-open" : ""}`}
    >
      {NAV_ITEMS.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={
              "matchPath" in item && pathname === item.matchPath
                ? "page"
                : undefined
            }
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NavLinksLive({ menuOpen, onNavigate }: Omit<NavLinksProps, "pathname">) {
  const pathname = usePathname();
  return (
    <NavLinksMarkup
      menuOpen={menuOpen}
      onNavigate={onNavigate}
      pathname={pathname}
    />
  );
}

export function Navbar() {
  const { shortlistedIds } = useListings();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="site-header">
        <div className="container">
          <nav className="nav-pill" aria-label="Primary navigation">
            <Link className="wordmark" href="/" aria-label="Utsav Hub home">
              <span className="wordmark__mark" aria-hidden="true" />
              <span>Utsav Hub</span>
            </Link>

            <Suspense
              fallback={
                <NavLinksMarkup
                  menuOpen={menuOpen}
                  onNavigate={() => setMenuOpen(false)}
                />
              }
            >
              <NavLinksLive
                menuOpen={menuOpen}
                onNavigate={() => setMenuOpen(false)}
              />
            </Suspense>

            <div className="nav-actions">
              <button
                type="button"
                className="nav-shortlist"
                onClick={() => setDrawerOpen(true)}
                aria-label={`Open shortlisted venues (${shortlistedIds.length})`}
              >
                <Bookmark size={16} strokeWidth={1.8} aria-hidden="true" />
                <span>Saved</span>
                <span className="nav-shortlist__count">
                  {shortlistedIds.length}
                </span>
              </button>

              <Link
                href="/admin"
                className="btn btn--primary nav-cta-link"
              >
                List a venue
              </Link>

              <button
                type="button"
                className="nav-menu-toggle"
                aria-expanded={menuOpen}
                aria-controls="primary-nav-links"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                onClick={() => setMenuOpen((prev) => !prev)}
              >
                {menuOpen ? (
                  <X size={18} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Menu size={18} strokeWidth={1.8} aria-hidden="true" />
                )}
              </button>
            </div>
          </nav>
        </div>
      </header>

      <ShortlistDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </>
  );
}
