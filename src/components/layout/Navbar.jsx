import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { loginState } from "@/lib/routing";
import { usePersonal } from "@/auth/personal";
import { useAuth } from "@/auth/authContext";
import { Button } from "@/components/ui/Button.jsx";
import BrandMark from "@/components/layout/BrandMark";
import { BarTitleButton } from "@/components/layout/BarTitle";
import { useBarTitle } from "@/state/barTitle";
import { initialsFromUser } from "@/lib/format";
import { Menu, X, UserCircle, LogOut, ShieldCheck } from "lucide-react";
import { cn } from "@/utils/utils";
import { useAiStatus } from "@/hooks/useAiStatus";

const NAV_ITEMS = [
  { to: "/cities", label: "Explore" },
  { to: "/compare", label: "Compare" },
  { to: "/quiz", label: "City Match" },
  { to: "/your-city", label: "Your city" },
  { to: "/plan", label: "Plan a move", aiOnly: true },
  { to: "/ask", label: "Ask", aiOnly: true },
];

/** Closes a popover on outside pointer-down or Escape. */
function useDismiss(open, setOpen, ref) {
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen, ref]);
}

/** Desktop nav link: quiet text, a soft sky pill when active. */
function TopNavLink({ to, children }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200",
          "outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]",
          isActive ? "bg-sky-wash text-ink" : "text-slate-600 hover:text-ink",
        )
      }
    >
      {children}
    </NavLink>
  );
}

/** "2 new" next to My account when locals have answered your questions. */
function NewAnswersBadge() {
  const { unreadAnswers } = usePersonal();
  if (!unreadAnswers) return null;
  return (
    <span className="ml-auto rounded-full bg-sky-wash px-2 py-0.5 text-xs font-medium text-sky-deep">{unreadAnswers} new</span>
  );
}

/** Circular avatar button with initials + dropdown (My Account / Sign out). */
function AvatarMenu({ user, logout }) {
  const [open, setOpen] = useState(false);
  const { unreadAnswers } = usePersonal();
  const ref = useRef(null);
  const navigate = useNavigate();
  useDismiss(open, setOpen, ref);

  const itemClass =
    "flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-canvas";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadAnswers ? `Account menu, ${unreadAnswers} new ${unreadAnswers === 1 ? "answer" : "answers"}` : "Account menu"}
        aria-expanded={open}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white",
          "outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2",
          open && "ring-2 ring-sky-soft ring-offset-2",
        )}
      >
        {initialsFromUser(user)}
        {unreadAnswers > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-sky-deep ring-2 ring-white" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 min-w-[180px] overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg shadow-slate-900/5">
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              setOpen(false);
              navigate(unreadAnswers ? "/account#questions" : "/account");
            }}
          >
            <UserCircle className="h-4 w-4 text-slate-500" />
            My account
            <NewAnswersBadge />
          </button>
          {user?.isAdmin && (
            <button
              type="button"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                navigate("/admin");
              }}
            >
              <ShieldCheck className="h-4 w-4 text-slate-500" />
              Admin
            </button>
          )}
          <button
            type="button"
            className={itemClass}
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogOut className="h-4 w-4 text-slate-500" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Sticky top bar: logo, four destinations, and account controls; a simple sheet on mobile. */
export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const { ask } = useAiStatus();
  const navItems = NAV_ITEMS.filter((item) => !item.aiOnly || ask);
  const barTitle = useBarTitle();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const location = useLocation();
  const { pathname } = location;

  // Close the mobile sheet on navigation and on Escape.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    // The sheet goes inert when it closes, so bring focus back to the menu button.
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-white/85 backdrop-blur-xl max-lg:has-[#mobile-nav:not([inert])]:bg-white">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6 lg:px-10">
        {/* Scrolled down a city page, the city's name takes the wordmark's place; wide screens fit both. */}
        <div className="flex min-w-0 items-center gap-2 xl:gap-4">
          <BrandMark className="shrink-0" wordmarkClassName={barTitle ? "max-xl:hidden" : undefined} />
          <BarTitleButton className="xl:h-6 xl:rounded-none xl:border-l xl:border-line xl:pl-4 xl:text-base xl:font-medium" />
        </div>

        <nav aria-label="Main" className="ml-auto hidden shrink-0 items-center gap-1 lg:flex">
          {navItems.map(({ to, label }) => (
            <TopNavLink key={to} to={to}>
              {label}
            </TopNavLink>
          ))}
        </nav>

        <div className="hidden lg:block">
          {loading ? (
            <div className="h-9 w-9" />
          ) : user ? (
            <AvatarMenu user={user} logout={logout} />
          ) : (
            <Button asChild variant="secondary" size="sm">
              <NavLink to="/login" state={loginState(location)}>Sign in</NavLink>
            </Button>
          )}
        </div>

        <Button
          ref={toggleRef}
          variant="ghost"
          size="icon"
          className="ml-auto lg:hidden"
          type="button"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </div>

      {/* Mobile menu: a solid panel over the page */}
      <div
        id="mobile-nav"
        className={cn(
          "absolute inset-x-0 top-full overflow-x-hidden border-line bg-white lg:hidden",
          "transition-[max-height,opacity] duration-400 ease-[cubic-bezier(0.32,0.72,0,1)]",
          open
            ? "max-h-[min(28rem,calc(100dvh-4rem))] overflow-y-auto border-y opacity-100 shadow-xl shadow-slate-900/15"
            : "max-h-0 overflow-y-hidden opacity-0",
        )}
        aria-hidden={!open}
        inert={!open}
      >
        <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-col px-4 py-3">
          {navItems.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "rounded-xl px-3 py-3 text-base font-medium",
                  isActive ? "bg-sky-wash text-ink" : "text-ink hover:bg-canvas",
                )
              }
            >
              {label}
            </NavLink>
          ))}

          <div className="my-2 h-px bg-line" />

          {loading ? null : user ? (
            <>
              <NavLink to="/account" className="flex items-center rounded-xl px-3 py-3 text-base font-medium text-ink hover:bg-canvas">
                My account
                <NewAnswersBadge />
              </NavLink>
              {user.isAdmin && (
                <NavLink to="/admin" className="rounded-xl px-3 py-3 text-base font-medium text-ink hover:bg-canvas">
                  Admin
                </NavLink>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
                className="rounded-xl px-3 py-3 text-left text-base font-medium text-ink hover:bg-canvas"
              >
                Sign out
              </button>
            </>
          ) : (
            <Button asChild variant="primary" className="mt-1 w-full">
              <NavLink to="/login" state={loginState(location)}>Sign in</NavLink>
            </Button>
          )}
        </nav>
      </div>
      {/* Dims the page behind the open mobile menu; a tap closes it. Rendered into <body>
          because the header's backdrop blur would trap a fixed layer inside the bar. */}
      {createPortal(
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className={cn(
            "fixed inset-0 z-[45] bg-ink/40 transition-opacity duration-300 motion-reduce:transition-none lg:hidden",
            open ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />,
        document.body,
      )}
    </header>
  );
}
