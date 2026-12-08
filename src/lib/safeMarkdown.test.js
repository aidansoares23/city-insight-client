import { describe, expect, it } from "vitest";
import { SAFE_MARKDOWN, isInternalPath } from "./safeMarkdown";

describe("SAFE_MARKDOWN", () => {
  it("never renders images from AI text", () => {
    expect(SAFE_MARKDOWN.img({ src: "https://evil.example/p.gif", alt: "" })).toBeNull();
  });

  it("keeps internal links and shows outside links as plain text", () => {
    expect(SAFE_MARKDOWN.a({ href: "/cities/fresno-ca", children: "Fresno" }).props.to).toBe("/cities/fresno-ca");
    const outside = SAFE_MARKDOWN.a({ href: "https://evil.example", children: "Re-verify your login" });
    expect(outside.type).toBe("span");
    expect(outside.props.href).toBeUndefined();
  });
});

describe("isInternalPath", () => {
  it("accepts site paths only", () => {
    expect(isInternalPath("/compare")).toBe(true);
    for (const bad of ["//evil.example", "https://x.example", "javascript:alert(1)", "/\\evil.example", "", null]) {
      expect(isInternalPath(bad)).toBe(false);
    }
  });
});
