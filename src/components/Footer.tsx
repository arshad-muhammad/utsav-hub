import Link from "next/link";
import { PHOTO_LIBRARY } from "@/data/listings";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <p className="footer-statement">
            Find the room before doors open.
          </p>

          <nav className="footer-links" aria-label="Footer navigation">
            <Link href="/#explore">Explore venues</Link>
            <Link href="/#schedule">Timetable</Link>
            <Link href="/#spaces">Spaces</Link>
            <Link href="/admin">Listing admin</Link>
          </nav>
        </div>

        <div className="footer-meta">
          <p>
            Utsav Hub live directory. Synced in real time via Firebase.
          </p>
          <p data-credits="">
            Photos:{" "}
            {PHOTO_LIBRARY.map((p, idx) => (
              <span key={p.id}>
                <a href={p.creditUrl} target="_blank" rel="noreferrer">
                  {p.creditAuthor}
                </a>
                {idx < PHOTO_LIBRARY.length - 1 ? ", " : "."}
              </span>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
