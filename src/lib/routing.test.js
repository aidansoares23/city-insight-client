import { describe, it, expect } from "vitest";
import { friendlyReturnTo, loginState, safeReturnTo } from "./routing";

describe("safeReturnTo", () => {
  it("allows valid internal paths", () => {
    expect(safeReturnTo("/cities")).toBe("/cities");
    expect(safeReturnTo("/cities/portland-or")).toBe("/cities/portland-or");
    expect(safeReturnTo("/account")).toBe("/account");
    expect(safeReturnTo("/cities/portland-or/review")).toBe("/cities/portland-or/review");
  });

  it("allows paths with query strings and hashes", () => {
    expect(safeReturnTo("/cities?sort=livability_desc")).toBe("/cities?sort=livability_desc");
    expect(safeReturnTo("/cities#map")).toBe("/cities#map");
  });

  it("rejects non-string values", () => {
    expect(safeReturnTo(null)).toBe(null);
    expect(safeReturnTo(undefined)).toBe(null);
    expect(safeReturnTo(42)).toBe(null);
    expect(safeReturnTo({})).toBe(null);
  });

  it("rejects paths that do not start with /", () => {
    expect(safeReturnTo("cities")).toBe(null);
    expect(safeReturnTo("https://evil.com")).toBe(null);
    expect(safeReturnTo("relative/path")).toBe(null);
  });

  it("rejects backslash paths that browsers treat as protocol-relative", () => {
    expect(safeReturnTo("/\\evil.com")).toBe(null);
    expect(safeReturnTo("/cities\\x")).toBe(null);
  });

  it("rejects protocol-relative URLs to prevent open redirect", () => {
    expect(safeReturnTo("//evil.com")).toBe(null);
    expect(safeReturnTo("//evil.com/steal-tokens")).toBe(null);
  });
});

describe("friendlyReturnTo", () => {
  it("names pages the way the nav does", () => {
    expect(friendlyReturnTo("/account")).toBe("your account");
    expect(friendlyReturnTo("/cities")).toBe("Explore");
    expect(friendlyReturnTo("/quiz")).toBe("City Match");
    expect(friendlyReturnTo("/methodology")).toBe("How it works");
  });

  it("ignores the query string and a trailing slash", () => {
    expect(friendlyReturnTo("/cities?sort=livability_desc")).toBe("Explore");
    expect(friendlyReturnTo("/compare/")).toBe("Compare");
  });

  it("names a city, and the section when the hash is one it knows", () => {
    expect(friendlyReturnTo("/cities/redding-ca")).toBe("Redding, CA");
    expect(friendlyReturnTo("/cities/redding-ca#reviews")).toBe("reviews of Redding, CA");
    expect(friendlyReturnTo("/cities/san-luis-obispo-ca?x=1#photos")).toBe("photos of San Luis Obispo, CA");
    expect(friendlyReturnTo("/cities/redding-ca#nonsense")).toBe("Redding, CA");
  });

  it("names the review editor", () => {
    expect(friendlyReturnTo("/cities/redding-ca/review")).toBe("your review of Redding, CA");
  });

  it("never shows a raw path", () => {
    expect(friendlyReturnTo("/somewhere/odd")).toBe("where you left off");
    expect(friendlyReturnTo("")).toBe("where you left off");
    expect(friendlyReturnTo(undefined)).toBe("where you left off");
    expect(friendlyReturnTo("/cities/%E0%A4%A")).not.toContain("%");
  });
});

describe("loginState", () => {
  it("returns to the current page, query and hash included", () => {
    expect(loginState({ pathname: "/cities", search: "?sort=rent_asc", hash: "#map" })).toEqual({ returnTo: "/cities?sort=rent_asc#map" });
  });

  it("can point at a section instead", () => {
    expect(loginState({ pathname: "/cities/redding-ca", search: "", hash: "" }, { hash: "#reviews" })).toEqual({
      returnTo: "/cities/redding-ca#reviews",
    });
  });

  it("leaves the login page's own destination alone", () => {
    expect(loginState({ pathname: "/login", search: "", hash: "" })).toBeUndefined();
    expect(loginState(null)).toBeUndefined();
  });
});
