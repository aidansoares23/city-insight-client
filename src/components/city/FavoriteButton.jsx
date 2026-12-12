import { Heart } from "lucide-react";
import { Button } from "@/components/ui/Button.jsx";
import { cn } from "@/utils/utils";

/** Round icon-only button on phones, the normal labelled pill from sm up. */
const COMPACT_CLASS = "w-10 has-[>svg]:px-0 sm:w-auto sm:has-[>svg]:px-4";

/**
 * Toggle button for favoriting/unfavoriting a city.
 * `compact` drops the label below the sm breakpoint (a round icon button on phones).
 * @param {{ isFavorited: boolean, loading: boolean, onToggle: () => void, className?: string, compact?: boolean }} props
 */
export default function FavoriteButton({
  isFavorited,
  loading,
  onToggle,
  className,
  variant = "secondary",
  size = "default",
  compact = false,
}) {
  return (
    <Button
      variant={variant}
      size={size}
      onClick={onToggle}
      disabled={loading}
      aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
      className={cn(
        "group gap-2 transition-all duration-200",
        compact && COMPACT_CLASS,
        isFavorited
          ? "border-rose-300 text-rose-600 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
          : "",
        className,
      )}
    >
      <Heart
        className={cn(
          "h-4 w-4 transition-all duration-200",
          isFavorited
            ? "fill-rose-500 text-rose-500 group-hover:scale-110"
            : "fill-none group-hover:text-rose-400 group-hover:scale-110",
        )}
      />
      <span className={compact ? "hidden sm:inline" : undefined}>
        {isFavorited ? "Favorited" : "Favorite"}
      </span>
    </Button>
  );
}
