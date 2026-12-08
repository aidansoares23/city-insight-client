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
    <div className="h-screen overflow-hidden flex flex-col bg-white text-ink">
      <Navbar />
      <div ref={scrollRef} className="flex-1 overflow-x-hidden overflow-y-auto flex flex-col">
        <main
          className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-6 sm:px-6 sm:pt-8 lg:px-10 flex flex-col ${isChat ? "pb-0" : "pb-4"}`}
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
