import { neweaGuideGrade, neweaStudyGrade } from "./neweaStudyGrade";
import { nyStudyPageHref, readNYStudyPage } from "./nyStudyPages";
import { readGuidePractice, guidePracticeHref } from "./usGuidePractice";
import { freeWastewaterDestination } from "./usWastewaterLesson";
import { nyStreamPass, nyStudyChoice } from "./nyStudyChoice";
import { nyPracticeHref, nyPracticeQuery } from "./nyGradePractice";
import { nyExamProfile, nyWaterGrade, nyWaterQuizGrade } from "./nyExamPrep";
import { editionReturn, wastewaterStudyGrade, withEditionReturn } from "./wastewaterStudyGrade";
export { wastewaterStudyGrade } from "./wastewaterStudyGrade";
import { waterPracticeForCourse, waterPracticeFromQuery, waterPracticeHref } from "./usWaterPractice";
import { wastewaterEdition, wastewaterPassHref, wastewaterProductKey, wastewaterStreamForProduct, wastewaterStudyHref, wastewaterStreams } from "./wastewaterPaths";
import { hasNovaScotiaProvince, isNovaScotiaCourseSupported } from "./novaScotiaPreparation";
import { getAllCourses, getCoursesForFamily, resolveCourseKey } from "./courseRegistry";
import { getActiveIndividualProductByKey } from "./products";
import { quebecBank } from "./quebecBanks";
import { hostnameFromAuthority, marketingRegion, siteForHostname } from "./sitePolicy";
import { usStateIdentity } from "./usStateNames";
import { isPublicUSCheckoutContext, isSharedUSBank, readUSStudyContext, withUSStudyContext } from "./usStudyContext";
import { REPLACED_US_COURSES, getReleasedUSProduct } from "./usCommercialRelease";
import { combinedUSWaterPracticeScope, dualStreamWaterState, getStateByCode, getStateBySlug, selectedUSCatalogueCourse, sharedUSCourses, US_STREAMS, usCatalogueCourses, usCourseHref, type USStateConfig } from "./usExamRouting";
import { statePracticeBank } from "./pennsylvaniaBanks";
import { municipalSelection } from "./municipalMock";

export const FUNNEL_PROVINCES = ["ON", "BC", "AB", "SK", "MB", "NS"] as const;
export type FunnelProvince = typeof FUNNEL_PROVINCES[number];

export function funnelProvince(value?: string | null): FunnelProvince | undefined {
  const code = value?.toUpperCase();
  return FUNNEL_PROVINCES.find(province => province === code);
}

/** Keep a deliberate Canadian practice choice on a shared bank when
 * visiting the US site. Use on internal study links only, never checkout. */
export function canadianPracticeHref(path: string, courseKey: string | undefined, search: string): string | undefined {
  const course = courseKey && resolveCourseKey(courseKey);
  if (!course || !course.isActive || !isSharedUSBank(course.questionBankKey) || !path.startsWith("/")) return;
  const query = new URLSearchParams(search);
  const canada = query.getAll("country").length === 1 && query.get("country") === "CA";
  const province = hasNovaScotiaProvince(query) ? "NS"
    : (!query.has("country") || canada) && query.getAll("province").length === 1
      ? funnelProvince(query.get("province")) : undefined;
  if (!province && !canada) return;
  const url = new URL(path, "https://echelon.invalid");
  if (url.origin !== "https://echelon.invalid") return;
  for (const key of ["province", "country", "state"]) url.searchParams.delete(key);
  if (province) url.searchParams.set("province", province);
  else url.searchParams.set("country", "CA");
  return url.pathname + url.search + url.hash;
}

/** Carry the selected practice pool. A combined course can also have an
 * explicit distribution choice, independent of its treatment default. */
export function practiceHref(path: string, courseKey: string | undefined, search: string) {
  return canadianPracticeHref(path, courseKey, search)
    ?? distributionPracticeHref(path, courseKey, search)
    ?? withUSStudyContext(path, courseKey, search);
}

export function distributionPracticeHref(path: string, courseKey: string | undefined, search: string) {
  const state = courseKey && dualStreamWaterState(courseKey);
  if (!courseKey || !state || !path.startsWith("/")
    || !matchesDistributionSelection(courseKey, new URLSearchParams(search))) return;
  const url = new URL(path, "https://echelon.invalid");
  const course = resolveCourseKey(courseKey);
  if (!course?.isActive || url.origin !== "https://echelon.invalid"
    || ![course.quizPath, course.mockExamPath, "/quick-10", "/dashboard"].includes(url.pathname)
    || ["stream", "country", "state", "province"].some(key => url.searchParams.has(key))
    || !matchesCourseSelection(courseKey, url.searchParams)) return;
  url.searchParams.set("country", "US");
  url.searchParams.set("state", state);
  url.searchParams.set("stream", "water-distribution");
  return url.pathname + url.search + url.hash;
}

function productProvince(productKey: string, province?: string | null): FunnelProvince {
  const requested = funnelProvince(province);
  if (requested === "NS") return requested;
  // Dedicated US courses are not provincial. They keep the shared non-Ontario
  // default purely so existing links stay well formed; the US context on the
  // link is what actually identifies them.
  return productKey.startsWith("wpi-") || productKey.startsWith("us-")
    ? (requested && requested !== "ON" ? requested : "BC")
    : "ON";
}

/**
 * The US catalogue with one released course selected: the single address for a
 * US course pass, used by every pricing link and by a cancelled checkout.
 *
 * The browsing state is kept when that state's catalogue lists the course, so
 * the learner returns to what they were looking at. Otherwise the course's own
 * state is used when it has exactly one, and a multi-state course is shown in
 * the shared catalogue. The result is always a page that lists the course, so
 * the selection can never fall through to a different one.
 */
export function usCoursePassHref(productKey: string, search = ""): string | null {
  const params = new URLSearchParams(search);
  if (hasNovaScotiaProvince(params)) return null;
  const wastewater = wastewaterStreamForProduct(productKey);
  if (wastewater) {
    const state = params.getAll("state").length === 1 ? params.get("state") ?? undefined : undefined;
    const selection = params.has("editionGrade") ? editionReturn(params) : editionReturn(params, { study: wastewater });
    const pass = withEditionReturn(wastewaterPassHref(wastewater, state), selection);
    if (wastewater !== "collection") return pass;
    // Study URLs carry the stream in the path. Never replace a conflicting selection.
    if (!params.has("stream")) params.set("stream", "wastewater-collection");
    const grade = neweaStudyGrade(state, params);
    return grade ? pass.replace("#course-prices", "&grade=" + grade + "#course-prices") : pass;
  }
  if (!getReleasedUSProduct(productKey)) return null;
  const course = resolveCourseKey(productKey);
  if (!course?.isActive) return null;
  const stream = combinedUSWaterPracticeScope(productKey) && new URLSearchParams(search).get("stream") === "water-distribution"
    ? "water-distribution" : course.track;
  const lists = (state?: USStateConfig) => usCatalogueCourses(state, stream).some(item => item.courseKey === productKey);
  const local = !params.has("country") && waterPracticeForCourse(params.get("state"), productKey);
  const browsing = params.getAll("state").length === 1 && params.getAll("country").length <= 1
    ? getStateByCode(local ? local.state : readUSStudyContext(search).state?.code) : undefined;
  const own = getStateByCode(statePracticeBank(productKey)?.stateCode);
  const state = browsing && lists(browsing) ? browsing
    : own && lists(own) ? own
    : lists(undefined) ? undefined
    : null;
  if (state === null) return null;
  const query = new URLSearchParams({ country: "US" });
  if (state) query.set("state", state.code);
  query.set("stream", stream);
  query.set("usProduct", productKey);
  return `/us/courses?${query}#course-prices`;
}

/**
 * The course a pricing link asks for. Reminder, follow-up and study-plan emails
 * link with `course`, and some of those are already in inboxes.
 */
export function requestedPricingKey(params: URLSearchParams): string {
  const course = params.get("course");
  return params.get("product") ?? (course ? resolveCourseKey(course)?.productKey ?? course : "");
}

/** Only canonical individual products are accepted. Conflicting explicit jurisdictions do not select another product. */
export function readPricingSelection(search: string) {
  const params = new URLSearchParams(search);
  const key = requestedPricingKey(params);
  // /pricing has no Quebec tab. Do not select a Quebec product in another province.
  const product = quebecBank(key) ? undefined : getActiveIndividualProductByKey(key);
  const explicitProvince = hasNovaScotiaProvince(params) ? "NS" : funnelProvince(params.get("province"));
  const province = explicitProvince ?? (product ? productProvince(product.key) : params.get("tab") === "western" || readUSStudyContext(search).isUS ? "BC" : "ON");
  // A dedicated US course is only compatible with an explicit US context, so a
  // Canadian selection can never resolve to one. Canadian courses keep their
  // existing province rules unchanged.
  const compatible = product && (province !== "NS" || isNovaScotiaCourseSupported(product.key)) && (product.key.startsWith("us-")
    ? readUSStudyContext(search).isUS
    : product.key.startsWith("wpi-") ? province !== "ON" : province === "ON");
  return { province, requestedProductKey: compatible ? product.key : "" };
}

/** Undefined availability is loading, not permission to offer a catalogue product for sale. */
export function availablePricingSelection(search: string, liveKeys?: ReadonlySet<string>) {
  const selection = readPricingSelection(search);
  return { ...selection, selectedProductKey: liveKeys?.has(selection.requestedProductKey) ? selection.requestedProductKey : "" };
}

export function buildPricingHref(productKey?: string | null, province?: string | null, search = ""): string {
  // An explicit picker change can leave NS. Otherwise keep the page scope.
  if (!funnelProvince(province) && hasNovaScotiaProvince(new URLSearchParams(search))) province = "NS";
  if (productKey && quebecBank(productKey)) {
    return "/quebec#qc-certificats";
  }
  // A released US state bank is sold from its own course card. This used to
  // return the course's quiz path, which left a learner who tapped "Unlock all
  // questions" or "Pricing" on the quiz they were already taking.
  if (productKey && Object.hasOwn(REPLACED_US_COURSES, productKey)) return REPLACED_US_COURSES[productKey].page;
  if (productKey && (wastewaterStreamForProduct(productKey) || getReleasedUSProduct(productKey))) {
    if (funnelProvince(province) === "NS" || hasNovaScotiaProvince(new URLSearchParams(search))) return "/pricing?province=NS";
    return usCoursePassHref(productKey, search) ?? "/us/courses#course-prices";
  }
  const product = getActiveIndividualProductByKey(productKey ?? "");
  const params = new URLSearchParams();
  if (product && (funnelProvince(province) !== "NS" || isNovaScotiaCourseSupported(product.key))) params.set("product", product.key);
  params.set("province", product ? productProvince(product.key, province) : funnelProvince(province) ?? "ON");
  // Preserve explicit Nova Scotia scope, even when a US site or link supplies
  // a country hint. Unsupported courses must leave that picker unselected.
  if (funnelProvince(province) === "NS") return `/pricing?${params}`;
  // A direct link to a dedicated US pass has no query string to inherit.
  // Without country=US the pricing selector rejects the course as Canadian.
  const context = product?.key.startsWith("us-") && !readUSStudyContext(search).isUS ? "country=US" : search;
  const href = withUSStudyContext(`/pricing?${params}`, product?.key, context);
  return distributionPricingSelection(product?.key, new URLSearchParams(search))
    ? href + "&stream=water-distribution" : href;
}

// Only carry a stream from an explicit, unambiguous US selection. The
// destination must separately validate the course against this state.
function selectedDistribution(query: URLSearchParams) {
  return query.get("country") === "US" && query.get("stream") === "water-distribution" && !query.has("province")
    && ["state", "country", "stream"].every(key => query.getAll(key).length === 1);
}

// Texas Class D uses the individual pricing page for both streams. Only
// preserve the display filter for the same course, never a different purchase.
function distributionPricingSelection(productKey: string | null | undefined, query: URLSearchParams) {
  return productKey === "us-texas-class-d-water" && matchesDistributionSelection(productKey, query);
}

function matchesDistributionSelection(productKey: string, query: URLSearchParams) {
  return selectedDistribution(query)
    && usStateIdentity(query.get("state"))?.code === dualStreamWaterState(productKey)
    && matchesCourseSelection(productKey, query);
}

function matchesCourseSelection(productKey: string, query: URLSearchParams) {
  return ["product", "course", "usProduct"].every(key =>
    !query.has(key) || (query.getAll(key).length === 1 && query.get(key) === productKey));
}

/** On a US catalogue page the host can supply a missing country. Never
 * normalise conflicting hints into a new selection on a combined course. */
export function previewDistributionStream(query: URLSearchParams, state?: string) {
  if (!state || query.getAll("state").length !== 1 || usStateIdentity(query.get("state"))?.code !== state) return;
  const source = new URLSearchParams(query);
  if (!source.has("country")) source.set("country", "US");
  return selectedDistribution(source) ? "water-distribution" : undefined;
}

export function courseProvinceHref(path: string, productKey: string, province?: string | null, search = ""): string {
  if (quebecBank(productKey)) return path;
  if (hasNovaScotiaProvince(new URLSearchParams(search))) province = "NS";
  if (funnelProvince(province) === "NS" && !isNovaScotiaCourseSupported(productKey)) return buildPricingHref(undefined, "NS");
  const wastewater = wastewaterStreamForProduct(productKey);
  if (wastewater) {
    const url = new URL(path, "https://echelon.invalid");
    const state = wastewaterEdition(wastewater, new URLSearchParams(search).get("state"));
    if (state) url.searchParams.set("state", state.code);
    return url.pathname + url.search;
  }
  const { state } = readUSStudyContext(search);
  const query = new URLSearchParams(search);
  if (state && selectedDistribution(query) && dualStreamWaterState(productKey) === state.code) {
    const course = resolveCourseKey(productKey);
    if (course?.quizPath === path) return usCourseHref(course, "practice", state.code, "water-distribution") ?? path;
  }
  if (getReleasedUSProduct(productKey)) {
    const matches = !state || statePracticeBank(productKey)?.stateCode === state.code
      || (query.getAll("state").length === 1 && waterPracticeForCourse(state.code, productKey));
    return withUSStudyContext(path, productKey, matches ? search : "country=US");
  }
  if (!getActiveIndividualProductByKey(productKey)) return path;
  if (!province && new URLSearchParams(search).get("country") === "CA") {
    const canadian = canadianPracticeHref(path, productKey, search);
    if (canadian) return canadian;
  }
  const url = new URL(path, "https://echelon.invalid");
  url.searchParams.set("province", productProvince(productKey, province));
  return withUSStudyContext(`${url.pathname}${url.search}${url.hash}`, productKey, search);
}

/**
 * Optional study context only. State never selects a product, payment currency
 * or entitlement. Ignore stale or unrelated state hints on a returning learner.
 */
export function individualCheckoutState(productKey: string, code?: string | null) {
  if (!code || typeof code !== "string") return undefined;
  const wastewater = wastewaterStreamForProduct(productKey);
  if (wastewater) return wastewaterEdition(wastewater, code)?.code;
  const state = getStateByCode(code);
  return state && usCatalogueCourses(state).some(course => course.productKey === productKey)
    ? state.code : undefined;
}

/** Only carry a public state through guest checkout if the dated catalogue
 * lists this specific shared grade. Independent banks use their own formats. */
export function sharedWpiCheckoutState(productKey: string, code?: string | null, authority?: string) {
  if (!code || siteForHostname(hostnameFromAuthority(authority))?.region !== "US") return;
  const course = resolveCourseKey(productKey);
  if (!course?.isActive || course.productKey !== productKey || course.courseKey !== productKey
    || (course.examFamily !== "us-wpi" && course.examFamily !== "western")) return;
  return individualCheckoutState(productKey, code);
}

/** Receipt URLs are hints, never evidence of ownership. Dedicated state
 * banks already have distinct courses and need no extra state parameter. */
export function receiptState(courseKey: string, state: string | undefined, authority?: string) {
  if (!state || siteForHostname(hostnameFromAuthority(authority))?.region !== "US") return;
  const stream = wastewaterStreamForProduct(courseKey);
  if (stream) return wastewaterEdition(stream, state)?.code;
  return waterPracticeForCourse(state, courseKey)?.state ?? sharedWpiCheckoutState(courseKey, state, authority);
}

/** Append only the validated course/state pair, never the checkout or sign-in URL. */
export function billingStudySuffix(courseKey: string | undefined, state: string | undefined, authority?: string) {
  if (!courseKey || !state) return "";
  const code = receiptState(courseKey, state, authority);
  return code ? "&country=US&state=" + code + "&billingCourse=" + encodeURIComponent(courseKey) : "";
}

/** BC is also the legacy pricing picker's WPI tab. It cannot select
 * a US state on a study route or override another provincial selection. */
export function validSharedWpiCheckoutQuery(query: URLSearchParams, pathname?: string) {
  if (query.has("province") && (pathname !== "/pricing" || query.getAll("province").length !== 1
    || query.get("province") !== "BC")) return false;
  return query.getAll("state").length === 1 && /^[A-Z]{2}$/.test(query.get("state") ?? "")
    && query.getAll("country").length === 1 && query.get("country") === "US";
}

// A public guide selection is a display preference. Resolve the pass from
// the grade and stream so neither sign-in nor cancellation trusts a raw key.
function publicGuideChoice(code: string | undefined, query: URLSearchParams, statePage: boolean) {
  if (["editionGrade", "course", "product", "practice"].some(key => query.has(key))) return;
  const ny = nyStudyChoice(code, query);
  if (ny) return { stream: ny.stream, grade: ny.grade, pass: nyStreamPass(ny) };
  const grade = neweaStudyGrade(code, query, statePage ? "state-page" : "catalogue");
  if (grade) return { stream: "wastewater-collection", grade, pass: wastewaterProductKey("collection") };
}

/** The server supplies a same-origin public page. Restore only the validated
 * display hint on the exact pass selected independently by checkout. */
export function checkoutEditionReturn(href: string, source: URL | undefined) {
  if (!source || !isPublicUSCheckoutContext(source) || source.searchParams.has("practice")) return href;
  const slug = /^\/us\/states\/([a-z-]+)\/?$/.exec(source.pathname)?.[1];
  const state = slug && getStateBySlug(slug);
  if (!state && !/^\/us\/courses\/?$/.test(source.pathname)) return href;
  const query = source.searchParams;
  if (!query.has("grade")) {
    return withEditionReturn(href, editionReturn(query, { slugState: state ? state.code : undefined }));
  }
  const code = state ? state.code : query.get("state") ?? undefined;
  const choice = publicGuideChoice(code, query, !!state);
  if (!choice) return href;
  const target = new URL(href, "https://echelon.invalid");
  if (target.origin !== "https://echelon.invalid" || target.pathname !== "/us/courses"
      || target.searchParams.get("state") !== code || target.searchParams.get("stream") !== choice.stream
      || target.searchParams.get("usProduct") !== choice.pass) return href;
  target.searchParams.set("grade", choice.grade);
  return target.pathname + target.search + target.hash;
}

/** Same-origin referrer preserves the province without adding an untrusted checkout redirect input. */
export function individualCheckoutCancelPath(productKey: string, referrer: string | undefined, appBaseUrl: string): string {
  if (quebecBank(productKey)) return resolveCourseKey(productKey)!.quizPath;
  let province: FunnelProvince | undefined;
  let studySearch = "";
  let editionSource: URL | undefined;
  let usSite = false;
  try {
    const app = new URL(appBaseUrl);
    usSite = siteForHostname(app.hostname)?.region === "US";
    if (referrer) {
      const url = new URL(referrer);
      if (url.origin === app.origin) {
        usSite = marketingRegion(app.hostname, url.pathname) === "US";
        province = hasNovaScotiaProvince(url.searchParams) ? "NS" : funnelProvince(url.searchParams.get("province"));
        // A course card on /us/states/:slug need not have a state query.
        // As on that page, the path wins over a stale query parameter.
        const slug = /^\/us\/states\/([a-z-]+)\/?$/.exec(url.pathname)?.[1];
        const state = slug && getStateBySlug(slug);
        // Validate guide choices before normalizing the slug. Only a public
        // catalogue or state page may restore them on the final pass card.
        editionSource = new URL(url);
        url.searchParams.delete("editionGrade");
        url.searchParams.delete("grade");
        if (state) url.searchParams.set("state", state.code);
        const context = url.searchParams;
        if (siteForHostname(app.hostname)?.region === "US" && context.get("state")?.toUpperCase() === "MO"
          && sharedUSCourses().some(course => course.productKey === productKey)) {
          if (!context.has("country") && !context.has("province")) context.set("country", "US");
          if (!validSharedWpiCheckoutQuery(context, url.pathname) || !individualCheckoutState(productKey, "MO")) context.delete("state");
        }
        studySearch = url.search;
      }
    }
  } catch { /* No valid referrer: use the product's jurisdiction, never another product. */ }
  // Some browsers omit Referer. A shared WPI buyer on our US site should
  // still return to the same US price card, without guessing a state.
  if (usSite && !province) {
    const context = new URLSearchParams(studySearch);
    if (!context.has("country")) context.set("country", "US");
    // A shared course has no home state. Drop a mismatched state instead
    // of presenting a different jurisdiction as an approved course match.
    if (context.has("state") && sharedUSCourses().some(course => course.productKey === productKey)
        && !individualCheckoutState(productKey, context.get("state"))) context.delete("state");
    studySearch = context.toString();
  }
  return checkoutEditionReturn(buildPricingHref(productKey, province, studySearch), editionSource);
}

/** Reading a water lesson uses a fragment. Its practice quiz uses a query instead. */
export function waterLessonAnchor(hash: string) {
  return /^#water-unit-[1-4]$/.test(hash) ? hash : "";
}

/** Do not carry credentials, personal identifiers, nested redirects or auth actions into a sign-in continuation. */
export function safeCurrentDestination(destination: string): string {
  if (!destination.startsWith("/") || destination.startsWith("//") || /[\\\s\u0000-\u001f:]/.test(destination)) return "/dashboard";
  let url: URL;
  try { url = new URL(destination, "https://echelon.invalid"); } catch { return "/dashboard"; }
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(url.pathname) || /\/(?:api|account|login|logout|auth|magic|token|invite|preview|purchase-success|unsubscribe)(?:\/|$)/i.test(url.pathname)) return "/dashboard";
  // A pass may have a grade or an edition return hint, never both.
  // Discard both before a specialized route can normalize just one.
  if (url.searchParams.has("grade") && url.searchParams.has("editionGrade")) {
    url.searchParams.delete("grade");
    url.searchParams.delete("editionGrade");
  }
  const params = new URLSearchParams();
  const wastewater = wastewaterStreams.find(stream => url.pathname === wastewaterStudyHref(stream));
  if (wastewater) {
    const query = url.searchParams;
    const edition = query.getAll("state").length === 1 && wastewaterEdition(wastewater, query.get("state"));
    if (edition) params.set("state", edition.code);
    const tab = query.get("tab");
    if (tab && query.getAll("tab").length === 1 && ["practice", "mock", "flashcards", "games", "notes", "home"].includes(tab)) params.set("tab", tab);
    if (edition && query.getAll("grade").length === 1) {
      const grade = wastewaterStudyGrade(edition, query.get("grade"));
      if (grade) params.set("grade", grade);
    }
    return url.pathname + (params.size ? "?" + params : "");
  }
  const slug = /^\/us\/states\/([a-z-]+)\/?$/.exec(url.pathname)?.[1];
  const statePage = slug && getStateBySlug(slug);
  if (statePage) {
    const choice = publicGuideChoice(statePage.code, url.searchParams, true);
    if (choice) {
      params.set("stream", choice.stream);
      params.set("grade", choice.grade);
      if (url.searchParams.has("usProduct")) params.set("usProduct", choice.pass);
      return url.pathname + "?" + params;
    }
    const selection = editionReturn(url.searchParams, { slugState: statePage.code });
    if (selection) {
      params.set("stream", "wastewater-" + selection.stream);
      params.set("editionGrade", selection.grade);
      if (url.searchParams.has("usProduct")) params.set("usProduct", wastewaterProductKey(selection.stream));
      return url.pathname + "?" + params;
    }
  }
  // The state picker also works without country=US. Rebuild the selection from
  // the same catalogue as the destination page, never an arbitrary product ID.
  if (url.pathname === "/us/courses" || url.pathname === "/us/courses/") {
    const query = url.searchParams;
    if (hasNovaScotiaProvince(query)) return "/pricing?province=NS";
    const practice = nyPracticeQuery(query);
    if (practice) return nyPracticeHref(practice.selection, practice.sample ? "sample" : "course");
    const reading = readNYStudyPage(query);
    if (reading) return nyStudyPageHref(reading.selection, reading.activity, {
      section: query.has("section") ? Number(query.get("section")) : undefined,
      from: query.get("from") === "course" ? "course" : undefined,
    });
    const water = waterPracticeFromQuery(query);
    if (water) {
      const unit = readGuidePractice(url.search);
      if (unit) return guidePracticeHref(url.search, unit);
      const anchor = query.has("practice") ? "" : waterLessonAnchor(url.hash);
      return waterPracticeHref(water) + anchor;
    }
    const wastewaterGuide = freeWastewaterDestination(query);
    if (wastewaterGuide) return wastewaterGuide;
    const state = getStateByCode(query.get("state"));
    const stream = US_STREAMS.find(item => item.key === query.get("stream"))?.key;
    if (query.get("country") === "US") params.set("country", "US");
    if (state) params.set("state", state.code);
    if (stream) params.set("stream", stream);
    const validFilters = (!query.has("state") || state !== undefined) && (!query.has("stream") || stream !== undefined);
    const product = query.get("usProduct");
    if (product && validFilters && ["state", "stream", "usProduct"].every(key => query.getAll(key).length <= 1)) {
      const selected = selectedUSCatalogueCourse(usCatalogueCourses(state, stream), product);
      const pass = wastewaterStreamForProduct(product);
      if (pass && stream === "wastewater-" + pass && (!state || wastewaterEdition(pass, state.code))) params.set("usProduct", product);
      else if (selected) params.set("usProduct", selected.courseKey);
    }
    if (state?.code === "NY" && stream && !query.has("province") && !query.has("lesson")
        && ["state", "stream", "grade"].every(key => query.getAll(key).length === 1)) {
      const grade = nyExamProfile(stream, query.get("grade"))?.grade ?? nyWaterGrade(stream, query.get("grade"));
      if (grade) params.set("grade", grade);
    } else {
      const guide = new URLSearchParams(query);
      if (state && guide.getAll("state").length === 1) guide.set("state", state.code);
      const grade = neweaGuideGrade(state?.code, guide);
      if (grade && readGuidePractice(url.search) === 1) return guidePracticeHref(guide.toString());
      if (grade && neweaStudyGrade(state?.code, guide)) params.set("grade", grade);
    }
    const selection = editionReturn(query);
    if (selection) params.set("editionGrade", selection.grade);
    const hash = url.hash === "#course-prices" || url.hash === "#courses" ? url.hash : "";
    return `${url.pathname}${params.size ? `?${params}` : ""}${hash}`;
  }
  for (const key of ["course", "product", "province", "mode", "tab", "track", "panel"] as const) {
    const value = url.searchParams.get(key);
    if (!value || !/^[a-zA-Z0-9-]+$/.test(value)) continue;
    if (key === "product" && !getActiveIndividualProductByKey(value)) continue;
    if (key === "course" && resolveCourseKey(value)?.courseKey !== value) continue;
    if (key === "province" && !funnelProvince(value)) continue;
    if (key === "panel" && !["notes", "tutor"].includes(value)) continue;
    params.set(key, value);
  }
  // A review belongs to the signed learner. Never carry free-form topic
  // text through login. Re-read due work on the registered course dashboard.
  const query = url.searchParams;
  const [review] = query.getAll("revision");
  let resumePlan: string | undefined;
  if (query.getAll("revision").length === 1 && query.getAll("mode").length <= 1) {
    const course = getAllCourses().find(item => item.isActive && item.quizPath === url.pathname);
    if (course && course.track !== "construction-electrician") {
      if (review === "mock" && query.get("mode") === "missed") params.set("revision", "mock");
      if (review === "fresh" && (!query.has("mode") || query.get("mode") === "standard")
        && query.getAll("topic").length === 1 && query.get("topic")?.trim()) {
        resumePlan = course.courseKey;
      }
    }
  }
  if (hasNovaScotiaProvince(url.searchParams)) {
    params.set("province", "NS");
  } else if (url.searchParams.get("country") === "US") {
    params.set("country", "US");
    const state = usStateIdentity(url.searchParams.get("state"));
    if (state) params.set("state", state.code);
    if (state && selectedDistribution(url.searchParams)) {
      // Rebuild the display filter from this state's registered quiz or
      // detail page. Never use a product hint to identify the current page.
      const match = getCoursesForFamily("us-state").some(course =>
        (course.quizPath === url.pathname || `/courses/${course.courseKey}` === url.pathname)
        && dualStreamWaterState(course.courseKey) === state.code);
      const pricing = url.pathname === "/pricing" && distributionPricingSelection(params.get("product"), query);
      if (match || pricing) params.set("stream", "water-distribution");
    }
    if (state?.code === "NY") {
      for (const stream of ["water-treatment", "water-distribution"] as const) {
        if (url.pathname !== resolveCourseKey("ny-" + stream)?.quizPath) continue;
        const grade = nyWaterQuizGrade(stream, url.searchParams);
        if (grade) params.set("grade", grade);
      }
    }
  }
  // A shared quiz defaults to the host market. Retain an explicit Canadian
  // selection even when no province was given. Do not apply it to checkout.
  if (!params.has("province") && query.getAll("country").length === 1 && query.get("country") === "CA") {
    const selected = url.pathname === "/dashboard" && query.getAll("course").length === 1
      ? resolveCourseKey(params.get("course") ?? "")
      : getAllCourses().find(item => item.quizPath === url.pathname || item.flashcardPath === url.pathname
        || "/courses/" + item.courseKey + "/interactive" === url.pathname);
    if (selected?.isActive && isSharedUSBank(selected.questionBankKey)) params.set("country", "CA");
  }
  if (resumePlan) {
    const plan = new URLSearchParams({ course: resumePlan });
    if (hasNovaScotiaProvince(query)) plan.set("province", "NS");
    else if (params.get("country") === "CA") plan.set("country", "CA");
    else if (params.has("country") && query.getAll("country").length === 1) {
      plan.set("country", "US");
      if (query.getAll("state").length === 1 && params.has("state")) plan.set("state", params.get("state")!);
    } else if (params.has("province") && query.getAll("province").length === 1) {
      plan.set("province", params.get("province")!);
    }
    return "/dashboard?" + plan;
  }
  // Resolve the registered route, including dedicated mock pages outside
  // /us/mock/:courseKey. A grade never carries over to a quiz or a different form.
  if (url.searchParams.has("grade") && !url.searchParams.getAll("mode").includes("extended")) {
    const mock = getCoursesForFamily("us-state").find(course => course.mockExamPath === url.pathname);
    const grade = mock && municipalSelection(mock.courseKey, url.searchParams);
    if (grade && grade !== "invalid") params.set("grade", grade);
  }
  if (url.pathname === "/dashboard" && params.has("course")) {
    const result = dashboardExamResult(url.searchParams);
    if (result) params.set("examResult", result);
  }
  return `${url.pathname}${params.size ? `?${params}` : ""}${url.hash === "#courses" ? url.hash : ""}`;
}

/** A follow-up link can preselect an answer only for one explicit, active course. */
export function dashboardExamResult(query: URLSearchParams): "passed" | "failed" | undefined {
  const results = query.getAll("examResult");
  if (results.length !== 1 || (results[0] !== "passed" && results[0] !== "failed")) return;
  const keys = query.getAll("course");
  if (keys.length !== 1) return;
  const course = resolveCourseKey(keys[0]);
  if (course?.isActive && course.courseKey === keys[0]) return results[0];
}

export function signInHref(destination: string): string {
  return `/account?next=${encodeURIComponent(safeCurrentDestination(destination))}`;
}

export function courseCatalogueHref(isUS: boolean): string {
  return isUS ? "/us/courses" : "/#courses";
}
