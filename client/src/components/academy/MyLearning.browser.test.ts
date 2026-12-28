import { expect, it } from "vitest";
import { fixture, origin, switchOwner } from "./academyBrowserFixture";

for (const view of ["?view=learning", ""]) {
  it(`hides previous learner records and actions during cross-tab reauthorization in ${view || "catalogue"}`, async () => {
    await fixture(view, async (page, other, rpc, context) => {
      await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
      if (view) await page.getByRole("button", { name: "Print record", exact: true }).waitFor();
      const identity = rpc.hold("ceu.identity", "b");
      await switchOwner(other, context, "b");
      await identity.reached();
      expect(await page.locator(".academy-record").count()).toBe(0);
      expect(await page.getByRole("button", { name: "Print record", exact: true }).count()).toBe(0);
      const next = rpc.hold("ceu.myLearning", "b");
      identity.release(); await next.reached();
      expect(await page.locator(".academy-record").count()).toBe(0);
      next.release();
      await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-b");
      expect(await page.locator("body").textContent()).not.toContain("PRIVATE-a");
      if (view) expect(await page.locator(".academy-transcript").textContent()).toContain("17/20");
    });
  }, 90000);
}
it("discards a late previous-owner summary after another tab replaces the session", async () => {
  await fixture("?view=learning", async (page, other, rpc, context) => {
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
    const late = rpc.hold("ceu.myLearning", "a");
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await late.reached();
    await switchOwner(other, context, "b");
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-b");
    late.release();
    await page.waitForTimeout(150);
    expect(await page.locator("body").textContent()).not.toContain("PRIVATE-a");
    expect(await page.locator(".academy-transcript").textContent()).toContain("17/20");
  });
}, 90000);
it("removes signed-in records when another tab changes to a guest", async () => {
  await fixture("?view=learning", async (page, other, rpc, context) => {
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
    await switchOwner(other, context, "guest");
    await page.getByRole("heading", { name: "Your learning record", exact: true }).waitFor();
    expect(await page.locator(".academy-record").count()).toBe(0);
    expect(await page.getByRole("button", { name: "Print record", exact: true }).count()).toBe(0);
    expect(rpc.calls.filter(c => c.path === "ceu.myLearning" && c.owner === "guest")).toHaveLength(0);
  });
}, 90000);

it.each([
  ["/about", ".echelon-brand", "/"],
  ["/teams", ".echelon-brand", "/"],
  ["/continuing-education", ".echelon-brand", "/"],
  ["/continuing-education/ceu-basic-safety", ".echelon-brand", "/"],
  ["/about", ".site-footer-brand", "/"],
  ["/us/courses", ".echelon-brand", "/us"],
  ["/us/teams", ".site-footer-brand", "/us"],
  ["/interactive-learning", ".interactive-learning__brand", "/"],
  ["/courses/oit/interactive", ".interactive-learning__brand", "/"],
  ["/quebec", ".echelon-brand", "/"],
])("returns home after clicking %s %s", async (path, selector, expected) => {
  await fixture("", async page => {
    if (path === "/teams") await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + path);
    const logo = page.locator(selector).first();
    await logo.waitFor();
    expect(await logo.getAttribute("href")).toBe(expected);
    await logo.click();
    await page.waitForURL(url => url.pathname === expected);
    expect(new URL(page.url()).pathname).toBe(expected);
    if (path === "/quebec") {
      expect(await page.evaluate(() => localStorage.getItem("echelon-site-language"))).toBe("fr");
      await page.getByRole("group", { name: "Langue du site" }).first().waitFor();
    }
  });
}, 90000);
