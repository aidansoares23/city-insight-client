import { Link } from "react-router-dom";
import { listPhotoCredits } from "@/lib/city-photos";
import { prettyCityFromSlug } from "@/lib/cities";

/** Credits for every city photo (CC BY / BY-SA require attribution). */
export default function PhotoCredits() {
  const credits = listPhotoCredits();
  return (
    <section id="photo-credits" aria-labelledby="photo-credits-title" className="scroll-mt-24">
      <h2 id="photo-credits-title" className="text-lg font-semibold text-ink">
        Photo credits
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        City photos come from Wikimedia Commons and Unsplash. Thank you to the photographers.
      </p>
      <ul className="mt-4 space-y-1.5 text-sm">
        {credits.map(({ slug, credits: list }) => (
          <li key={slug} className="text-slate-600">
            <Link to={`/cities/${slug}`} className="font-medium text-ink hover:underline">
              {prettyCityFromSlug(slug)}
            </Link>
            {": "}
            {list.map((credit, i) => (
              <span key={credit.source}>
                {i > 0 ? "; " : null}
                <a href={credit.source} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  {credit.artist}
                </a>
                {", "}
                {credit.licenseUrl ? (
                  <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {credit.license}
                  </a>
                ) : (
                  credit.license
                )}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
