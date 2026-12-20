import { describe, expect, it } from "vitest";
import { hashPin, signSessionToken, verifyPin, verifySessionToken } from "../auth";

describe("PIN hashing", () => {
  it("verifies a matching PIN and rejects mismatches", () => {
    const hash = hashPin("4829");
    expect(verifyPin("4829", hash)).toBe(true);
    expect(verifyPin(" 4829 ", hash)).toBe(true);
    expect(verifyPin("4820", hash)).toBe(false);
    expect(verifyPin("", hash)).toBe(false);
  });

  it("handles malformed stored hashes gracefully", () => {
    expect(verifyPin("1234", "invalid")).toBe(false);
    expect(verifyPin("1234", "a:not-hex")).toBe(false);
  });
});

describe("Session tokens", () => {
  it("round-trips a signed role token", () => {
    const token = signSessionToken("player_a", "session-123");
    const payload = verifySessionToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.role).toBe("player_a");
    expect(payload?.sessionId).toBe("session-123");
  });

  it("rejects tampered tokens", () => {
    const token = signSessionToken("player_b", "session-123");
    const [encoded, sig] = token.split(".");
    const tampered = `${encoded}.${sig.slice(0, -1)}${sig.endsWith("a") ? "b" : "a"}`;
    expect(verifySessionToken(tampered)).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
  });
});
