import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import ErrorBoundary from "@/components/layout/ErrorBoundary";

/** Root layout wrapper — renders the sticky navbar, a centred main content area, and an error boundary around the router outlet. */
export default function Layout() {
  const scrollRef = useRef(null);
  const { pathname } = useLocation();
  // Ask is a full-screen chat: its question box sits at the bottom, so no footer.
  const isChat = pathname === "/ask";

  // New page: start at the top, or at the #section the link points to. Pages load lazily and
  // fetch data, so wait briefly for the target to appear before scrolling to it.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) {
      scrollRef.current?.scrollTo(0, 0);
      return;
    }
    let tries = 0;
    const timer = setInterval(() => {
      const target = document.getElementById(id);
      if (target) target.scrollIntoView();
      if (target || ++tries > 40) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [pathname]);

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-white text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <Navbar />
      {/* `relative` keeps absolutely positioned content (sr-only text, chart labels) inside the
          scroll area. Without it Firefox sizes the page around them, so scrolling past the
          bottom moves the whole page, navbar included. */}
      <div ref={scrollRef} className="relative flex-1 overflow-x-hidden overflow-y-auto flex flex-col">
        <main
          id="main"
          tabIndex={-1}
          className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-6 outline-none sm:px-6 sm:pt-8 lg:px-10 flex flex-col ${isChat ? "pb-0" : "pb-4"}`}
        >
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
        {!isChat && <Footer />}
      </div>
    </div>
  );
}
