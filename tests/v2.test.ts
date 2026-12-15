import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  manualOrder,
  available,
  earliestDay,
  place,
  paid,
  monthlyReport,
  mutate,
  today,
} from "../lib/domain";
import { malaysiaDay } from "../lib/order-workspace";
const id = "12000000-0000-4000-8000-000000000001",
  token = "b".repeat(64);
const input = () => ({
  id,
  token,
  name: "Sample Guest",
  address: "Demo address",
  phone: "0123456789",
  method: "cash",
  date: earliestDay(initial),
  time: "12:00",
  items: [{ id: "m1", qty: 10 }],
  pax: 10,
  total: initial.menus[0].price * 10 + 500,
  discount: 500,
  delivery: 1000,
  deposit: 0,
  draft: false,
  version: 0,
});
test("MYT midnight and capacity boundary", () => {
  assert.equal(malaysiaDay(new Date("2026-01-31T16:00:00Z")), "2026-02-01");
  const s = structuredClone(initial);
  s.settings.capacity = 10;
  assert.equal(available(s, today(), 10), false);
  assert.equal(available(s, input().date, 10), true);
  place(s, input(), id, token);
  assert.equal(available(s, input().date, 10), false);
});
test("checkout retry returns original booking without accepting client discounts", () => {
  const s = structuredClone(initial);
  const o = place(s, input(), id, token);
  assert.equal(o.total, 22000);
  assert.equal(place(s, input(), id, token), o);
  assert.equal(s.orders.length, 1);
  assert.throws(() => place(s, input(), id, "bad"));
});
test("draft does not reserve capacity until converted; deposit and adjustments post once", () => {
  const s = structuredClone(initial);
  s.settings.capacity = 10;
  mutate(s, "manual", { ...input(), draft: true });
  assert.equal(s.orders.length, 0);
  assert.equal(available(s, input().date, 10), true);
  const v = { ...input(), version: 1, deposit: 3000 };
  mutate(s, "manual", v);
  assert.equal(s.quotes?.length, 0);
  assert.equal(s.orders[0].status, "Confirmed");
  assert.equal(paid(s, id), 3000);
  assert.throws(() => mutate(s, "manual", v));
  assert.equal(s.entries.length, 1);
});
test("amendment keeps original pricing, avoids double capacity and refuses overpaid results", () => {
  const s = structuredClone(initial);
  s.settings.capacity = 10;
  manualOrder(s, { ...input(), deposit: 12000 }, id, token);
  s.menus[0].price *= 2;
  const v = { ...input(), version: 1, time: "13:00" };
  mutate(s, "manual", v);
  assert.equal(s.orders[0].time, "13:00");
  assert.equal(paid(s, id), 12000);
  assert.throws(() => mutate(s, "manual", { ...v, version: 2, pax: 11 }));
  assert.throws(() =>
    mutate(s, "manual", { ...v, version: 2, discount: 13000, total: 10000 }),
  );
  assert.equal(s.orders[0].total, 22500);
  assert.equal(s.audit[0].action, "amend");
});
test("custom period distinguishes cash and service dates", () => {
  const s = structuredClone(initial);
  mutate(s, "manual", { ...input(), deposit: 5000 });
  const report = monthlyReport(s, "", today(), today());
  assert.equal(report.received, 5000);
  assert.equal(report.orderValue, 0);
});
test("archived worker can be restored only once", () => {
  const s = structuredClone(initial);
  s.workers.push({
    id: "w",
    name: "Test",
    contact: "",
    workerType: "part-time",
    basis: "daily",
    defaultRate: 5000,
    notes: "",
    payments: [],
  });
  mutate(s, "delete_worker", { id: "w", confirmed: true });
  const r = s.archive![0];
  assert.equal(s.workers.length, 0);
  mutate(s, "restore", r);
  assert.equal(s.workers[0].name, "Test");
  assert.throws(() => mutate(s, "restore", r));
});
