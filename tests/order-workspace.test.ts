import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, emptyJob, type Order, type State } from "../lib/domain";
import {
  dateBounds,
  defaults,
  filterRows,
  inView,
  malaysiaDay,
  orderCsv,
  orderRows,
} from "../lib/order-workspace";
const today = "2026-12-14";
const order = (id: string, status: string, date: string): Order => ({
  id,
  token: "test",
  created: "2026-12-01T00:00:00Z",
  name: id,
  phone: "012-3456789",
  address: "Demo address",
  date,
  time: "12:00",
  pax: 10,
  method: "cash",
  note: "",
  status,
  items: [{ name: "Rice", qty: 10, price: 1000 }],
  total: 10000,
});
const fixture = (): State => {
  const s = structuredClone(initial);
  s.orders = [
    order("old-open", "Confirmed", "2026-12-10"),
    order("pending", "Pending", "2026-12-17"),
    order("today", "Preparing", today),
    order("future", "Confirmed", "2026-12-20"),
    order("done", "Completed", "2026-12-01"),
    order("cancelled", "Cancelled", "2026-12-12"),
  ];
  s.entries = [
    {
      id: "pay",
      date: today,
      kind: "payment",
      amount: 10000,
      orderId: "future",
      category: "Cash",
      note: "",
      reference: "",
    },
    {
      id: "refund",
      date: today,
      kind: "refund",
      amount: 2000,
      orderId: "future",
      category: "Cash",
      note: "",
      reference: "",
    },
  ];
  return s;
};
test("Malaysia date and calendar filters respect local midnight and calendar boundaries", () => {
  assert.equal(malaysiaDay(new Date("2026-12-13T16:00:00Z")), today);
  assert.deepEqual(dateBounds("tomorrow", "2026-12-31"), [
    "2027-01-01",
    "2027-01-01",
  ]);
  assert.deepEqual(dateBounds("week", today), ["2026-12-14", "2026-12-20"]);
  assert.deepEqual(dateBounds("month", "2024-02-10"), [
    "2024-02-01",
    "2024-02-29",
  ]);
});
test("order work queues surface overdue and pending, isolate history and do not treat unconfirmed or cancelled balances as due", () => {
  const rows = orderRows(fixture(), today),
    ids = (view: typeof defaults.view) =>
      filterRows(rows, { ...defaults, view }, today).map((r) => r.order.id);
  assert.deepEqual(ids("attention"), ["old-open", "pending"]);
  assert.deepEqual(ids("today"), ["today"]);
  assert.deepEqual(ids("upcoming"), ["future"]);
  assert.deepEqual(ids("history"), ["cancelled", "done"]);
  assert.deepEqual(ids("due").sort(), ["done", "future", "old-open", "today"]);
  assert.equal(
    rows.find((r) => r.order.id === "old-open")?.priority,
    "Overdue",
  );
  assert.equal(rows.find((r) => r.order.id === "cancelled")?.priority, null);
});
test("net receipts and partial payments reconcile after a refund, independent of order status", () => {
  const rows = orderRows(fixture(), today),
    r = rows.find((r) => r.order.id === "future")!;
  assert.equal(r.received, 8000);
  assert.equal(r.balance, 2000);
  assert.equal(r.payment, "Part paid");
  assert.equal(inView(r, "due", today), true);
  assert.equal(rows.find((r) => r.order.id === "today")?.payment, "Unpaid");
});
test("search, date range, payment filter and sorting compose without mutating orders", () => {
  const s = fixture(),
    rows = orderRows(s, today);
  assert.equal(
    filterRows(rows, { ...defaults, view: "all", query: "#future" }, today)[0]
      .order.id,
    "future",
  );
  assert.equal(
    filterRows(rows, { ...defaults, view: "all", query: "0123456789" }, today)
      .length,
    6,
  );
  assert.deepEqual(
    filterRows(
      rows,
      { ...defaults, view: "all", dates: "week", sort: "soonest" },
      today,
    ).map((r) => r.order.id),
    ["today", "pending", "future"],
  );
  assert.deepEqual(
    filterRows(
      rows,
      { ...defaults, view: "all", status: "Confirmed", payment: "Part paid" },
      today,
    ).map((r) => r.order.id),
    ["future"],
  );
  assert.equal(s.orders[0].id, "old-open");
});
test("CSV export protects spreadsheet formula cells and excludes tokens", () => {
  const s = fixture();
  s.orders[0].name = "  =1+1";
  const csv = orderCsv(orderRows(s, today));
  assert.match(csv, /"'  =1\+1"/);
  assert.match(csv, /"Not due"/);
  assert.ok(!csv.includes('"test"'));
});

test("archived job plans do not influence the active order priority", () => {
  const state = fixture();
  const job = emptyJob("future");
  job.checklist = ["Food prepared", "Packed for delivery"];
  state.jobs.push(job);
  assert.equal(
    orderRows(state, today).find((r) => r.order.id === "future")?.priority,
    "Upcoming",
  );
  assert.equal(state.jobs.length, 1);
});
