import { type Order, type State } from "./domain";
export type CustomerEntryKind = "payment" | "refund";
export function orderPaymentContext(state: State, order: Order) {
  const entries = state.entries
    .filter(
      (e) =>
        e.orderId === order.id && (e.kind === "payment" || e.kind === "refund"),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const received = entries
    .filter((e) => e.kind === "payment")
    .reduce((sum, e) => sum + e.amount, 0);
  const refunded = entries
    .filter((e) => e.kind === "refund")
    .reduce((sum, e) => sum + e.amount, 0);
  const net = received - refunded;
  const balance = order.total - net;
  return {
    entries,
    received,
    refunded,
    net,
    balance,
    maxPayment:
      order.status === "Cancelled"
        ? 0
        : Math.max(0, Math.min(balance, 100000000)),
    maxRefund: Math.max(0, Math.min(net, 100000000)),
  };
}
export function paymentPreview(
  state: State,
  order: Order,
  kind: CustomerEntryKind,
  value: string,
) {
  const summary = orderPaymentContext(state, order);
  // Parse the displayed decimal as cents without accepting extra decimal places or scientific notation.
  const match = /^(\d*)(?:\.(\d{1,2}))?$/.exec(value.trim());
  const cents =
    match && (match[1] || match[2])
      ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"))
      : NaN;
  const maximum = kind === "payment" ? summary.maxPayment : summary.maxRefund;
  const valid = Number.isSafeInteger(cents) && cents > 0 && cents <= maximum;
  const netAfter = valid
    ? summary.net + (kind === "payment" ? cents : -cents)
    : summary.net;
  return {
    summary,
    cents,
    maximum,
    valid,
    netAfter,
    balanceAfter: order.total - netAfter,
  };
}
