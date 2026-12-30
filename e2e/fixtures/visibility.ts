import type { Page } from "@playwright/test";

// Headless pages can both report visible after bringToFront(). Exercise the
// application event handlers explicitly. Real OS suspension is a staging check.
export async function simulateTabReturn(page: Page) {
  const hidden = await page.evaluate(() => {
    Object.defineProperties(document, {
      visibilityState: { value: "hidden", configurable: true },
      hidden: { value: true, configurable: true },
    });
    document.dispatchEvent(new Event("visibilitychange"));
    return document.hidden && document.visibilityState === "hidden";
  });
  if (!hidden) throw new Error("Could not simulate hidden tab");
  const visible = await page.evaluate(() => {
    Reflect.deleteProperty(document, "visibilityState");
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    return !document.hidden && document.visibilityState === "visible";
  });
  if (!visible) throw new Error("Tab did not return to foreground");
}
