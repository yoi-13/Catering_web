import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, paid } from "../lib/domain";
import { monthOffset, presentationState } from "../lib/presentation";
import { malaysiaDay } from "../lib/order-workspace";
for (const day of ["2026-12-15", "2027-01-31", "2028-02-29"]) {
  test("Presentation calendar and reconciling books: " + day, () => {
    const before = structuredClone(initial),
      s = presentationState(day);
    assert.deepEqual(initial, before);
    const dates = s.orders.map((o) => o.date).sort();
    assert.equal(dates[0], monthOffset(day, -2));
    assert.equal(dates.at(-1), monthOffset(day, 1));
    assert.equal(s.orders.length, 46);
    assert.equal(s.orders.filter((o) => o.date === day).length, 3);
    assert.equal(s.quotes?.length, 2);
    assert.equal(new Set(s.orders.map((o) => o.token)).size, s.orders.length);
    for (const date of new Set(dates))
      assert.ok(
        s.orders
          .filter((o) => o.date === date)
          .reduce((n, o) => n + o.pax, 0) <= s.settings.capacity,
      );
    for (const o of s.orders) {
      assert.equal(
        o.total,
        o.items.reduce((n, i) => n + i.qty * i.price, 0) +
          (o.delivery ?? 0) -
          (o.discount ?? 0),
      );
      const net = paid(s, o.id);
      assert.ok(net >= 0 && net <= o.total);
      if (o.status === "Pending" || o.status === "Cancelled")
        assert.equal(net, 0);
      assert.ok(s.audit.some((a) => a.target === o.id));
      assert.ok(o.phone.includes("•"));
    }
    assert.ok(s.entries.every((e) => e.date >= dates[0] && e.date <= day));
    assert.ok(s.audit.every((a) => malaysiaDay(new Date(a.at)) <= day));
    for (const supplier of s.suppliers)
      for (const tx of supplier.transactions)
        assert.equal(
          tx.paid,
          s.entries
            .filter((e) => e.supplierTransactionId === tx.id)
            .reduce((n, e) => n + e.amount, 0),
        );
    for (const w of s.workers)
      for (const pay of w.payments)
        assert.equal(
          pay.amount,
          s.entries.find((e) => e.workerPaymentId === pay.id)?.amount,
        );
  });
}
