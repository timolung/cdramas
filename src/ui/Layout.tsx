import { NavLink, Outlet } from "react-router-dom";

const navItems = [
  { to: "/", label: "Home", end: true },
  { to: "/continue", label: "Continue" },
];

export function Layout() {
  return (
    <div className="mx-auto flex min-h-full max-w-5xl flex-col">
      <header className="sticky top-0 z-40 flex h-[var(--header-h)] items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur">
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
      <main className="flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
