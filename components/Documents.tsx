"use client";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { money, paid, today, type State, type Order } from "@/lib/domain";
export function Documents({ s, o }: { s: State; o: Order }) {
  const ledger = s.entries
      .filter((e) => e.orderId === o.id && e.kind !== "expense")
      .sort((a, b) => a.date.localeCompare(b.date)),
    net = paid(s, o.id);
  function show(kind: string) {
    const w = window.open("", "_blank");
    if (!w) return alert("Allow pop-ups to open this document.");
    w.opener = null;
    const number =
      kind.slice(0, 3).toUpperCase() +
      "-" +
      o.id.toUpperCase() +
      "-V" +
      (o.version ?? 0) +
      "-" +
      ledger.length;
    w.document.title = number;
    const style = w.document.createElement("style");
    style.textContent =
      "body{max-width:780px;padding:4%;margin:auto;color:#292326;font:15px/1.6 Arial;overflow-wrap:anywhere}header{border-bottom:2px solid #c5a46d;color:#782f40}h1,h2{font-family:Georgia}table{width:100%;border-collapse:collapse}th,td{padding:9px;border-bottom:1px solid #ded3cb;text-align:right}td:first-child,th:first-child{text-align:left}tr{break-inside:avoid}button{padding:12px;background:#782f40;color:white;border:0;border-radius:6px}footer{border-top:1px solid #c5a46d;margin-top:30px}@media print{button{display:none}body{padding:0;font-size:11pt}}";
    w.document.head.append(style);
    const root = createRoot(w.document.body);
    flushSync(() =>
      root.render(
        <>
          <button onClick={() => w.print()}>Print / Save as PDF</button>
          <header>
            <h2>gather. · {s.settings.company}</h2>
            <h1>{kind}</h1>
            <p>
              {number} · Issued {today()}
            </p>
          </header>
          <p>
            <b>{o.name}</b> · {o.phone}
            <br />
            {o.address}
            <br />
            {o.date} at {o.time} · {o.pax} guests
          </p>
          <table>
            <thead>
              <tr>
                <th>Dish</th>
                <th>Portions</th>
                <th>Unit</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((x, i) => (
                <tr key={i}>
                  <td>{x.name}</td>
                  <td>{x.qty}</td>
                  <td>{money(x.price)}</td>
                  <td>{money(x.price * x.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            Delivery {money(o.delivery ?? 0)} · Discount{" "}
            {money(o.discount ?? 0)}
          </p>
          <h2>Total {money(o.total)}</h2>
          {ledger.length > 0 && (
            <>
              <h3>Transaction history</h3>
              {ledger.map((e) => (
                <p key={e.id}>
                  {e.date} · {e.category} · {e.kind} · {money(e.amount)}{" "}
                  {e.reference}
                </p>
              ))}
            </>
          )}
          <b>
            Net received {money(net)} · Balance {money(o.total - net)}
          </b>
          <footer>
            {kind === "Quotation"
              ? "Quotation only. This document does not confirm a booking."
              : kind === "Receipt"
                ? "Cumulative receipt for the transactions shown above."
                : o.total > net && (
                    <p>
                      Bank transfer: {s.settings.bank} · {s.settings.holder} ·{" "}
                      {s.settings.account}
                    </p>
                  )}
          </footer>
        </>,
      ),
    );
  }
  return (
    <div className="row wrap">
      {[
        "Quotation",
        ...(o.status !== "Draft" && o.status !== "Cancelled"
          ? ["Invoice"]
          : []),
        ...(ledger.some((e) => e.kind === "payment") ? ["Receipt"] : []),
      ].map((k) => (
        <button className="secondary" key={k} onClick={() => show(k)}>
          {k}
        </button>
      ))}
    </div>
  );
}
