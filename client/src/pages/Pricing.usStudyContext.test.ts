import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_PRODUCTS, PRODUCT_STUDY_PATHS, formatProductPrice } from "@shared/products";
import { buildPricingHref } from "@shared/funnelNavigation";
import { usCourseFit } from "@/components/USCourseFit";
import { matchedUSCourses, US_STATE_CONFIGS, usCatalogueCourses, sharedUSCourses } from "@shared/usExamRouting";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { SiteLanguageProvider } from "@/lib/siteLanguage";

const state = vi.hoisted(() => ({ search: "", geoUS: false, ready: true, products: [] as { key: string; questionCount: number }[] }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useSearch: () => state.search,
  useLocation: () => ["/pricing", vi.fn()],
}));
vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, { get: (_target, namespace) => new Proxy({}, { get: (_target, procedure) => ({
    useQuery: () => namespace === "stripe" && procedure === "getCommercialAvailability"
      ? { data: state.ready ? { products: state.products } : undefined, isLoading: !state.ready, isError: false }
      : namespace === "stripe" && procedure === "checkAccess"
      ? { data: { hasAccess: false }, isLoading: false, isError: false }
      : { data: undefined, isLoading: false },
    useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  }) }) }),
}));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false }) }));
vi.mock("@/hooks/useGeoRegion", () => ({ useGeoRegion: () => ({ isUS: state.geoUS, region: "ca" }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/lib/marketingAnalytics", () => ({ getMarketingAttribution: () => ({ source: "direct", device: "desktop" }) }));
vi.mock("@/components/LandingNav", () => ({ default: () => null }));
vi.mock("@/components/CheckoutContactModal", () => ({ default: () => null }));
vi.mock("@/components/NotifyModal", () => ({ default: () => null }));
import Pricing from "./Pricing";

const pricingSource = readFileSync(new URL("./Pricing.tsx", import.meta.url), "utf8");
const purchaseSource = readFileSync(new URL("../components/PurchaseGate.tsx", import.meta.url), "utf8");
const quizSource = readFileSync(new URL("../components/QuizGate.tsx", import.meta.url), "utf8");
const render = () => renderToStaticMarkup(createElement(Pricing));
const setSearch = (search: string) => { state.search = search; window.location.search = `?${search}`; };

beforeEach(() => {
  state.geoUS = false; state.ready = true;
  state.products = ALL_PRODUCTS.map(product => ({ key: product.key, questionCount: 400 }));
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { pathname: "/pricing", search: "", origin: "https://echelonpass.com", host: "echelonpass.com" } });
  setSearch("product=wpi-class3-water&country=US&state=WA");
});
afterEach(() => vi.unstubAllGlobals());

describe("explicit US study context on existing individual pricing", () => {
  it("puts the alternative beside the selected New York pass without substituting the purchase", () => {
    setSearch("product=wpi-class3-water&country=US&state=NY");
    const html = render();
    expect(html).toContain("No confirmed exam match for this pass in New York.");
    expect(html).toContain('href="/us/courses?state=NY&amp;stream=water-treatment&amp;usProduct=ny-water-treatment#course-prices"');
    expect(html.indexOf("Check New York study options")).toBeLessThan(html.indexOf("Buy course pass · US$179"));
    expect(html).toContain('<option value="wpi-class3-water" selected="">');
    setSearch("product=wpi-class3-water&country=US&state=MO&state=NY");
    expect(render()).toContain('data-course-fit="unconfirmed"');
    setSearch("product=us-texas-class-d-water&country=US&state=TX");
    expect(render()).toContain('data-course-fit="local"');
    setSearch("product=us-texas-class-d-water&country=US&state=NY");
    expect(render()).toContain("No confirmed exam match for this pass in New York.");
    setSearch("product=wpi-class3-water&province=BC");
    expect(render()).not.toContain("data-course-fit");
  });

  it("scopes WPI class labels and links to the evidence for every state and stream", () => {
    const asOf = new Date("2026-12-22T00:00:00Z");
    for (const state of Object.values(US_STATE_CONFIGS)) {
      for (const course of sharedUSCourses()) {
        const match = matchedUSCourses(state, course.track, asOf).some(item => item.courseKey === course.courseKey);
        const fit = usCourseFit(course.courseKey, state.code, asOf)!;
        expect(fit.kind).toBe(match ? "standardized" : "unconfirmed");
        const link = new URL(fit.href, "https://example.org").searchParams;
        expect(link.get("state")).toBe(state.code);
        expect(link.get("stream")).toBe(course.track);
        if (link.has("usProduct")) {
          expect(usCatalogueCourses(state, course.track, asOf).map(item => item.courseKey)).toEqual([link.get("usProduct")]);
        }
      }
    }
    expect(usCourseFit("ny-water-treatment", "NY")?.kind).toBe("independent");
    expect(usCourseFit("us-ww-treatment", "NY")?.kind).toBe("independent");
    expect(usCourseFit("us-ww-treatment", "TX")?.kind).toBe("unconfirmed");
  });

  it("opens the US finder from Canadian pricing without preselecting a state or pass", () => {
    window.location.host = "echeloninstitute.ca";
    setSearch("province=ON");
    expect(render()).toContain('href="https://echelonpass.com/us/courses" referrerPolicy="no-referrer"');
    expect(render()).not.toContain('country=US&amp;state=TX');
  });
  it("keeps the selected state and stream in both US journeys without copying unrelated search parameters", () => {
    setSearch("country=US&state=WA&stream=water-treatment&token=private");
    const html = render();
    expect(html).toContain('href="/us/courses?state=WA&amp;stream=water-treatment#course-prices"');
    expect(html).toContain('href="/us/teams?state=WA&amp;stream=water-treatment"');
    expect(html).toContain("Browse Washington courses and prices");
    expect(html).not.toContain("Texas");
    expect(html).not.toContain("token=private");
  });
  it("lists matching state passes first while keeping unavailable passes unselected", () => {
    setSearch("country=US&state=TX&stream=water-treatment");
    const firstOption = render().match(/<option value="[^"]+"[^>]*>[^<]*US\$[^<]+<\/option>/)?.[0];
    expect(firstOption).toContain('value="us-texas-class-d-water"');
    expect(firstOption).toContain("US$129");
    state.products = state.products.filter(product => product.key !== "us-texas-class-d-water");
    setSearch("country=US&state=TX&stream=water-treatment&product=us-texas-class-d-water");
    const html = render();
    expect(html).not.toContain('<option value="us-texas-class-d-water"');
    expect(html).toContain("Your requested course is not currently open for purchase");
    expect(html).not.toContain("Buy course pass ·");
  });
  it.each(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"])("uses the USD price for %s, including the selected button and study links", key => {
    setSearch(`country=US&state=TX&product=${key}`);
    const html = render();
    expect(html).toMatch(new RegExp(`<option value="${key}" selected="">[^<]+US\\$129</option>`));
    expect(html).toContain("Buy course pass · US$129");
    expect(html).not.toContain("Buy course pass · CA$");
    expect(html).toContain("US dollars (USD)");
    expect(html).not.toContain("Canadian dollars (CAD)");
    expect(html).not.toContain("All prices and checkout charges");
    expect(html).not.toContain("Prices and checkout are in CAD");
    expect(html).not.toContain("It cannot be assigned through Teams");
    expect(html).toContain("Check team availability");
    expect(html).toContain("separate state-specific course");
    expect(html).toContain(`href="/${key}?country=US&amp;state=TX"`);
    expect(html).toContain(`href="/${key}-flashcards?country=US&amp;state=TX"`);
    expect(html).toContain('href="/us/courses?state=TX#course-prices"');
    expect(html).toContain('href="/us/teams?state=TX"');
    expect(html).not.toContain("Build a team plan");
  });

  it.each(["echelonpass.com", "www.echelonpass.com"])("defaults the US host %s to its catalogue while respecting Canadian links", host => {
    window.location.host = host;
    setSearch("");
    expect(render()).toContain("US exam preparation");
    setSearch("state=TX&product=us-texas-class-d-water");
    expect(render()).toContain("Buy course pass · US$129");
    setSearch("product=wpi-class3-water&state=WA");
    const html = render();
    expect(html).toContain("Your state: Washington");
    expect(html).toContain("Buy course pass · US$179");
    expect(html).toContain('href="/wpi-class3-water?country=US&amp;state=WA"');
    for (const query of ["province=ON", "province=BC&product=wpi-class3-water", "product=class1-water"]) {
      setSearch(query);
      const canadian = render();
      expect(canadian).toContain("Select Your Province");
      expect(canadian).not.toContain("Buy course pass · US$129");
    }
  });

  it("uses the selected US price and billing currency in French", () => {
    setSearch("country=US&state=TX&product=us-texas-class-d-water");
    const html = renderToStaticMarkup(createElement(SiteLanguageProvider, {initial: "fr", children: createElement(Pricing)}));
    expect(html).toContain("Acheter le cours · US$129");
    expect(html).toContain("dollars américains (USD)");
    expect(html).not.toContain("dollars canadiens (CAD)");
    expect(html).not.toContain("Tous les prix et les frais");
  });

  it("does not apply a remembered provincial default to an explicit US request", () => {
    vi.stubGlobal("localStorage", {getItem: () => "ns"});
    setSearch("country=US&product=us-class1-water");
    expect(render()).toContain("Buy course pass · US$129");
    setSearch("country=US&province=NS&product=us-class1-water");
    expect(render()).not.toContain("Buy course pass · US$129");
  });

  it.each(US_STATE_NAMES)("uses $name as study context, never BC certification or a state course", identity => {
    setSearch(`product=wpi-class3-water&country=US&state=${identity.code}`);
    const html = render();
    expect(html).toContain("US exam preparation");
    expect(html).toContain(`Your state: ${identity.name}`);
    expect(html).toContain("standardized exam content, not for any one state");
    expect(html).toContain("Confirm your local exam, stream, class, edition, and eligibility");
    expect(html).toContain("Choosing a state does not confirm that a course fits your exam");
    expect(html).not.toContain("Canadian dollars (CAD)");
    for (const label of ["Select Your Province", "British Columbia", "EOCP", "BC / AB / SK / MB", "Canada-specific", "Prices in USD"]) expect(html).not.toContain(label);
    expect(html).toContain('<option value="wpi-class3-water" selected="">');
    expect(html).toContain(`href="${PRODUCT_STUDY_PATHS["wpi-class3-water"].quizPath}?country=US&amp;state=${identity.code}"`);
    expect(html).toContain(`href="/wpi-class3-water-flashcards?country=US&amp;state=${identity.code}"`);
    expect(html).toContain("US$179");
    expect(html).toContain("12 months of access from successful payment");
  });

  it("lists exactly the shared US catalogue plus the separate Texas course when all banks are available", () => {
    setSearch("country=US");
    const picker = render().split('<select id="individual-course-picker"')[1].split("</select>")[0];
    const keys = Array.from(picker.matchAll(/<option value="([^"]+)"/g), match => match[1]);
    expect(keys.sort()).toEqual([...sharedUSCourses().map(course => course.courseKey), "us-texas-class-d-water"].sort());
  });

  it.each(["wpi-class1-water", "wpi-class1-water-dist"])("keeps old US links to %s unselected and preserves the Canadian pass", key => {
    window.location.host = "echelonpass.com";
    setSearch(`product=${key}&country=US&state=NY&province=BC`);
    const html = render();
    expect(html).not.toContain(`<option value="${key}"`);
    expect(html).toContain('<option value="" selected="">');
    expect(html).not.toContain("Buy course pass ·");
    const href = html.match(/href="(https:\/\/echeloninstitute\.ca\/pricing\?product=[^"]+)"/)?.[1];
    expect(href).toBe(`https://echeloninstitute.ca/pricing?product=${key}&amp;province=BC`);
    const destination = new URL(href!.replaceAll("&amp;", "&"));
    window.location.host = destination.host;
    setSearch(destination.search.slice(1));
    const canadian = render();
    expect(canadian).toMatch(new RegExp(`<option value="${key}" selected="">[^<]+CA\\$149</option>`));
    expect(canadian).toContain("Get WPI Class I");
    expect(canadian).toContain(`href="/${key}?province=BC"`);
    expect(canadian).not.toContain("Your state: New York");
    expect(canadian).not.toContain("View this WPI pass on our Canadian site");
  });

  it("offers no Canadian recovery link for unknown, unavailable or loading courses", () => {
    setSearch("country=US&product=wpi-unknown");
    expect(render()).not.toContain("View this WPI pass on our Canadian site");
    setSearch("country=US&product=wpi-class1-water");
    state.ready = false;
    expect(render()).not.toContain("View this WPI pass on our Canadian site");
    state.ready = true;
    state.products = [{ key: "us-class1-water", questionCount: 400 }];
    const html = render();
    expect(html).not.toContain("View this WPI pass on our Canadian site");
    expect(html).not.toContain("Buy course pass ·");
    expect(html).toContain("Your requested course is not currently open for purchase");
  });

  it.each(ALL_PRODUCTS.filter(product => product.key.startsWith("wpi-") && !["wpi-class1-water", "wpi-class1-water-dist"].includes(product.key)))("retains shared $key and shows its USD tier without Canadian authority labels", product => {
    setSearch(`product=${product.key}&country=US&state=NY&province=BC`);
    const html = render();
    expect(html).toContain(`<option value="${product.key}" selected="">`);
    const tier = Number(product.key.match(/class([1-4])/)![1]);
    expect(html).toContain(`Buy course pass · US$${[0, 79, 129, 179, 229][tier]}`);
    expect(html).not.toContain("CA$");
    expect(html).toContain(`href="${PRODUCT_STUDY_PATHS[product.key].quizPath}?country=US&amp;state=NY"`);
    expect(html).toContain("Your state: New York");
    for (const label of ["British Columbia", "EOCP", "BC / AB / SK / MB"]) expect(html).not.toContain(label);
  });

  it.each(["XX", "DC", "Washington", ""])("never presents invalid state %s as a match", invalid => {
    setSearch(`product=wpi-class3-water&country=US&state=${invalid}`);
    const html = render();
    expect(html).toContain("State not recognized. No state exam match is confirmed");
    expect(html).toContain("No state selected");
    expect(html).toContain('href="/wpi-class3-water?country=US"');
    expect(html).not.toContain("Your state: Washington");
  });

  it("accepts optional state without asserting any local exam match", () => {
    setSearch("product=wpi-class3-water&country=US");
    const html = render();
    expect(html).toContain("No state selected");
    expect(html).not.toContain("State not recognized");
    expect(html).toContain('href="/wpi-class3-water?country=US"');
  });

  it("restores the exact products, price, and US context on reload and Back", () => {
    const history = [buildPricingHref("wpi-class3-water", "BC", state.search), buildPricingHref("wpi-class2-wastewater", "BC", state.search)];
    for (const href of [history[0], history[1], history[0]]) {
      setSearch(href.split("?")[1]);
      const product = ALL_PRODUCTS.find(item => item.key === new URLSearchParams(state.search).get("product"))!;
      const html = render();
      expect(html).toContain(`<option value="${product.key}" selected="">`);
      expect(html).toContain(product.key === "wpi-class3-water" ? "Buy course pass · US$179" : "Buy course pass · US$129");
      expect(html).not.toContain("CA$");
      expect(html).toContain("Your state: Washington");
      expect(html).toContain(`href="${PRODUCT_STUDY_PATHS[product.key].quizPath}?country=US&amp;state=WA"`);
    }
    expect(pricingSource).toContain("navigate(buildPricingHref(e.target.value, selectedProvince, searchString))");
  });

  it("keeps an unavailable requested product unselected without substituting a sale", () => {
    state.ready = false;
    expect(render()).toContain("Checking the verified question banks available for purchase");
    expect(render()).not.toContain("Buy course pass ·");
    state.ready = true;
    state.products = [{ key: "wpi-class1-water", questionCount: 400 }];
    const html = render();
    expect(html).toContain("Your requested course is not currently open for purchase");
    expect(html).not.toContain("Buy course pass ·");
  });

  it.each(["product=wpi-class3-water&province=BC", "product=wpi-class3-water&province=BC&state=WA", "product=wpi-class3-water&province=BC&country=us&state=WA", "product=class3-water&province=ON&country=US&state=WA"])("does not relabel Canadian pricing without explicit US western context: %s", search => {
    state.geoUS = true;
    setSearch(search);
    const html = render();
    expect(html).toContain("Select Your Province");
    expect(html).not.toContain("Your state: Washington");
    expect(html).not.toContain("US exam preparation");
  });

  it("forwards the study context while leaving the amount and currency to Stripe’s server integration", () => {
    expect(purchaseSource).toContain('buildPricingHref(productKey, new URLSearchParams(searchString).get("province"), searchString)');
    expect(quizSource).toContain('buildPricingHref(productKey, new URLSearchParams(searchString).get("province"), searchString)');
    expect(quizSource.match(/<Link href=\{pricingHref\}>/g)).toHaveLength(2);
    for (const source of [purchaseSource, quizSource, pricingSource.slice(pricingSource.indexOf("function CheckoutButton"), pricingSource.indexOf("function SubscriptionCheckoutButton"))]) {
      expect(source).not.toMatch(/\bcurrency\s*:/);
    }
  });
});

it("shows the local credential for the selected state and WPI class at purchase", () => {
  setSearch("product=wpi-class4-wastewater&country=US&state=VA");
  const html = render();
  expect(html).toContain("Virginia · Class 1");
  expect(html).toContain('<option value="wpi-class4-wastewater" selected="">Class 1 · ');
  setSearch("product=wpi-class4-wastewater&country=US&state=CA");
  expect(render()).not.toContain("California · Class 1");
});

describe("price list shown as soon as the page opens", () => {
  const priceList = (html: string) => html.split('class="pricing-price-list"')[1].split("</section>")[0];
  const price = (key: string) => formatProductPrice(ALL_PRODUCTS.find(product => product.key === key)!);

  it("shows every Ontario price before a course is chosen", () => {
    setSearch("province=ON");
    const html = render();
    const list = priceList(html);
    expect(list).toContain("Prices for Ontario");
    for (const key of ["oit", "class1-water", "class2-water", "class3-water", "class4-water", "wqa"]) expect(list).toContain(price(key));
    expect(list).toContain("CA$49");
    expect(list).not.toContain("US$");
    expect(list.match(/<li>/g)!.length).toBeLessThan(list.match(/<button /g)!.length);
    expect(html.indexOf('class="pricing-price-list"')).toBeLessThan(html.indexOf("Who is buying access?"));
    expect(html).toContain('<option value="" selected="">');
  });

  it("marks the chosen course and keeps the same price on its card", () => {
    setSearch("province=ON&product=class1-water");
    const html = render();
    expect(priceList(html)).toMatch(/<button type="button" aria-pressed="true">[^<]*Class 1 Water<\/button>/);
    expect(html).toContain('<option value="class1-water" selected="">');
  });

  it("lists only courses open for purchase once availability is known, and prices while it loads", () => {
    setSearch("province=ON");
    state.products = [{ key: "class1-water", questionCount: 400 }];
    const open = priceList(render());
    expect(open).toContain(price("class1-water"));
    expect(open).not.toContain(price("oit"));
    expect(open.match(/<button /g)).toHaveLength(1);
    state.ready = false;
    const loading = priceList(render());
    expect(loading).toContain(price("oit"));
    expect(loading).toContain(price("class4-water"));
    state.ready = true;
    state.products = [];
    expect(priceList(render())).toContain("No course is currently open for purchase");
  });

  it("shows US prices first, in US dollars, with the way to state courses", () => {
    setSearch("country=US&state=TX");
    const html = render();
    const list = priceList(html);
    expect(list).toContain("Prices for courses shared across states");
    expect(list).toContain("US$79");
    expect(list).toContain("US$129");
    expect(list).not.toContain("CA$");
    expect(list).toContain('href="/us/courses?state=TX#course-prices"');
    expect(html.indexOf('class="pricing-price-list"')).toBeLessThan(html.indexOf("Your state: Texas"));
  });

  const trades = (html: string) => /<nav class="pricing-trades"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? "";
  const tradeLink = (html: string, name: string) => new RegExp(`<a (?:(?!<a )[\\s\\S])*?<strong>${name}</strong>[\\s\\S]*?</a>`).exec(trades(html))?.[0] ?? "";

  it("offers the Texas electrician pass beside US water prices, and sells it on its own page", () => {
    for (const search of ["", "country=US&state=TX"]) {
      setSearch(search);
      const html = render();
      expect(tradeLink(html, "Water &amp; wastewater"), search).toContain('aria-current="true"');
      const electrician = tradeLink(html, "Electrician");
      expect(electrician).toContain('href="/courses/tx-journeyman-electrician#exam-pass"');
      expect(electrician).toContain("Texas · Journeyman · US$99");
      expect(electrician).not.toMatch(/aria-current|CA\$/);
      expect(priceList(html)).not.toMatch(/Electrician/);
      expect(html.indexOf("pricing-trades")).toBeLessThan(html.indexOf('class="pricing-price-list"'));
    }
  });

  it("does not promote the Texas electrician course to a visitor who chose another state", () => {
    setSearch("country=US&state=AL");
    const html = render();
    expect(trades(html)).toBe("");
    expect(priceList(html)).toContain("US$79");
  });

  it("keeps each Canadian trade to its own passes, in every province", () => {
    window.location.host = "echeloninstitute.ca";
    for (const province of ["ON", "BC", "AB", "SK", "MB", "NS"]) {
      setSearch(`province=${province}`);
      const water = render();
      expect(tradeLink(water, "Water &amp; wastewater"), province).toContain('aria-current="true"');
      expect(tradeLink(water, "Electrician")).toContain(`href="/pricing?product=electrician-309a&amp;province=${province}"`);
      expect(tradeLink(water, "Electrician")).toContain("Red Seal · Across Canada · CA$99");
      expect(priceList(water)).not.toContain("Electrician");
      expect(water).not.toContain('<option value="electrician-309a"');
      expect(water).toContain("Select Your Province");
      expect(water).toContain("For my team");

      setSearch(`product=electrician-309a&province=${province}`);
      const electrician = render();
      expect(tradeLink(electrician, "Electrician")).toContain('aria-current="true"');
      expect(tradeLink(electrician, "Water &amp; wastewater")).toContain(`href="/pricing?province=${province}"`);
      expect(priceList(electrician).match(/<button /g)).toHaveLength(1);
      expect(priceList(electrician)).toMatch(/CA\$99[\s\S]*aria-pressed="true">Red Seal Electrician/);
      expect(electrician).toContain('<option value="electrician-309a" selected="">');
      expect(electrician).toContain("Electrician exam preparation across Canada");
      expect(electrician).not.toMatch(/Select Your Province|For my team|Water &amp; Wastewater Operator Certification|OIT also includes/);
    }
  });

  it("never offers a trade that has no pass on sale, and never swaps in another course", () => {
    window.location.host = "echeloninstitute.ca";
    state.products = [{ key: "class1-water", questionCount: 400 }];
    setSearch("province=ON");
    expect(trades(render())).toBe("");
    setSearch("product=electrician-309a&province=ON");
    const closed = render();
    expect(priceList(closed)).toContain("No course is currently open for purchase");
    expect(priceList(closed)).not.toContain("Class 1 Water");
    // The passes still on sale stay one tap away.
    expect(tradeLink(closed, "Water &amp; wastewater")).toContain('href="/pricing?province=ON"');
    expect(tradeLink(closed, "Electrician")).toBe("");
    setSearch("country=US&state=TX");
    expect(trades(render())).toBe("");
    // While the live check loads, the catalogue prices still show.
    state.ready = false;
    expect(tradeLink(render(), "Electrician")).toContain("US$99");
  });
});
