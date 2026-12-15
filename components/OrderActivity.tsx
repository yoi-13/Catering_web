import { History, ArrowRight, ChevronDown } from "lucide-react";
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
export function OrderActivity({ entries }: { entries: Event[] }) {
  return (
    <details className="activity">
      <summary>
        <History size={18} />
        Order activity <small>{entries.length}</small>
        <ChevronDown size={17} />
      </summary>
      {!entries.length && <p>No activity recorded yet.</p>}
      <ol>
        {entries.map((a, i) => {
          const rows = changesFor(a);
          return (
            <li key={i}>
              <header>
                <b>{titles[a.action] ?? "Order updated"}</b>
                <time dateTime={a.at}>
                  {new Date(a.at).toLocaleString("en-MY", {
                    timeZone: "Asia/Kuala_Lumpur",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
              </header>
              {a.actor && <small>By {a.actor}</small>}
              {!!rows.length && (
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
              )}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
