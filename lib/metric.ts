// Amounts are signed integer sen; never infer status from formatted currency.
export type Metric =
  "net" | "balance" | "review" | "expense" | "refund" | "paid" | "info";
export function tone(kind: Metric, n: number) {
  if (!Number.isFinite(n) || n === 0) return "neutral";
  switch (kind) {
    case "net":
      return n > 0 ? "positive" : "urgent";
    case "balance":
      return n > 0 ? "urgent" : "review";
    case "refund":
      return "urgent";
    case "review":
      return "review";
    case "paid":
      return "positive";
    case "expense":
      return "outflow";
    default:
      return "neutral";
  }
}
