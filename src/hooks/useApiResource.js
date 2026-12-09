import { useCallback, useEffect, useState } from "react";

/**
 * Loads data when `deps` change and tracks loading/error, ignoring responses that
 * arrive after the inputs changed or the component unmounted.
 *
 *   const { data, loading, error, setData } = useApiResource(
 *     () => api.get(apiPath`/cities/${slug}/summary`).then((res) => res.data),
 *     [slug],
 *   );
 *
 * `enabled: false` skips the load and resets to `initial` (e.g. signed out).
 * `setData` updates the value locally after a mutation (value or updater function).
 */
export function useApiResource(load, deps, { enabled = true, initial = null } = {}) {
  const [state, setState] = useState({ data: initial, error: null, loading: enabled });

  useEffect(() => {
    if (!enabled) {
      setState({ data: initial, error: null, loading: false });
      return undefined;
    }
    let active = true;
    setState({ data: initial, error: null, loading: true });
    Promise.resolve()
      .then(load)
      .then(
        (data) => active && setState({ data, error: null, loading: false }),
        (error) => active && setState({ data: initial, error, loading: false }),
      );
    return () => {
      active = false;
    };
    // `load` and `initial` are recreated every render; `deps` says when to reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);

  const setData = useCallback(
    (next) =>
      setState((prev) => ({
        ...prev,
        data: typeof next === "function" ? next(prev.data) : next,
      })),
    [],
  );

  return { ...state, setData };
}
