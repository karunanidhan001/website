import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attentionList,
  buildEquipmentTree,
  coversByVendor,
  coversOf,
  filterTree,
  findNode,
  flatten,
  formatRemaining,
  lapseInWords,
  lapsesByMonth,
  locationOf,
  machinesOf,
  matchesQuery,
  needsAttention,
  parseExpiry,
  renewalBuckets,
  summarize,
} from "./equipment.ts";
import type { Product } from "./types.ts";

const NOW = Date.UTC(2026, 11, 6); // 6 Dec 2026

function day(offset: number): string {
  return new Date(NOW + offset * 86_400_000).toISOString().slice(0, 10);
}

function p(id: string, fields: Partial<Product> = {}): Product {
  return { id, name: id, createdAt: "", updatedAt: "", ...fields };
}

// Water Plant (group) › Sewage Unit (11 mo) › Feed Pump (90 d) › Motor (400 d)
//                                           › Dosing Pump (18 d)
//                                           › Backwash Pump (expired 60 d)
//                    › Tank (4 y)
// Laptop (loose, top level, 200 d)
const PLANT: Product[] = [
  p("plant", { name: "Water Plant", kind: "GROUP" }),
  p("unit", { name: "Sewage Unit", parentId: "plant", warrantyExpiry: day(330), cost: "4850000", seller: "Hydroflux" }),
  p("feed", { name: "Feed Pump", parentId: "unit", warrantyExpiry: day(90), cost: "186000", seller: "Grundfos India" }),
  p("motor", { name: "Motor", parentId: "feed", warrantyExpiry: day(400), cost: "40000", seller: "Grundfos India" }),
  p("dosing", { name: "Dosing Pump", parentId: "unit", warrantyExpiry: day(18), cost: "64500", seller: "ProMinent" }),
  p("backwash", { name: "Backwash Pump", parentId: "unit", warrantyExpiry: day(-60), cost: "98000", seller: "Kirloskar" }),
  p("tank", { name: "Tank", parentId: "plant", warrantyExpiry: day(1461), cost: "1240000", seller: "Rototech" }),
  p("laptop", { name: "Laptop", warrantyExpiry: day(200), cost: "90000", seller: "Croma" }),
];

test("builds machine-in-machine to any depth", () => {
  const roots = buildEquipmentTree(PLANT, NOW);
  assert.deepEqual(roots.map((r) => r.product.id).sort(), ["laptop", "plant"]);
  const motor = findNode(roots, "motor")!;
  assert.equal(motor.depth, 3);
  assert.deepEqual(motor.path, ["Water Plant", "Sewage Unit", "Feed Pump"]);
  assert.equal(locationOf(motor), "Water Plant › Sewage Unit › Feed Pump");
});

test("the soonest lapse anywhere below rises to every level above it", () => {
  const roots = buildEquipmentTree(PLANT, NOW);
  const plant = findNode(roots, "plant")!;
  const unit = findNode(roots, "unit")!;
  assert.equal(plant.rollup.next?.product.id, "dosing");
  assert.equal(unit.rollup.next?.product.id, "dosing");
  assert.equal(findNode(roots, "feed")!.rollup.next?.product.id, "feed", "a node's own cover counts too");
  // Already-lapsed covers never count as "next" — that's a different job.
  assert.notEqual(unit.rollup.next?.product.id, "backwash");
});

test("most urgent first, at every level: lapsed, then soonest lapse", () => {
  const roots = buildEquipmentTree(PLANT, NOW);
  assert.equal(roots[0].product.id, "plant", "plant (has a lapsed pump) before laptop (200 d)");
  const unit = findNode(roots, "unit")!;
  assert.deepEqual(
    unit.children.map((c) => c.product.id),
    ["backwash", "dosing", "feed"],
    "the lapsed pump is overdue, so it leads; then 18 d, then 90 d",
  );
});

test("without anything lapsed, the soonest next lapse leads", () => {
  const roots = buildEquipmentTree(
    [p("far", { warrantyExpiry: day(300) }), p("none", {}), p("near", { warrantyExpiry: day(5) })],
    NOW,
  );
  assert.deepEqual(roots.map((r) => r.product.id), ["near", "far", "none"]);
});

test("a group holds things but is never counted as a cover", () => {
  const roots = buildEquipmentTree(PLANT, NOW);
  const plant = findNode(roots, "plant")!;
  assert.equal(plant.isGroup, true);
  assert.equal(plant.remaining, "");
  assert.equal(plant.rollup.covers, 6, "unit, feed, motor, dosing, backwash, tank");
  assert.equal(coversOf(roots).length, 7, "plus the loose laptop; the group is not one");
});

test("roll-up counts and value cover the whole subtree", () => {
  const unit = findNode(buildEquipmentTree(PLANT, NOW), "unit")!;
  assert.deepEqual(unit.rollup.counts, { ACTIVE: 3, EXPIRING_SOON: 1, EXPIRED: 1, UNKNOWN: 0 });
  assert.equal(unit.rollup.value, 4850000 + 186000 + 40000 + 64500 + 98000);
});

test("trusts the API's status when present", () => {
  const roots = buildEquipmentTree([p("x", { warrantyExpiry: day(400), status: "EXPIRED" })], NOW);
  assert.equal(roots[0].status, "EXPIRED");
});

test("a parent that no longer exists makes the product top level", () => {
  const roots = buildEquipmentTree([p("orphan", { parentId: "deleted-long-ago", warrantyExpiry: day(10) })], NOW);
  assert.equal(roots.length, 1);
  assert.equal(roots[0].depth, 0);
});

test("a loop in bad data is broken, never recursed forever", () => {
  const roots = buildEquipmentTree(
    [p("a", { parentId: "b" }), p("b", { parentId: "c" }), p("c", { parentId: "a" }), p("self", { parentId: "self" })],
    NOW,
  );
  const ids = flatten(roots).map((n) => n.product.id).sort();
  assert.deepEqual(ids, ["a", "b", "c", "self"], "every product appears exactly once");
});

test("summary: covers, statuses and the 30/60/90 pipeline", () => {
  const s = summarize(buildEquipmentTree(PLANT, NOW));
  assert.equal(s.topLevel, 2);
  assert.equal(s.covers, 7);
  assert.equal(s.counts.EXPIRED, 1);
  assert.deepEqual(s.pipeline, [
    { days: 30, count: 1 }, // dosing
    { days: 60, count: 1 },
    { days: 90, count: 2 }, // + feed (exactly 90)
  ]);
});

test("renewals: lapsed and next-90-day covers, soonest first, in buckets", () => {
  const buckets = renewalBuckets(buildEquipmentTree(PLANT, NOW));
  assert.deepEqual(
    buckets.map((b) => [b.bucket, b.items.map((n) => n.product.id)]),
    [["expired", ["backwash"]], ["30", ["dosing"]], ["90", ["feed"]]],
  );
});

test("renewals leave out covers lapsed more than a year ago", () => {
  const buckets = renewalBuckets(buildEquipmentTree([p("old", { warrantyExpiry: day(-400) })], NOW));
  assert.equal(buckets.length, 0);
});

test("lapses by month: 12 calendar months from this one", () => {
  const months = lapsesByMonth(buildEquipmentTree(PLANT, NOW), NOW);
  assert.equal(months.length, 12);
  assert.equal(months[0].key, "2026-12");
  const byKey = Object.fromEntries(months.map((m) => [m.key, m.count]));
  assert.equal(byKey["2026-12"], 1, "dosing, 24 Dec");
  assert.equal(byKey["2027-03"], 1, "feed, 6 Mar");
  assert.equal(byKey["2027-06"], 1, "laptop");
  assert.equal(byKey["2027-11"], 1, "sewage unit");
  assert.equal(months.reduce((sum, m) => sum + m.count, 0), 4, "motor and tank are beyond 12 months");
});

test("vendors: most covers first, with their next lapse", () => {
  const vendors = coversByVendor(buildEquipmentTree(PLANT, NOW));
  assert.equal(vendors[0].vendor, "Grundfos India");
  assert.equal(vendors[0].count, 2);
  assert.equal(vendors[0].next?.product.id, "feed");
});

test("vendors count lapsed covers, so a vendor whose only cover lapsed isn't 'nothing pending'", () => {
  const kirloskar = coversByVendor(buildEquipmentTree(PLANT, NOW)).find((v) => v.vendor === "Kirloskar")!;
  assert.equal(kirloskar.lapsed, 1);
  assert.equal(kirloskar.next, null);
});

test("machines look through grouping levels to the machines inside", () => {
  const machines = machinesOf(buildEquipmentTree(PLANT, NOW));
  assert.deepEqual(
    machines.map((m) => m.product.id),
    ["unit", "laptop", "tank"],
    "the plant is a group, so its unit and tank are listed instead; unit leads (lapsed part)",
  );
});

test("vendor names are whitespace-normalized (OCR returns line breaks)", () => {
  const vendors = coversByVendor(buildEquipmentTree([p("x", { seller: "DC\nDental\nCeramic Studio", warrantyExpiry: day(5) })], NOW));
  assert.equal(vendors[0].vendor, "DC Dental Ceramic Studio");
});

test("filtering keeps every machine on the way down to a match", () => {
  const roots = buildEquipmentTree(PLANT, NOW);
  const hits = filterTree(roots, (node) => matchesQuery(node, "motor"));
  assert.deepEqual(
    flatten(hits).map((n) => n.product.id),
    ["plant", "unit", "feed", "motor"],
    "the motor, plus the pump, unit and plant it sits in — nothing else",
  );
});

test("needs attention: lapsed and lapsing covers, with their machines", () => {
  const hits = filterTree(buildEquipmentTree(PLANT, NOW), needsAttention);
  const ids = flatten(hits).map((n) => n.product.id);
  assert.deepEqual(ids.sort(), ["backwash", "dosing", "plant", "unit"].sort());
});

test("search matches serials and vendors too, case-insensitively", () => {
  const roots = buildEquipmentTree([p("a", { name: "Pump", serialNumber: "GF-NB-77201" }), p("b", { name: "Tank", seller: "Rototech" })], NOW);
  assert.deepEqual(flatten(filterTree(roots, (n) => matchesQuery(n, "nb-772"))).map((n) => n.product.id), ["a"]);
  assert.deepEqual(flatten(filterTree(roots, (n) => matchesQuery(n, "ROTOTECH"))).map((n) => n.product.id), ["b"]);
  assert.equal(flatten(filterTree(roots, (n) => matchesQuery(n, "  "))).length, 2, "blank query keeps everything");
});

test("parses the date formats the backend actually stores", () => {
  assert.equal(parseExpiry("2032-03-12")?.toISOString().slice(0, 10), "2032-03-12");
  assert.equal(parseExpiry("12/3/2032")?.toISOString().slice(0, 10), "2032-03-12", "day-first, as Indian invoices write it");
  assert.equal(parseExpiry("2031/10/12")?.toISOString().slice(0, 10), "2031-10-12");
  assert.equal(parseExpiry(""), null);
  assert.equal(parseExpiry("not a date"), null);
});

test("time remaining reads like a person would say it", () => {
  const cases: [number | null, string][] = [
    [null, "no expiry on record"],
    [-800, "expired 2 years ago"],
    [-70, "expired 2 months ago"],
    [-3, "expired 3 days ago"],
    [0, "expires today"],
    [1, "1 day left"],
    [18, "18 days left"],
    [45, "45 days left"],
    [46, "2 months left"],
    [90, "3 months left"],
    [365, "1 year left"],
    [548, "18 months left"],
    [730, "2 years left"],
    [900, "2 yr 6 mo left"],
    [1461, "4 years left"],
  ];
  for (const [days, expected] of cases) assert.equal(formatRemaining(days), expected, `${days} days`);
});

test("a lapse in words reads after the product's name", () => {
  assert.equal(lapseInWords(18), "lapses in 18 days");
  assert.equal(lapseInWords(1), "lapses in 1 day");
  assert.equal(lapseInWords(0), "lapses today");
  assert.equal(lapseInWords(-60), "lapsed 2 months ago");
  assert.equal(lapseInWords(365), "lapses in 1 year");
  assert.equal(lapseInWords(30.44 * 27), "lapses in 2 years 3 months");
  assert.equal(lapseInWords(null), "has no expiry on record");
});

test("the worklist: lapsing soonest first, then lapsed, never a group", () => {
  const roots = buildEquipmentTree(
    [...PLANT, p("old", { name: "Old Pump", parentId: "unit", warrantyExpiry: day(-200) }), p("soon", { name: "Soon", warrantyExpiry: day(5) })],
    NOW,
  );
  assert.deepEqual(
    attentionList(roots).map((node) => node.product.id),
    ["soon", "dosing", "backwash", "old"],
  );
});
