import type { Response } from "express";
import { decodeJwt } from "jose";
import { describe, expect, it, vi } from "vitest";

vi.mock("./env", () => ({ ENV: { cookieSecret: "session-lifetime-test-secret", isProduction: true } }));
import { issueVerifiedEmailSessionCookie, verifiedSessionMaxAge } from "./emailSession";

const DAY = 24 * 60 * 60 * 1000;

describe("how long a verified sign-in lasts", () => {
  it.each([[false, 30], [true, 1]])("manager %s stays signed in for %i day(s)", async (isManager, days) => {
    const cookie = vi.fn();
    await issueVerifiedEmailSessionCookie({ cookie } as unknown as Response, "Learner@Example.test", verifiedSessionMaxAge({ isManager }));
    const [, token, options] = cookie.mock.calls[0];
    expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", maxAge: days * DAY });
    const { exp, iat, email } = decodeJwt(token);
    expect(email).toBe("learner@example.test");
    expect(Math.abs((exp! - iat!) - days * 86_400)).toBeLessThanOrEqual(1);
  });

  it("defaults to one day wherever a caller does not choose", async () => {
    const cookie = vi.fn();
    await issueVerifiedEmailSessionCookie({ cookie } as unknown as Response, "a@example.test");
    expect(cookie.mock.calls[0][2].maxAge).toBe(DAY);
  });
});
