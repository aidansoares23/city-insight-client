import { describe, expect, it } from "vitest";
import { COOKIES_BLOCKED, COOKIES_BLOCKED_MESSAGE, cookiesDisabled, signInErrorMessage } from "./signInErrors";

describe("signInErrorMessage", () => {
  it("explains blocked cookies", () => {
    expect(signInErrorMessage({ code: COOKIES_BLOCKED })).toBe(COOKIES_BLOCKED_MESSAGE);
  });

  it("falls back to a generic message", () => {
    expect(signInErrorMessage(new Error("boom"))).toBe("Sign-in failed. Please try again.");
    expect(signInErrorMessage(undefined)).toBe("Sign-in failed. Please try again.");
  });
});

describe("cookiesDisabled", () => {
  it("is true only when the browser says cookies are off", () => {
    expect(cookiesDisabled({ cookieEnabled: false })).toBe(true);
    expect(cookiesDisabled({ cookieEnabled: true })).toBe(false);
    expect(cookiesDisabled(undefined)).toBe(false);
  });
});
