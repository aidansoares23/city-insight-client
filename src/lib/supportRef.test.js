import { describe, expect, it } from "vitest";
import { addRefToAxiosError, supportRef, withSupportRef } from "./supportRef";

describe("supportRef", () => {
  it("shortens the request id", () => {
    expect(supportRef("1a2b3c4d-5e6f-7890-abcd-ef0123456789")).toBe("ref 1a2b3c4d");
    expect(supportRef("")).toBe("");
    expect(supportRef(null)).toBe("");
  });

  it("appends the ref once", () => {
    const once = withSupportRef("Internal server error", "1a2b3c4d-xxxx");
    expect(once).toBe("Internal server error (ref 1a2b3c4d)");
    expect(withSupportRef(once, "1a2b3c4d-xxxx")).toBe(once);
    expect(withSupportRef("", "1a2b3c4d")).toBe("Something went wrong (ref 1a2b3c4d)");
    expect(withSupportRef("No id", undefined)).toBe("No id");
  });
});

describe("addRefToAxiosError", () => {
  const err = (status, requestId = "deadbeef-1234") => ({
    response: { status, data: { error: { code: "X", message: "Broke", requestId } } },
  });

  it("adds the ref to server errors", () => {
    expect(addRefToAxiosError(err(500)).response.data.error.message).toBe("Broke (ref deadbeef)");
    expect(addRefToAxiosError(err(503)).response.data.error.message).toBe("Broke (ref deadbeef)");
  });

  it("leaves client errors and errors without a response alone", () => {
    expect(addRefToAxiosError(err(400)).response.data.error.message).toBe("Broke");
    expect(addRefToAxiosError(err(500, null)).response.data.error.message).toBe("Broke");
    const network = { message: "Network Error" };
    expect(addRefToAxiosError(network)).toBe(network);
  });
});
