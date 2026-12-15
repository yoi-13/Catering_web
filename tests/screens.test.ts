import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Today, Editor, Customers, Quotes } from "../components/WorkspaceV2";
import { Reports } from "../components/Reports";
import { initial, today, manualOrder } from "../lib/domain";
Object.assign(globalThis, { React });
const s = structuredClone(initial);
const input = {
  name: "Demo Customer",
  address: "123 Example",
  phone: "0123456789",
  pax: 10,
  method: "cash",
  date: today(),
  time: "08:00",
  discount: 0,
  deposit: 1000,
  delivery: 0,
  items: [{ id: "m1", qty: 10 }],
  total: 22000,
  version: 0,
  draft: false,
};
const o = manualOrder(s, input, "example", "a".repeat(64));
const noop = () => {};
test("schedule and customer list render actionable bookings", () => {
  const page = renderToStaticMarkup(
    React.createElement(Today, { s, open: noop, go: noop, start: noop }),
  );
  assert.match(page, /08:00/);
  assert.match(page, /Demo Customer/);
  assert.match(
    renderToStaticMarkup(
      React.createElement(Customers, { s, open: noop, start: noop }),
    ),
    /Reorder/,
  );
});
test("amending a live order cannot record a second opening deposit", () => {
  const page = renderToStaticMarkup(
    React.createElement(Editor, {
      s,
      edit: { old: o },
      cancel: noop,
      save: async () => {},
      busy: false,
    }),
  );
  assert.match(page, /Save amendment/);
  assert.doesNotMatch(page, /Deposit received|Save quotation/);
});
test("draft preview only offers quotation and reports show trends", () => {
  const state = structuredClone(s);
  manualOrder(
    state,
    { ...input, draft: true, deposit: 0 },
    "quote",
    "b".repeat(64),
  );
  const page = renderToStaticMarkup(
    React.createElement(Quotes, { s: state, start: noop }),
  );
  assert.match(page, /Quotation/);
  assert.doesNotMatch(page, /Invoice|Receipt/);
  assert.match(
    renderToStaticMarkup(React.createElement(Reports, { state })),
    /Cash trend/,
  );
});

import { OrderActivity, changesFor } from "../components/OrderActivity";
test("activity shows the actual amendment, not JSON or field-order differences", () => {
  const event = {
    action: "amend",
    actor: "demo",
    at: "2026-12-15T01:51:09Z",
    changes: [
      'name: "Old" → "Hafizah"',
      'items: [{"qty":10,"name":"Feast","price":2200}] → [{"name":"Feast","price":2200,"qty":10}]',
    ],
  };
  assert.deepEqual(changesFor(event), [
    { label: "Customer", before: "Old", after: "Hafizah" },
  ]);
  const html = renderToStaticMarkup(
    React.createElement(OrderActivity, { entries: [event] }),
  );
  assert.match(html, /Order amended/);
  assert.doesNotMatch(html, /price|qty|menuId/);
});
test("activity formats portions, currency and malformed legacy records", () => {
  const rows = changesFor({
    action: "amend",
    at: "",
    changes: [
      'items: [{"name":"Feast","price":2200,"qty":10}] → [{"name":"Feast","price":2200,"qty":15}]',
      "items: unexpected",
      "total: 22000 → 33000",
    ],
  });
  assert.equal(rows.length, 2);
  assert.match(rows[0].after, /15 × RM/);
  assert.match(rows[1].after, /330.00/);
});
