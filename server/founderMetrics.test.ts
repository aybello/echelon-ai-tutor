import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { hashAnalyticsEmail } from "./analytics";
import { getDb } from "./db";
import { checkoutHash } from "./marketingDimensions";
import { founderSales, founderTrend, readFounderReport, reportingWindow } from "./founderMetrics";
import { founderRouter, reviewInput, spendInput } from "./routers/founderRouter";
import { acquisitionCosts, spendCents } from "../client/src/components/admin/FounderReport";

vi.mock("./db", () => ({getDb: vi.fn()}));
const now = new Date("2026-11-11T12:00:00Z");
const purchaseDate = new Date("2026-11-07T11:00:00Z");
const window = reportingWindow(7, now);
const email = "operator@example.test";
const payment = (id: number) => ({
  id, email, amountCAD: 12345, currency: "usd" as const, productKey: "class1-water", status: "active",
  stripeSessionId: "cs_live_sample_" + id, stripePaymentIntentId: null, purchaseRank: id,
  createdAt: purchaseDate, refundedAt: null, accessExpiresAt: null,
  referralSource: "My employer", receiptState: "NY", receiptSite: "US", province: null,
});
const event = (id: number, eventName: string) => ({
  eventName, emailHash: hashAnalyticsEmail(email), productKey: "class1-water", occurredAt: purchaseDate,
  metadata: JSON.stringify({checkoutHash: checkoutHash(payment(id).stripeSessionId),
    channel: "google", amountCents: 12345, currency: "usd", market: "CA", region: "CA-ON"}),
});
const caller = (role = "admin", address = "admin@example.test") => founderRouter.createCaller({
  user: {role, email: address, id: 7}, res: {setHeader: vi.fn()},
} as unknown as TrpcContext);

describe("admin founder reporting", () => {
  it.each([7, 30, 90])("pairs exactly %i full UTC days with the immediately preceding period", days => {
    const at = new Date("2028-01-02T12:25:30.000Z");
    const interval = reportingWindow(days,at);
    const start = +interval.start, end = +interval.end, previous = 2 * start - end;
    const rows = [previous - 1, previous, start - 1, start, end - 1, end, +at, +at + 1]
      .map((ms,i) => ({...payment(i), createdAt:new Date(ms), amountCAD:i+1}));
    const report = founderTrend(rows, interval, at);
    const {points} = report.usd;
    expect(points).toHaveLength(days);
    expect(report.usd.regions).toEqual([{region:"US-NY",orders:2,previousOrders:2}]);
    expect(report.cad.regions).toEqual([]);
    expect(report.asOf).toBe(at.toISOString());
    expect(points.map(row => row.day)).toEqual(interval.days);
    expect(points.map(row => row.previousDay)).toEqual(reportingWindow(days, interval.start).days);
    expect(points[0]).toMatchObject({orders:1,cents:4,previousOrders:1,previousCents:2});
    expect(points.at(-1)).toMatchObject({orders:1,cents:5,previousOrders:1,previousCents:3});
    expect(points.slice(1,-1).every(row => !row.orders && !row.cents && !row.previousOrders && !row.previousCents)).toBe(true);
    expect(report.usd).toMatchObject({today:13,month:18,year:18});
    expect(report.cad).toMatchObject({today:0,month:0,year:0});
    expect(report.cad.points.every(row => !row.orders && !row.cents && !row.previousOrders && !row.previousCents)).toBe(true);
    expect(JSON.stringify(report)).not.toMatch(/@|cs_live|productKey|emailHash/i);
  });

  it("keeps YTD and MTD stable across date windows and reconciles chart amounts to qualified course sales", () => {
    const at = new Date("2028-03-02T04:00:00Z");
    const valid = {...payment(1), createdAt:new Date("2028-02-29T23:59:59Z"), amountCAD:1500, stripePaymentIntentId:"pi_abc"};
    const rows = [
      valid,
      {...valid,stripeSessionId:"cs_live_duplicate"}, {...payment(2), createdAt:new Date("2028-03-01T00:00:00Z"), status:"expired"},
      {...payment(3),createdAt:new Date("2028-01-01T00:00:00Z"),currency:"cad" as const},
      {...payment(4),createdAt:new Date("2028-03-02T00:01:00Z"),currency:"cad" as const,amountCAD:10},
      {...valid,stripePaymentIntentId:"pi_disputed",status:"disputed"},
      {...valid,stripePaymentIntentId:"pi_refunded",refundedAt:at},
      {...valid,stripePaymentIntentId:"pi_test",stripeSessionId:"cs_test_demo"},
      {...valid,stripePaymentIntentId:"pi_internal",email:"test@echelon.test"},
      {...valid,stripePaymentIntentId:"pi_noncourse",productKey:"teams-annual"},
    ];
    for (const days of [7,30,90]) {
      const interval = reportingWindow(days,at);
      const report = founderTrend(rows, interval, at);
      const table = founderSales(rows, [], [], [], interval, at);
      expect(report.usd).toMatchObject({today:0,month:12345,year:13845});
      expect(report.cad).toMatchObject({today:10,month:10,year:12355});
      expect(report.usd.points.find(p => p.day === "2028-02-29")).toMatchObject({cents:1500,orders:1});
      for (const currency of ["cad","usd"] as const) {
        const channels = table.sales.filter(row => row.currency === currency);
        expect(report[currency].points.reduce((sum,p) => sum + p.cents,0)).toBe(channels.reduce((sum,row) => sum + row.sales,0));
        expect(report[currency].points.reduce((sum,p) => sum + p.orders,0)).toBe(channels.reduce((sum,row) => sum + row.orders,0));
      }
    }
  });

  it("excludes unknown, unsupported and conflicting regions without suppressing their sales", () => {
    const orders = [1,2,3,4,5].map(id => ({...payment(id),receiptState:null,receiptSite:null}));
    const regions = ["US-NY","US-BC","US-ZZ","CA-ON",null];
    const trend = founderTrend(orders, window, now, row => ({market:"US",region:regions[row.id-1]}));
    expect(trend.usd.regions).toEqual([{region:"US-NY",orders:1,previousOrders:0}]);
    expect(trend.usd.points.reduce((n,p) => n+p.orders,0)).toBe(5);
  });

  it("assigns paid attribution only to exact orders and matched, verified answers", () => {
    const answered = {id: 2, eventName: "paid_course_answered", emailHash: hashAnalyticsEmail(email), productKey: "class1-water",
      metadata: JSON.stringify({purchaseId:1}), occurredAt: new Date("2026-11-07T15:00:00Z")};
    const report = founderSales([
      payment(1),payment(2),payment(3),payment(4),{...payment(5), status:"refunded"},
      {...payment(6), amountCAD:0}, {...payment(7), stripeSessionId:"cs_test_example"},
      {...payment(8), email:"internal@echelon.test"}, {...payment(9),status:"disputed"},
      {...payment(10),createdAt:window.end}, {...payment(11),currency:"cad", receiptSite:null, receiptState:null},
    ], [answered,answered], [
      event(1,"checkout_completed"),event(1,"checkout_completed"),event(2,"checkout_completed"),
      {...event(3,"checkout_completed"),emailHash:"wrong"}, {...event(4,"checkout_completed"),productKey:"oit"},
      event(1,"checkout_started"),event(99,"checkout_started"),event(99,"checkout_started"),
      {...event(3,"checkout_started"),metadata:"{"}, event(1,"subscription_renewed"),
    ],window.days.map(day => ({day, channel:"google",currency:"usd",cents:100,version:1})), window, now);
    const google = report.sales.find(row => row.currency === "usd" && row.channel === "google")!;
    expect(google).toMatchObject({orders:2, newCustomers:1, observed:1, firstAnswers:1, sales:24690, spend:700,daysEntered:7});
    expect(acquisitionCosts(google,7)).toEqual({cac:700,costPerStart:700,roas:"35.27×"});
    expect(acquisitionCosts(google,30)).toEqual({cac:null,costPerStart:null,roas:"—"});
    expect(acquisitionCosts({...google,observed:0},7).costPerStart).toBeNull();
    expect(report.courses).toMatchObject([{market:"US",region:"US-NY",orders:4,currency:"usd"}, {market:"unknown",region:"unknown",orders:1,currency:"cad"}]);
    expect(report.referrals.employer).toBe(5);
    expect(report.subscriptions.renewals).toBe(1);
    expect(report.checkout).toEqual({matured:2,unmatched:1,missingHash:1});
    expect(JSON.stringify(report)).not.toMatch(/@|cs_live|emailHash|checkoutHash/);
  });

  it("keeps missing and conflicting attribution separate and closes delayed paid orders", () => {
    const first = event(1,"checkout_completed");
    const duplicate = {...first,metadata:JSON.stringify({...JSON.parse(first.metadata),channel:"meta"})};
    const late = {...payment(2),createdAt:window.end};
    const incompleteTeam = {...event(9,"checkout_completed"),metadata:JSON.stringify({subscriptionType:"organization",paymentStatus:"paid"})};
    const report = founderSales([payment(1),late],[],[first,duplicate,event(2,"checkout_started"),incompleteTeam],[],window,now);
    expect(report.sales.find(row => row.orders)).toMatchObject({channel:"unknown",sales:12345});
    expect(report.team).toMatchObject({invoices:1,amountUnavailable:1});
    expect(report.checkout).toMatchObject({matured:1,unmatched:0});
    expect(report.referrals).toMatchObject({eligibleOrders:1,answered:1});
    const row = {...report.sales[0],daysEntered:7,spend:100};
    expect(acquisitionCosts(row,7,1).roas).toBe("—");
    expect(acquisitionCosts(row,7,0).roas).toBe("0.00×");
  });

  it("guards both writes and reads and redacts database errors", async () => {
    const user = caller("user");
    await expect(user.report({days:7})).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(user.findResults({email})).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(user.saveSpend({} as never)).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(user.review({} as never)).rejects.toMatchObject({code:"FORBIDDEN"});
    vi.mocked(getDb).mockRejectedValueOnce(new Error("sensitive SQL bindings"));
    await expect(caller().findResults({email})).rejects.toMatchObject({message:"The reporting service is unavailable."});
  });

  it("rejects invalid spend, incomplete UTC days and unconfirmed actions", () => {
    const input = {channel:"meta",currency:"cad",entries:[{day:reportingWindow(7,new Date()).days[0],cents:0,version:0}]};
    expect(spendInput.safeParse(input).success).toBe(true);
    expect(spendInput.safeParse({...input,entries:[...input.entries,...input.entries]}).success).toBe(false);
    expect(spendInput.safeParse({...input,entries:[{...input.entries[0],day:"2999-12-01"}]}).success).toBe(false);
    expect(spendCents("0.29")).toBe(29);
    expect(spendCents("")).toBeNull();
    expect(spendCents("0.001")).toBeNaN();
    expect(spendCents("-10")).toBeNaN();
    expect(reviewInput.safeParse({outcomeId:1,revision:"a".repeat(64),lastReviewId:0,action:{decision:"verified"}}).success).toBe(false);
  });

  it("executes joins, ranks historical buyers, rejects stale edits and invalidates verification after a correction", async () => {
    const {DatabaseSync} = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
    const sqlite = new DatabaseSync(":memory:");
    const day = reportingWindow(7,new Date()).days[2];
    sqlite.exec(`
      CREATE TABLE purchases (id INTEGER PRIMARY KEY, email TEXT,productKey TEXT,amountCAD INTEGER, stripeSessionId TEXT, stripePaymentIntentId TEXT, refundedAt TEXT, accessExpiresAt TEXT, createdAt TEXT, status TEXT, province TEXT, referralSource TEXT,
        utmSource TEXT, utmMedium TEXT, utmCampaign TEXT);
      CREATE TABLE purchase_email_outbox (stripeSessionId TEXT, payload TEXT);
      CREATE TABLE product_analytics_events (id INTEGER, eventName TEXT, emailHash TEXT, occurredAt TEXT, productKey TEXT, metadata TEXT, anonymousHash TEXT);
      CREATE TABLE acquisition_spend (id INTEGER PRIMARY KEY, day TEXT, currency TEXT, channel TEXT, cents INTEGER,version INTEGER,editedBy INTEGER,editedAt TEXT, UNIQUE(day,channel,currency));
      CREATE TABLE exam_outcomes (id INTEGER PRIMARY KEY, memberEmail TEXT, courseKey TEXT, result TEXT, orgId INTEGER, readinessScoreAtOutcome INTEGER, recordedAt TEXT, examDate TEXT, readinessModelVersion TEXT, recordedBy TEXT);
      CREATE TABLE exam_outcome_reviews (id INTEGER PRIMARY KEY, outcomeId INTEGER, revision TEXT, decision TEXT, reviewedBy INTEGER, reviewedAt TEXT);
      CREATE TABLE team_flex_orders (status TEXT, managerEmail TEXT, createdAt TEXT);
      INSERT INTO purchases (id,email,productKey,amountCAD,stripeSessionId,stripePaymentIntentId,refundedAt,accessExpiresAt,createdAt,status,province,referralSource)
      VALUES (1,'OPERATOR@example.test','oit',9900,'cs_live_old',NULL,NULL,NULL,'2020-02-01 00:00:00','expired',NULL,NULL),
      (2,'operator@example.test','oit',14000,'cs_live_test',NULL,NULL,NULL,'${day} 12:00:00','active','ON',NULL),
      (5,'state@example.test','ca-water-treatment-t1',8700,'cs_live_state',NULL,NULL,NULL,'${day} 12:00:00','active',NULL,NULL);
      INSERT INTO purchase_email_outbox VALUES ('cs_live_state','{"checkoutSite":"US","checkoutState":"CA","paymentCurrency":"usd"}');
      INSERT INTO exam_outcomes VALUES (1,'operator@example.test','oit','passed',0,NULL,'${day} 12:00:00','${day} 12:00:00',NULL,'learner-self-report');
    `);
    const insertEvent = sqlite.prepare("INSERT INTO product_analytics_events VALUES (?,?,?,?,'oit',?,?)");
    const tag = {channel:"meta", metaAd:"calgary-levels"};
    const at = day + " 12:00:00";
    insertEvent.run(1, "meta_landing", null, at, JSON.stringify(tag), "a".repeat(64));
    insertEvent.run(2, "meta_practice_started", null, at, JSON.stringify(tag), "a".repeat(64));
    insertEvent.run(3, "meta_preview_signup", hashAnalyticsEmail(email), at, JSON.stringify(tag), null);
    insertEvent.run(4, "checkout_completed", hashAnalyticsEmail(email), at, JSON.stringify({
      ...tag, checkoutHash:checkoutHash("cs_live_test"), market:"CA", currency:"cad", amountCents:14000,
    }), null);
    const usTag = {channel:"meta", market:"US", metaAd:"us-nc-operators"};
    sqlite.prepare("INSERT INTO product_analytics_events VALUES (30001,'meta_landing',NULL,?,NULL,?,?)")
      .run(at, JSON.stringify(usTag), "a".repeat(64));
    sqlite.prepare("INSERT INTO product_analytics_events VALUES (30002,'checkout_completed',?,?,'ca-water-treatment-t1',?,NULL)")
      .run(hashAnalyticsEmail("state@example.test"), at, JSON.stringify({
        ...usTag, checkoutHash:checkoutHash("cs_live_state"), currency:"usd", amountCents:8700, region:"US-CA",
      }));
    sqlite.function("JSON_UNQUOTE", value => value);
    const db = drizzle(async (query, params, method) => {
      const statement = query.replace(/ for update$/i, "").replace(/default/gi,"NULL").replace(/LEFT\(([^,]+), 8\)/gi,"substr($1,1,8)");
      const stmt = sqlite.prepare(statement);
      if (method === "all") {
        // preserve both tables' id columns
        (stmt as unknown as {setReturnArrays: (value:boolean) => void}).setReturnArrays(true);
        return {rows:stmt.all(...params)};
      }
      const result = stmt.run(...params);
      return {rows:[{affectedRows:Number(result.changes)}]};
    });
    Object.assign(db,{transaction:async (fn:(tx: typeof db)=>Promise<unknown>)=>fn(db)});
    vi.mocked(getDb).mockResolvedValue(db as never);
    const admin = caller();
    try {
      const report = await admin.report({days:7});
      expect(report.sales.find(row => row.orders)).toMatchObject({currency:"cad",orders:1,sales:14000,newCustomers:0});
      expect(report.metaMarkets.find(row => row.id === "calgary")).toMatchObject({
        visitors:1, practiceStarts:1, signups:1, orders:1, revenueCents:14000, newCustomers:0,
      });
      expect(report.usMetaMarkets).toEqual([{
        id:"US-NC", name:"North Carolina", visitors:1, practiceStarts:0, signups:0, orders:1, revenueCents:8700, newCustomers:1,
      }]);
      expect(report.trend.usd.regions).toEqual([{region:"US-CA",orders:1,previousOrders:0}]);
      expect(report.outcomes.learner.passed).toBe(1);
      expect(report.trend.cad.points[2]).toMatchObject({day,cents:14000,orders:1});
      // Lose both completion events. The real report query must still return
      // the same campaign totals, without exposing the internal order markers.
      sqlite.exec(`
        UPDATE purchases SET utmSource='meta', utmMedium='paid_social', utmCampaign='ei.meta.v1:calgary-levels' WHERE id=2;
        UPDATE purchases SET utmSource='meta', utmMedium='paid_social', utmCampaign='ei.meta.v1:us-nc-operators' WHERE id=5;
        DELETE FROM product_analytics_events WHERE eventName='checkout_completed';
      `);
      const recovered = await admin.report({days:7});
      expect(recovered.metaMarkets).toEqual(report.metaMarkets);
      expect(recovered.usMetaMarkets).toEqual(report.usMetaMarkets);
      expect(recovered.sales).toEqual(report.sales);
      expect(JSON.stringify(recovered)).not.toMatch(/ei\.meta|utmCampaign|us-nc-operators|calgary-levels/);
      // Check the actual SQL lower bound with a fixed synthetic cutoff.
      sqlite.exec(`
        INSERT INTO purchases (id,email,productKey,amountCAD,stripeSessionId,stripePaymentIntentId,refundedAt,accessExpiresAt,createdAt,status,province,referralSource) VALUES
        (3,'prior@example.test','oit',777,'cs_live_prior',NULL,NULL,NULL,'2020-11-01 12:00:00','expired',NULL,NULL),
        (4,'today@example.test','oit',111,'cs_live_today',NULL,NULL,NULL,'2020-11-11 06:00:00','active',NULL,NULL);
      `);
      sqlite.prepare("INSERT INTO product_analytics_events VALUES (5,'checkout_completed',?,'2020-11-01 12:00:01','oit',?,NULL)").run(
        hashAnalyticsEmail("prior@example.test"),
        JSON.stringify({checkoutHash:checkoutHash("cs_live_prior"),market:"CA",region:"CA-BC",channel:"google",currency:"cad",amountCents:777}),
      );
      // A new browser after a full page of repeated visits must still count.
      sqlite.prepare(`
        WITH RECURSIVE visits(id) AS (SELECT 6 UNION ALL SELECT id+1 FROM visits WHERE id<25006)
        INSERT INTO product_analytics_events
        SELECT id,'meta_landing',NULL,'2020-11-04 00:00:00.000',NULL,?,CASE WHEN id=25006 THEN ? ELSE ? END FROM visits
      `).run(JSON.stringify(tag), "b".repeat(64), "a".repeat(64));
      const historical = await readFounderReport(db as never,7,new Date("2020-11-11T12:00:00Z"));
      expect(historical.metaMarkets.find(row => row.id === "calgary")?.visitors).toBe(2);
      expect(historical.usMetaMarkets).toEqual([]);
      expect(historical.trend.cad).toMatchObject({today:111,month:888,year:10788});
      expect(historical.trend.cad.points[4]).toMatchObject({previousDay:"2020-11-01",previousCents:777,previousOrders:1});
      expect(historical.sales.every(row => row.orders === 0)).toBe(true);
      expect(historical.trend.cad.regions).toEqual([{region:"CA-BC",orders:0,previousOrders:1}]);
      expect(report.trend.cad.regions).toEqual([{region:"CA-ON",orders:1,previousOrders:0}]);
      await admin.saveSpend({currency:"cad",channel:"meta",entries:[{day,cents:200,version:0}]});
      const edit = {currency:"cad" as const,channel:"meta" as const,entries:[{day,cents:0,version:1}]};
      await admin.saveSpend(edit);
      await expect(admin.saveSpend(edit)).rejects.toMatchObject({code:"CONFLICT"});
      const [row] = await admin.findResults({email});
      const input = {outcomeId:row.outcomeId,revision:row.revision,lastReviewId:0,action:{decision:"verified",checkedOfficialEvidence:true}} as const;
      await expect(caller("admin",email).review(input)).rejects.toMatchObject({code:"FORBIDDEN"});
      await admin.review(input);
      await expect(admin.review(input)).rejects.toMatchObject({code:"CONFLICT"});
      const updated = await admin.report({days:7});
      expect(updated.spend).toEqual([{day,currency:"cad",channel:"meta",cents:0,version:2}]);
      expect(updated.outcomes.verified.passed).toBe(1);
      expect(JSON.stringify(updated)).not.toContain(email);
      await admin.review({...input,lastReviewId:1,action:{decision:"withdrawn",confirmWithdrawal:true}});
      expect((await admin.report({days:7})).outcomes.verified.passed).toBe(0);
      await admin.review({...input,lastReviewId:2});
      sqlite.exec("UPDATE exam_outcomes SET result='failed' WHERE id=1");
      const corrected = await admin.report({days:7});
      expect(corrected.outcomes.verified.passed).toBe(0);
      expect(corrected.outcomes.learner.failed).toBe(1);
      await expect(admin.review({...input,lastReviewId:3})).rejects.toMatchObject({code:"CONFLICT"});
    } finally {sqlite.close();}
  });
});
