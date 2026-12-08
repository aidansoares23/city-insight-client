import { Link } from "react-router-dom";

/**
 * Element overrides for ReactMarkdown when the text was written by the AI (Ask answers,
 * city summaries). Resident reviews reach the model, so a review could try to talk it
 * into adding a tracking image or a phishing link. Images are never shown, and links
 * work only when they point inside City Insight; anything else is shown as plain text.
 */
export const SAFE_MARKDOWN = {
  img: () => null,
  a: ({ href, children }) =>
    isInternalPath(href) ? (
      <Link to={href} className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
        {children}
      </Link>
    ) : (
      <span>{children}</span>
    ),
};

/** A same-site path like "/cities/fresno-ca" (not "//host" or a URL with a scheme). */
export function isInternalPath(href) {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//") && !href.includes("\\");
}
