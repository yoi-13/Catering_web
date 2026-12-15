"use client";
import { tone } from "@/lib/metric";
import { useState } from "react";
import { today, money, paid, type Order, type State } from "@/lib/domain";
import { Documents } from "./Documents";
type Open = (o: Order) => void;
export type Edit = { old?: Order; repeat?: Order };
type Start = (e: Edit) => void;
const sum = (os: Order[], fn: (o: Order) => number) =>
  os.reduce((a, o) => a + fn(o), 0);
function profiles(s: State) {
  const groups = new Map<string, Order[]>();
  for (const o of [...s.orders].sort((a, b) =>
    b.created.localeCompare(a.created),
  )) {
    const k =
      o.phone.replace(/\D/g, "").replace(/^60/, "0") +
      "|" +
      o.name.trim().toLowerCase();
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(o);
  }
  return [...groups.values()];
}
export function Customers({
  s,
  open,
  start,
}: {
  s: State;
  open: Open;
  start: Start;
}) {
  const [q, set] = useState("");
  const list = profiles(s).filter(([o]) =>
    (o.name + " " + o.phone).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <section className="panel v2">
      <label>
        Search customers
        <input
          type="search"
          placeholder="Name or phone"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {!list.length && <p>No matching customers.</p>}
      {list.map((os) => {
        const o = os[0],
          valid = os.filter((x) => x.status !== "Cancelled");
        return (
          <details key={o.id}>
            <summary>
              {o.name} · {o.phone} · {os.length} orders
            </summary>
            <p>
              Net received{" "}
              <b
                data-tone={tone(
                  "net",
                  sum(valid, (x) => paid(s, x.id)),
                )}
              >
                {money(sum(valid, (x) => paid(s, x.id)))}
              </b>{" "}
              · Outstanding{" "}
              <b
                data-tone={tone(
                  "balance",
                  sum(valid, (x) => x.total - paid(s, x.id)),
                )}
              >
                {money(sum(valid, (x) => x.total - paid(s, x.id)))}
              </b>
            </p>
            {os.map((x) => (
              <div className="vline" key={x.id}>
                <button className="text-button" onClick={() => open(x)}>
                  {x.date} · {x.status} · {money(x.total)}
                </button>
                <span>{x.address}</span>
                <button
                  className="secondary"
                  onClick={() => start({ repeat: x })}
                >
                  Reorder
                </button>
              </div>
            ))}
          </details>
        );
      })}
    </section>
  );
}
export function Today({
  s,
  open,
  go,
  start,
}: {
  s: State;
  open: Open;
  go: (name: string) => void;
  start: Start;
}) {
  const day = today(),
    [date, set] = useState(day),
    active = s.orders.filter((o) => o.status !== "Cancelled"),
    os = active
      .filter((o) => o.date === date)
      .sort((a, b) => a.time.localeCompare(b.time)),
    pending = active.filter((o) => o.status === "Pending"),
    due = active.filter(
      (o) => o.status !== "Pending" && o.total > paid(s, o.id),
    ),
    late = s.suppliers.flatMap((x) =>
      x.transactions.filter(
        (t) => t.dueDate && t.dueDate < day && t.amount > t.paid,
      ),
    );
  const balance = sum(os, (o) => o.total - paid(s, o.id));
  return (
    <div className="v2">
      <div className="stats">
        {[
          ["Orders", os.length],
          ["Guests", sum(os, (o) => o.pax)],
          ["Order value", money(sum(os, (o) => o.total))],
          ["Outstanding", money(balance), tone("balance", balance)],
        ].map(([label, v, color]) => (
          <div key={label} className="stat">
            <span>{label}</span>
            <strong data-tone={color ?? "neutral"}>{v}</strong>
          </div>
        ))}
      </div>
      <div className="overview-grid">
        <section className="panel">
          <div className="vline">
            <h3>Service schedule</h3>
            <input
              aria-label="Service day"
              type="date"
              value={date}
              onChange={(e) => set(e.target.value || day)}
            />
            <button className="secondary" onClick={() => set(day)}>
              Today
            </button>
          </div>
          {!os.length && <p>No bookings on this date.</p>}
          {os.map((o) => (
            <button className="vline vbook" key={o.id} onClick={() => open(o)}>
              <strong>{o.time}</strong>
              <span>
                {o.name} · {o.pax} guests
              </span>
              <span className={"badge " + o.status.toLowerCase()}>
                {o.status}
              </span>
              <b
                data-tone={
                  o.total === paid(s, o.id)
                    ? "positive"
                    : o.status === "Pending"
                      ? "review"
                      : "urgent"
                }
              >
                {o.total === paid(s, o.id)
                  ? "Paid in full"
                  : money(o.total - paid(s, o.id)) +
                    (o.status === "Pending" ? " pending" : " due")}
              </b>
            </button>
          ))}
        </section>
        <section className="panel">
          <h3>Needs attention</h3>
          {[
            ["Requests to review", pending],
            ["Balances to collect", due],
          ].map(([title, rows]) => {
            const list = rows as Order[];
            return (
              <details key={String(title)} open={list.length > 0}>
                <summary>
                  {String(title)}{" "}
                  <span
                    className="metric-count"
                    data-tone={tone(
                      rows === pending ? "review" : "balance",
                      list.length,
                    )}
                  >
                    {list.length}
                  </span>
                </summary>
                {list
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .slice(0, 5)
                  .map((o) => (
                    <button
                      className="vline vbook"
                      key={o.id}
                      onClick={() => open(o)}
                    >
                      <span>
                        {o.name} · {o.date}
                      </span>
                      <b
                        data-tone={tone(
                          rows === pending ? "review" : "balance",
                          o.total - paid(s, o.id),
                        )}
                      >
                        {money(o.total - paid(s, o.id))}
                      </b>
                    </button>
                  ))}
              </details>
            );
          })}
          <button className="text-button" onClick={() => go("Suppliers")}>
            <span
              className="metric-count"
              data-tone={tone("balance", late.length)}
            >
              {late.length}
            </span>{" "}
            overdue supplier invoices →
          </button>
          <div className="vline">
            <button className="primary" onClick={() => start({})}>
              Create order
            </button>
            <button className="secondary" onClick={() => go("Orders")}>
              All orders
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
export function Quotes({ s, start }: { s: State; start: Start }) {
  return s.quotes?.length ? (
    <details className="panel v2">
      <summary>Draft quotations ({s.quotes.length})</summary>
      {s.quotes.map((o) => (
        <div key={o.id} className="vline">
          <b>
            {o.name} · {o.date} · {money(o.total)}
          </b>
          <Documents s={s} o={o} />
          <button className="secondary" onClick={() => start({ old: o })}>
            Edit or convert
          </button>
        </div>
      ))}
    </details>
  ) : null;
}
export function Editor({
  s,
  edit,
  save,
  cancel,
  busy,
}: {
  s: State;
  edit: Edit;
  save: (data: Record<string, unknown>) => Promise<void>;
  cancel: () => void;
  busy: boolean;
}) {
  const { old, repeat } = edit,
    base = old ?? repeat,
    existing = old && old.status !== "Draft";
  const [id] = useState(() => old?.id ?? crypto.randomUUID()),
    [token] = useState(
      () =>
        old?.token ??
        Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
    );
  const [who, setWho] = useState({
    name: base?.name ?? "",
    phone: base?.phone ?? "",
    address: base?.address ?? "",
  });
  const menu = s.menus
    .map((m) => {
      const item = old?.items.find((i) =>
        i.menuId ? i.menuId === m.id : i.name === m.name,
      );
      return item
        ? { ...m, name: item.name, price: item.price, active: true }
        : m;
    })
    .filter((m) => m.active);
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      menu.map((m) => [
        m.id,
        base?.items.find((i) =>
          i.menuId ? i.menuId === m.id : i.name === m.name,
        )?.qty ?? 0,
      ]),
    ),
  );
  const [delivery, D] = useState(String((old?.delivery ?? 0) / 100)),
    [discount, F] = useState(String((old?.discount ?? 0) / 100)),
    [deposit, P] = useState("0"),
    [error, E] = useState("");
  const cents = (x: string) => Math.round(Number(x) * 100);
  const total =
      menu.reduce((n, m) => n + m.price * qty[m.id], 0) +
      cents(delivery) -
      cents(discount),
    received = paid(s, id);
  const missing =
    base?.items.filter(
      (i) =>
        !menu.some((m) => (i.menuId ? i.menuId === m.id : i.name === m.name)),
    ) ?? [];
  return (
    <form
      className="panel v2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget)),
          draft =
            (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
            "draft";
        if (!Object.values(qty).some((n) => n > 0))
          return E("Select at least one dish.");
        if (draft && cents(deposit))
          return E("Remove the deposit before saving a quotation.");
        if (total <= 0 || total < received + cents(deposit))
          return E(
            "Check the total and payments. Refund any excess before reducing the order.",
          );
        if (
          !window.confirm(
            (draft
              ? "Save quotation (no capacity reserved)"
              : existing
                ? "Save amendment"
                : "Create booking") +
              " for " +
              who.name +
              " on " +
              f.date +
              " at " +
              f.time +
              "?\n" +
              (old
                ? old.date +
                  " at " +
                  old.time +
                  " · " +
                  old.pax +
                  " guests → " +
                  f.date +
                  " at " +
                  f.time +
                  " · " +
                  f.pax +
                  " guests\n" +
                  old.items.map((i) => i.name + " × " + i.qty).join(", ") +
                  " → " +
                  menu
                    .filter((m) => qty[m.id] > 0)
                    .map((m) => m.name + " × " + qty[m.id])
                    .join(", ") +
                  "\n"
                : "") +
              (old ? money(old.total) + " → " : "") +
              money(total) +
              " · Balance " +
              money(total - received - cents(deposit)),
          )
        )
          return;
        try {
          E("");
          await save({
            ...f,
            ...who,
            id,
            token,
            version: old?.version ?? 0,
            pax: Number(f.pax),
            draft,
            total,
            delivery: cents(delivery),
            discount: cents(discount),
            deposit: cents(deposit),
            items: menu
              .filter((m) => qty[m.id] > 0)
              .map((m) => ({ id: m.id, qty: qty[m.id] })),
          });
        } catch (e) {
          E((e as Error).message);
        }
      }}
    >
      {!old && (
        <label>
          Existing customer
          <select
            defaultValue=""
            onChange={(e) => {
              const o = s.orders.find((x) => x.id === e.target.value);
              if (o)
                setWho({ name: o.name, phone: o.phone, address: o.address });
            }}
          >
            <option value="">Enter details below</option>
            {profiles(s).map(([o]) => (
              <option value={o.id} key={o.id}>
                {o.name} · {o.phone}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="three-col">
        {(["name", "phone", "address"] as const).map((k) => (
          <label key={k}>
            {
              { name: "Customer", phone: "Phone", address: "Delivery address" }[
                k
              ]
            }
            <input
              required
              minLength={k === "phone" ? 7 : 1}
              value={who[k]}
              onChange={(e) => setWho({ ...who, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="three-col">
        <label>
          Service date
          <input
            name="date"
            type="date"
            required
            min={today()}
            defaultValue={old?.date}
          />
        </label>
        <label>
          Time
          <input name="time" type="time" required defaultValue={base?.time} />
        </label>
        <label>
          Guests
          <input
            name="pax"
            type="number"
            min={s.settings.minPax}
            max={10000}
            required
            defaultValue={base?.pax ?? s.settings.minPax}
          />
        </label>
      </div>
      <label>
        Delivery and dietary notes
        <textarea name="note" defaultValue={base?.note} />
      </label>
      <h3>À la carte</h3>
      {missing.length > 0 && (
        <p role="alert">
          Unavailable: {missing.map((i) => i.name).join(", ")}. Review
          alternatives before saving.
        </p>
      )}
      {menu.map((m) => (
        <div className="vline" key={m.id}>
          <span>
            {m.name} · {money(m.price)}
          </span>
          <input
            aria-label={m.name + " portions"}
            type="number"
            min="0"
            max="10000"
            value={qty[m.id] || ""}
            placeholder="0"
            onChange={(e) => setQty({ ...qty, [m.id]: Number(e.target.value) })}
          />
          <b>{money(m.price * qty[m.id])}</b>
        </div>
      ))}
      <div className="three-col">
        {(
          [
            ["Delivery", delivery, D],
            ["Discount", discount, F],
            ["Deposit received", deposit, P],
          ] as const
        ).map(([label, value, set]) =>
          existing && set === P ? null : (
            <label key={label}>
              {label} (RM)
              <input
                type="number"
                min="0"
                step=".01"
                value={value}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          ),
        )}
      </div>
      <label>
        Payment method
        <select name="method" defaultValue={base?.method}>
          <option value="transfer">Bank transfer</option>
          <option value="qr">QR payment</option>
          <option value="cash">Cash</option>
        </select>
      </label>
      <div className="vline">
        <span>
          {old && "Original " + money(old.total) + " · "}Paid {money(received)}
        </span>
        <strong>
          Total {money(total)} · Due{" "}
          <span data-tone={tone("balance", total - received - cents(deposit))}>
            {money(total - received - cents(deposit))}
          </span>
        </strong>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="vline">
        <button disabled={busy} className="primary">
          {existing
            ? "Save amendment"
            : cents(deposit)
              ? "Confirm with deposit"
              : "Create pending order"}
        </button>
        {!existing && (
          <button disabled={busy} value="draft" className="secondary">
            Save quotation
          </button>
        )}
        <button
          type="button"
          className="text-button"
          disabled={busy}
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
