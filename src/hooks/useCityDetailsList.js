import { useEffect, useRef, useState } from "react";
import api from "@/services/api";
import { apiPath } from "@/lib/apiPath";

const EMPTY = { data: null, error: "", loading: false };
const PENDING = { data: null, error: "", loading: true };

/**
 * Details for several cities at once (the Compare slots). Returns one
 * `{ data, error, loading }` per slug, in order; empty slugs are EMPTY.
 * A city already loaded isn't fetched again when another slot changes.
 */
export function useCityDetailsList(slugs) {
  const [bySlug, setBySlug] = useState({});
  const loaded = useRef(new Set());
  const key = slugs.join(",");

  useEffect(() => {
    let active = true;
    const wanted = [...new Set(key.split(",").filter(Boolean))].filter((s) => !loaded.current.has(s));
    for (const slug of wanted) {
      setBySlug((prev) => ({ ...prev, [slug]: PENDING }));
      api.get(apiPath`/cities/${slug}/details`).then(
        (res) => {
          if (!active) return;
          loaded.current.add(slug);
          setBySlug((prev) => ({ ...prev, [slug]: { data: res.data, error: "", loading: false } }));
        },
        (err) => {
          if (!active) return;
          const error = err?.response?.status === 404 ? "City not found." : "Failed to load city.";
          setBySlug((prev) => ({ ...prev, [slug]: { data: null, error, loading: false } }));
        },
      );
    }
    return () => {
      active = false;
    };
  }, [key]);

  return slugs.map((slug) => (slug ? (bySlug[slug] ?? PENDING) : EMPTY));
}
