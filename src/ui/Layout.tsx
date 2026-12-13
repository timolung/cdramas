import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

const navItems = [
  { to: "/", label: "Home", end: true },
  { to: "/continue", label: "Continue" },
];

const IMMERSIVE_IDLE_MS = 1800;

export function Layout() {
  const location = useLocation();
  const immersive = location.pathname.startsWith("/watch/");
  const [chromeVisible, setChromeVisible] = useState(true);
  const timerRef = useRef<number | null>(null);

  const bump = useCallback(() => {
    setChromeVisible(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () => setChromeVisible(false),
      IMMERSIVE_IDLE_MS,
    );
  }, []);

  // In immersive (watch) mode the nav is floating chrome that fades out on
  // idle and comes back on mousemove. In normal mode it's always visible
  // and sticky, so no listener is needed.
  useEffect(() => {
    if (!immersive) {
      setChromeVisible(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      return;
    }
    bump();
    const onMove = () => bump();
    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("mousemove", onMove);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [immersive, bump]);

  return (
    <div
      className={
        immersive
          ? "flex min-h-full flex-col"
          : "mx-auto flex min-h-full max-w-5xl flex-col"
      }
    >
      <header
        className={
          "flex h-[var(--header-h)] items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur transition-opacity duration-[var(--duration-base)] " +
          (immersive ? "fixed inset-x-0 top-0 z-50" : "sticky top-0 z-40")
        }
        style={
          immersive
            ? {
                opacity: chromeVisible ? 1 : 0,
                pointerEvents: chromeVisible ? "auto" : "none",
              }
            : undefined
        }
      >
        <NavLink
          to="/"
          end
          className="font-display text-xl font-semibold tracking-tight"
        >
          cdramas
        </NavLink>
        <nav className="flex gap-4 text-sm text-text-muted">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                isActive ? "text-text" : "hover:text-text"
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className={immersive ? "flex-1" : "flex-1 px-4 py-6"}>
        <Outlet />
      </main>
    </div>
  );
}
