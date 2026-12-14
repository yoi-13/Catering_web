import type { Order, State } from "./domain";

export type OrderView =
  "attention" | "today" | "upcoming" | "due" | "history" | "all";
export type OrderSort =
  "priority" | "soonest" | "latest" | "customer" | "value" | "balance";
export type DateFilter =
  "any" | "today" | "tomorrow" | "week" | "month" | "custom";
export type PaymentStatus = "Unpaid" | "Part paid" | "Paid in full";
export type OrderRow = {
  order: Order;
  received: number;
  balance: number;
  payment: PaymentStatus;
  priority:
    "Overdue" | "Review request" | "Ready" | "Due today" | "Upcoming" | null;
};
export const views: { id: OrderView; label: string }[] = [
  { id: "attention", label: "Needs attention" },
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "due", label: "Outstanding payments" },
  { id: "history", label: "History" },
  { id: "all", label: "All orders" },
];
export function malaysiaDay(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (name: string) => parts.find((p) => p.type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export const isActive = (o: Order) =>
  !["Completed", "Cancelled"].includes(o.status);
export function orderRows(state: State, today: string): OrderRow[] {
  const received = new Map<string, number>();
  for (const e of state.entries)
    if (e.kind === "payment" || e.kind === "refund")
      received.set(
        e.orderId,
        (received.get(e.orderId) || 0) +
          (e.kind === "payment" ? e.amount : -e.amount),
      );
  const jobs = new Map(state.jobs.map((j) => [j.orderId, j]));
  return state.orders.map((order) => {
    const net = received.get(order.id) || 0,
      balance = order.total - net;
    const job = jobs.get(order.id);
    const priority = !isActive(order)
      ? null
      : order.date < today
        ? "Overdue"
        : order.status === "Pending"
          ? "Review request"
          : job?.checklist.includes("Food prepared") &&
              job.checklist.includes("Packed for delivery")
            ? "Ready"
            : order.date === today
              ? "Due today"
              : "Upcoming";
    return {
      order,
      received: net,
      balance,
      payment: balance <= 0 ? "Paid in full" : net > 0 ? "Part paid" : "Unpaid",
      priority,
    };
  });
}
export function inView(row: OrderRow, view: OrderView, today: string) {
  const { order: o, balance, priority } = row;
  switch (view) {
    case "attention":
      return priority === "Overdue" || o.status === "Pending";
    case "today":
      return isActive(o) && o.date === today;
    case "upcoming":
      return isActive(o) && o.status !== "Pending" && o.date > today;
    case "due":
      return o.status !== "Cancelled" && o.status !== "Pending" && balance > 0;
    case "history":
      return !isActive(o);
    default:
      return true;
  }
}
const addDays = (date: string, n: number) => {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export function dateBounds(
  filter: DateFilter,
  today: string,
  from = "",
  to = "",
): [string, string] {
  switch (filter) {
    case "today":
      return [today, today];
    case "tomorrow": {
      const d = addDays(today, 1);
      return [d, d];
    }
    case "week": {
      const d = new Date(today + "T12:00:00Z");
      const start = addDays(today, -((d.getUTCDay() + 6) % 7));
      return [start, addDays(start, 6)];
    }
    case "month": {
      const [y, m] = today.split("-").map(Number);
      return [
        today.slice(0, 7) + "-01",
        new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10),
      ];
    }
    case "custom":
      return [from, to];
    default:
      return ["", ""];
  }
}
export type OrderFilters = {
  view: OrderView;
  query: string;
  status: string;
  payment: string;
  dates: DateFilter;
  from: string;
  to: string;
  sort: OrderSort;
};
export const defaults: OrderFilters = {
  view: "attention",
  query: "",
  status: "All",
  payment: "All",
  dates: "any",
  from: "",
  to: "",
  sort: "priority",
};
export function filterRows(
  rows: OrderRow[],
  filters: OrderFilters,
  today: string,
) {
  const [from, to] = dateBounds(filters.dates, today, filters.from, filters.to);
  const q = filters.query.trim().toLowerCase(),
    digits = q.replace(/\D/g, "");
  const chronological = (a: OrderRow, b: OrderRow) =>
    (a.order.date + a.order.time).localeCompare(b.order.date + b.order.time) ||
    a.order.id.localeCompare(b.order.id);
  const priority = (row: OrderRow) =>
    row.priority === "Overdue"
      ? 0
      : row.priority === "Review request"
        ? 1
        : row.priority === "Due today"
          ? 2
          : row.priority === "Ready"
            ? 3
            : row.priority === "Upcoming"
              ? 4
              : 5;
  return rows
    .filter(
      (r) =>
        inView(r, filters.view, today) &&
        (filters.status === "All" || r.order.status === filters.status) &&
        (filters.payment === "All" || r.payment === filters.payment) &&
        (!from || r.order.date >= from) &&
        (!to || r.order.date <= to) &&
        (!q ||
          `${r.order.name} #${r.order.id} ${r.order.phone}`
            .toLowerCase()
            .includes(q) ||
          (/^[+\d()\s-]+$/.test(q) &&
            digits.length > 0 &&
            r.order.phone.replace(/\D/g, "").includes(digits))),
    )
    .sort((a, b) => {
      switch (filters.sort) {
        case "soonest":
          return chronological(a, b);
        case "latest":
          return chronological(b, a);
        case "customer":
          return (
            a.order.name.localeCompare(b.order.name) || chronological(a, b)
          );
        case "value":
          return b.order.total - a.order.total || chronological(a, b);
        case "balance":
          return b.balance - a.balance || chronological(a, b);
        default:
          return filters.view === "history"
            ? chronological(b, a)
            : priority(a) - priority(b) || chronological(a, b);
      }
    });
}
export function orderCsv(rows: OrderRow[]) {
  const data: (string | number)[][] = [
    [
      "Reference",
      "Customer",
      "Phone",
      "Service date",
      "Service time",
      "Guests",
      "Order status",
      "Payment status",
      "Total (RM)",
      "Net received (RM)",
      "Balance (RM)",
    ],
  ];
  for (const r of rows) {
    const o = r.order;
    data.push([
      o.id,
      o.name,
      o.phone,
      o.date,
      o.time,
      o.pax,
      o.status,
      r.payment,
      (o.total / 100).toFixed(2),
      (r.received / 100).toFixed(2),
      o.status === "Cancelled" ? "Not due" : (r.balance / 100).toFixed(2),
    ]);
  }
  return data
    .map((row) =>
      row
        .map((value) => {
          const raw = String(value);
          const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(raw) ? "'" + raw : raw;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
