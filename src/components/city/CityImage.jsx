import { useState } from "react";
import { getCityPhoto } from "@/lib/city-photos";
import CityArt from "@/components/city/CityArt";
import { cn } from "@/utils/utils";

/**
 * A city's lead photo, or its <CityArt> skyline when there is no photo
 * (or the photo fails to load). Fills its parent; the parent sets the size.
 *
 * @param {"small"|"large"} size - which photo to load: 640px wide, or 1600px (1000px on phones)
 */
export default function CityImage({ slug, name, size = "small", className, eager = false }) {
  const photo = getCityPhoto(slug);
  const [failed, setFailed] = useState(false);

  if (!photo || failed) {
    return <CityArt slug={slug} className={className} />;
  }

  const image = (
    <img
      src={size === "large" ? photo.src : photo.small}
      alt={name ? `${name}` : ""}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager && size === "large" ? "high" : undefined}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("h-full w-full object-cover", className)}
    />
  );
  if (size !== "large") return image;

  // <picture>, not srcSet widths: a phone's sharp screen would make the browser pick 1600px anyway.
  return (
    <picture className="contents">
      <source media="(max-width: 639px)" srcSet={photo.medium} />
      {image}
    </picture>
  );
}

/**
 * One-line photo credit (required by CC BY / BY-SA): the given `credit`, or the city's lead photo credit.
 * Renders nothing without one.
 */
export function PhotoCredit({ slug, credit, className }) {
  const c = credit ?? getCityPhoto(slug)?.credit;
  if (!c) return null;
  const { artist, license, licenseUrl, source } = c;

  return (
    <p className={cn("text-[11px] leading-snug text-slate-500", className)}>
      Photo:{" "}
      <a href={source} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
        {artist}
      </a>
      {" · "}
      {licenseUrl ? (
        <a href={licenseUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
          {license}
        </a>
      ) : (
        license
      )}
    </p>
  );
}
