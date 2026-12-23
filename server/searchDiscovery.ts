import type { Express } from "express";
import { regionalRobots } from "../shared/sitePolicy";
import { buildDynamicSitemap } from "./blogSsr";
import { publicDocumentHost } from "./publicDocumentHost";

export function registerSearchDiscovery(app: Express) {
  app.get("/sitemap.xml", async (req, res) => {
    res.vary("X-Original-Host").vary("X-Forwarded-Host").set("Cache-Control", "no-store");
    try {
      const xml = await buildDynamicSitemap(publicDocumentHost(req));
      res.type("application/xml").send(xml);
    } catch (err) {
      console.error("[sitemap] error:", err);
      res.status(500).send("Internal server error");
    }
  });

  app.get("/robots.txt", (req, res) => {
    res
      .vary("X-Original-Host")
      .vary("X-Forwarded-Host")
      .set("Cache-Control", "no-store")
      .type("text/plain")
      .send(regionalRobots(publicDocumentHost(req)));
  });
}
