import { useState } from "react";
import { malaysiaDay } from "@/lib/order-workspace";
import {
  History,
  ArrowRight,
  ChevronDown,
  Check,
  Clock,
  CookingPot,
  CircleCheck,
  CircleX,
  Receipt,
  PencilLine,
  ClipboardList,
} from "lucide-react";
import { money, type State } from "@/lib/domain";
type Event = State["audit"][number];
type Change = { label: string; before?: string; after: string };
const labels: Record<string, string> = {
  name: "Customer",
  phone: "Phone",
  address: "Delivery address",
  date: "Service date",
  time: "Serving time",
  pax: "Guests",
  note: "Notes",
  method: "Payment method",
  discount: "Discount",
  delivery: "Delivery fee",
  total: "Total",
  status: "Status",
};
const titles: Record<string, string> = {
  created: "Order created",
  checkout: "Order requested",
  create: "Order created",
  amend: "Order amended",
  quotation: "Quotation saved",
  entry: "Transaction recorded",
  confirm: "Booking confirmed",
  status: "Status changed",
};
const format = (k: string, v: unknown) => {
  if (v === "-" || v == null || v === "") return "—";
  if (["discount", "delivery", "total"].includes(k) && typeof v === "number")
    return money(v);
  if (k === "method")
    return (
      (
        { cash: "Cash", transfer: "Bank transfer", qr: "QR payment" } as Record<
          string,
          string
        >
      )[String(v)] ?? String(v)
    );
  if (k === "time" && typeof v === "string" && /^\d\d:\d\d$/.test(v))
    return new Date("2000-01-01T" + v + ":00Z").toLocaleTimeString("en-US", {
      timeZone: "UTC",
      hour: "numeric",
      minute: "2-digit",
    });
  return String(v);
};
type Dish = { name: string; menuId?: string; qty: number; price: number };
function dishes(v: unknown): Dish[] {
  return Array.isArray(v)
    ? v.filter(
        (x) =>
          x &&
          typeof x.name === "string" &&
          Number.isFinite(x.qty) &&
          Number.isFinite(x.price),
      )
    : [];
}
export function changesFor(a: Event): Change[] {
  if (
    a.action === "create" ||
    (a.action === "quotation" &&
      !a.changes?.some((c) => !c.includes(': "-" → ')))
  )
    return [];
  const rows: Change[] = [];
  if (a.action === "entry" || a.action === "confirm") {
    const [amount, ref] = a.changes ?? [];
    if (amount && Number.isFinite(Number(amount)))
      rows.push({ label: "Amount", after: money(Number(amount)) });
    if (ref) rows.push({ label: "Reference", after: ref });
    return rows;
  }
  if (a.action === "status")
    return a.changes?.[0] ? [{ label: "Status", after: a.changes[0] }] : [];
  for (const raw of a.changes ?? []) {
    const colon = raw.indexOf(": "),
      k = raw.slice(0, colon),
      value = raw.slice(colon + 2);
    if (colon < 0 || (!Object.hasOwn(labels, k) && k !== "items")) continue;
    for (const match of value.matchAll(/ → /g)) {
      try {
        const prev = JSON.parse(value.slice(0, match.index)),
          next = JSON.parse(value.slice(match.index! + 3));
        if (k === "items") {
          const old = dishes(prev),
            now = dishes(next);
          const describe = (x: Dish) => x.qty + " × " + money(x.price);
          for (const item of now) {
            const idx = old.findIndex((x) =>
              x.menuId && item.menuId
                ? x.menuId === item.menuId
                : x.name === item.name,
            );
            const prior = idx < 0 ? null : old.splice(idx, 1)[0];
            if (
              !prior ||
              prior.qty !== item.qty ||
              prior.price !== item.price ||
              prior.name !== item.name
            )
              rows.push({
                label: item.name,
                before: prior ? describe(prior) : "Not ordered",
                after: describe(item),
              });
          }
          for (const item of old)
            rows.push({
              label: item.name,
              before: describe(item),
              after: "Removed",
            });
        } else if (prev !== next && !(prev === "-" && next === 0))
          rows.push({
            label: labels[k],
            before: format(k, prev),
            after: format(k, next),
          });
        break;
      } catch {
        continue;
      }
    }
  }
  return rows;
}
const stages: Record<string, [string, string, typeof Check]> = {
  Pending: [
    "Awaiting confirmation",
    "Review the request and verify payment.",
    Clock,
  ],
  Confirmed: ["Booking confirmed", "Next: start food preparation.", Check],
  Preparing: ["Preparing", "Next: mark completed after handover.", CookingPot],
  Completed: ["Completed", "Catering service is complete.", CircleCheck],
  Cancelled: ["Cancelled", "No further preparation is scheduled.", CircleX],
};
function stamp(at: string) {
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return ["Date unavailable", ""];
  const day = malaysiaDay(date);
  return [
    day === malaysiaDay() ? "Today" : day.split("-").reverse().join("-"),
    date.toLocaleTimeString("en-GB", {
      timeZone: "Asia/Kuala_Lumpur",
      hour: "2-digit",
      minute: "2-digit",
    }),
  ];
}
function describe(a: Event) {
  const status = a.action === "status" ? a.changes?.[0] : undefined;
  const tx = a.transaction;
  const title = status
    ? (
        {
          Preparing: "Food preparation started",
          Completed: "Order completed",
          Cancelled: "Order cancelled",
          Confirmed: "Booking confirmed",
        } as Record<string, string>
      )[status]
    : a.action === "entry" && tx
      ? tx.kind === "refund"
        ? "Refund recorded"
        : "Payment received"
      : titles[a.action];
  const Icon =
    status && stages[status]
      ? stages[status][2]
      : a.action === "confirm"
        ? Check
        : a.action === "entry"
          ? Receipt
          : a.action === "amend"
            ? PencilLine
            : ClipboardList;
  const rows = changesFor(a);
  const text = tx
    ? [
        a.action === "entry" ? "" : "Payment received",
        money(tx.amount),
        tx.method,
        tx.reference,
      ]
        .filter(Boolean)
        .join(" · ")
    : a.action === "checkout"
      ? "Customer submitted a catering request."
      : a.action === "create"
        ? "Booking entered by the team."
        : a.action === "entry" || a.action === "confirm"
          ? rows
              .filter((r) => r.label !== "Amount" || Number(a.changes?.[0]) > 0)
              .map((r) => r.after)
              .join(" · ")
          : a.action === "amend"
            ? rows.map((r) => r.label).join(", ")
            : "";
  return {
    title: title ?? "Order updated",
    Icon,
    text,
    rows: ["amend", "quotation"].includes(a.action) ? rows : [],
  };
}
export function OrderActivity({
  entries,
  order,
}: {
  entries: Event[];
  order?: Pick<State["orders"][number], "created" | "status">;
}) {
  const [all, setAll] = useState(false);
  const history = [...entries];
  if (
    order?.created &&
    !history.some((a) => ["checkout", "quotation", "create"].includes(a.action))
  )
    history.push({ action: "created", at: order.created });
  history.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const stage = order && stages[order.status];
  const StageIcon = stage?.[2] ?? History;
  return (
    <section className="activity" aria-label="Order tracking">
      <header className="track-head">
        <StageIcon size={22} />
        <div>
          <small>Order activity</small>
          <b>{stage?.[0] ?? "Order history"}</b>
          {stage && <span>{stage[1]}</span>}
        </div>
      </header>
      {!history.length && <p>No activity recorded yet.</p>}
      <ol>
        {(all ? history : history.slice(0, 4)).map((a, i) => {
          const { title, Icon, text, rows } = describe(a),
            [day, time] = stamp(a.at);
          return (
            <li key={a.at + a.action + i}>
              <time dateTime={a.at}>
                {day}
                <b>{time}</b>
              </time>
              <span className="track-icon" aria-hidden="true">
                <Icon size={15} />
              </span>
              <div className="track-copy">
                <b>{title}</b>
                {text && <span>{text}</span>}
                {a.actor && (
                  <small>
                    {a.actor === "Customer" ? "Customer" : "By " + a.actor}
                  </small>
                )}
                {rows.length > 0 && (
                  <details>
                    <summary>View changes ({rows.length})</summary>
                    <dl>
                      {rows.map((r, j) => (
                        <div key={j}>
                          <dt>{r.label}</dt>
                          <dd>
                            {r.before && (
                              <>
                                <span>{r.before}</span>
                                <ArrowRight aria-label="changed to" size={14} />
                              </>
                            )}
                            <strong>{r.after}</strong>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {history.length > 4 && (
        <button
          className="track-more"
          type="button"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show less" : "See more (" + (history.length - 4) + ")"}
          <ChevronDown size={16} />
        </button>
      )}
    </section>
  );
}
