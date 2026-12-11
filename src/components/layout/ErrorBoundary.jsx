import { Component } from "react";
import { isStaleChunkError, reloadOnceForStaleChunk } from "@/lib/staleChunk";
import { reportError } from "@/lib/errorReporting";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Backstop for vite:preloadError (main.jsx): an old tab missing a chunk from a newer deploy.
    if (isStaleChunkError(error) && reloadOnceForStaleChunk()) return;
    console.error("[ErrorBoundary]", error, info.componentStack);
    reportError(error, { source: "render" });
  }

  render() {
    if (this.state.error) {
      if (isStaleChunkError(this.state.error)) {
        // "Try again" can't help here: the lazy import keeps its failed result until a reload.
        return (
          <div className="rounded-md border border-line bg-white px-4 py-6 text-center text-sm text-slate-700">
            <p className="font-semibold text-ink">City Insight was just updated.</p>
            <p className="mt-1">Reload to get the latest version.</p>
            <button
              className="mt-4 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
          </div>
        );
      }

      if (this.props.fallback) {
        return this.props.fallback(this.state.error, () =>
          this.setState({ error: null }),
        );
      }

      return (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-6 text-center text-sm text-rose-800">
          <p className="font-semibold">Something went wrong.</p>
          <p className="mt-1 text-rose-600">{this.state.error.message}</p>
          <button
            className="mt-4 rounded-md border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
