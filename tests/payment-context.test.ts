import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, place, mutate, type State } from "../lib/domain";
import { orderPaymentContext, paymentPreview } from "../lib/payment-context";
function setup() {
  const state = structuredClone(initial);
  const order = place(
    state,
    {
      name: "Test customer",
      phone: "0123456789",
      address: "Test address",
      date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      time: "12:00",
      pax: 10,
      method: "transfer",
      note: "",
      items: [{ id: "m1", qty: 10 }],
    },
    "test-order",
    "a".repeat(64),
  );
  order.status = "Confirmed";
  return { state, order };
}
const entry = (
  id: string,
  kind: "payment" | "refund",
  amount: number,
  date = "2026-12-14",
) => ({
  id,
  orderId: "test-order",
  kind,
  amount,
  date,
  category: "Bank transfer",
  note: "",
  reference: id,
});
test("payment context previews the exact balance using all previous transactions", () => {
  const { state, order } = setup();
  mutate(state, "entry", entry("deposit", "payment", 8000));
  const p = paymentPreview(state, order, "payment", "50.00");
  assert.equal(order.total, 22000);
  assert.equal(p.summary.net, 8000);
  assert.equal(p.summary.balance, 14000);
  assert.equal(p.valid, true);
  assert.equal(p.netAfter, 13000);
  assert.equal(p.balanceAfter, 9000);
  assert.equal(state.entries.length, 1);
});
test("context rejects excessive payments, malformed amounts and cancelled payments", () => {
  const { state, order } = setup();
  mutate(state, "entry", entry("deposit", "payment", 8000));
  for (const amount of ["140.01", "0", "-1", "1.001", "1e2", ""])
    assert.equal(paymentPreview(state, order, "payment", amount).valid, false);
  assert.equal(paymentPreview(state, order, "payment", "140").valid, true);
  assert.equal(paymentPreview(state, order, "payment", ".50").cents, 50);
  order.status = "Cancelled";
  assert.equal(paymentPreview(state, order, "payment", "1.00").valid, false);
  assert.equal(paymentPreview(state, order, "refund", "80").valid, true);
});
test("refund preview and history use the net received amount, excluding unrelated expenses", () => {
  const { state, order } = setup();
  mutate(state, "entry", entry("first", "payment", 8000, "2026-12-01"));
  mutate(state, "entry", entry("refund", "refund", 2000));
  mutate(state, "entry", {
    ...entry("expense", "payment", 1000),
    kind: "expense",
  });
  const ctx = orderPaymentContext(state, order);
  assert.equal(ctx.received, 8000);
  assert.equal(ctx.refunded, 2000);
  assert.equal(ctx.net, 6000);
  assert.deepEqual(
    ctx.entries.map((e) => e.id),
    ["refund", "first"],
  );
  const p = paymentPreview(state, order, "refund", "15.00");
  assert.equal(p.netAfter, 4500);
  assert.equal(p.balanceAfter, 17500);
  assert.equal(paymentPreview(state, order, "refund", "60.01").valid, false);
});
test("saving the same contextual payment ID twice records it only once", () => {
  const { state, order } = setup();
  const e = entry("stable-id", "payment", 5000);
  mutate(state, "entry", e);
  mutate(state, "entry", e);
  assert.equal(state.entries.length, 1);
  assert.equal(orderPaymentContext(state, order).net, 5000);
});
