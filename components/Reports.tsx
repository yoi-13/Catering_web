"use client";
import { tone } from "@/lib/metric";
import { useMemo, useState } from "react";
import { BarChart3, Printer } from "lucide-react";
import { today, money, monthlyReport, paid, type State } from "@/lib/domain";

const currentMonth = () => today().slice(0, 7);
const printReport = (section: string) => {
  document.body.dataset.printReport = section;
  window.print();
  setTimeout(() => delete document.body.dataset.printReport, 250);
};

export function Reports({ state }: { state: State }) {
  const [month, setMonth] = useState(currentMonth());
  const [from, F] = useState(""),
    [to, T] = useState("");
  const custom = !!from && !!to && from <= to;
  const report = useMemo(
    () =>
      monthlyReport(
        structuredClone(state),
        month,
        custom ? from : "",
        custom ? to : "",
      ),
    [state, month, from, to],
  );
  const label = custom
    ? from + " to " + to
    : new Date(month + "-01T12:00:00").toLocaleString("en-MY", {
        month: "long",
        year: "numeric",
      });
  const dishes = new Map<string, { qty: number; amount: number }>();
  const aging = [0, 0, 0, 0];
  for (const o of report.orders) {
    if (o.status === "Pending") continue;
    const age = (Date.parse(today()) - Date.parse(o.date)) / 86400000;
    aging[age <= 0 ? 0 : age <= 7 ? 1 : age <= 30 ? 2 : 3] +=
      o.total - paid(state, o.id);
    for (const i of o.items) {
      const d = dishes.get(i.name) ?? { qty: 0, amount: 0 };
      d.qty += i.qty;
      d.amount += i.qty * i.price;
      dishes.set(i.name, d);
    }
  }
  const trend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date((custom ? to.slice(0, 7) : month) + "-01T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + i - 5);
    const m = d.toISOString().slice(0, 7);
    const r = monthlyReport(structuredClone(state), m);
    return { m, received: r.received, cost: r.expenses, net: r.netCash };
  });
  const chart = [
    ["Order value", report.orderValue, "green"],
    ["Cash received", report.received, "sage"],
    ["Suppliers", report.supplierPaid, "gold"],
    ["Payroll", report.payrollPaid, "terracotta"],
    ["Other costs", report.otherExpenses, "grey"],
  ] as const;
  const max = Math.max(...chart.map((x) => Math.abs(x[1])), 1);
  const statuses = ["Pending", "Confirmed", "Preparing", "Completed"].map(
    (status) => ({
      status,
      count: report.orders.filter((o) => o.status === status).length,
    }),
  );
  return (
    <div className="report" id="monthly-report">
      <div className="vline no-print">
        <label>
          Custom start
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => F(e.target.value)}
          />
        </label>
        <label>
          Custom end
          <input
            type="date"
            min={from}
            value={to}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        {(from || to) && (
          <button
            className="secondary"
            onClick={() => {
              F("");
              T("");
            }}
          >
            Clear range
          </button>
        )}
        {(from || to) && !custom && (
          <span role="status">
            Choose a valid start and end. Showing monthly results.
          </span>
        )}
      </div>
      <div className="report-controls no-print">
        <label>
          Reporting month
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value || currentMonth());
              F("");
              T("");
            }}
          />
        </label>
        <div className="row">
          <button className="secondary" onClick={() => printReport("full")}>
            <Printer size={16} /> Print full report
          </button>
          <button className="text-button" onClick={() => printReport("orders")}>
            Print orders
          </button>
          <button
            className="text-button"
            onClick={() => printReport("suppliers")}
          >
            Print suppliers
          </button>
          <button
            className="text-button"
            onClick={() => printReport("payroll")}
          >
            Print payroll
          </button>
        </div>
      </div>
      <header className="report-cover">
        <div>
          <p className="eyebrow">BUSINESS REPORT</p>
          <h2>{label}</h2>
          <p>
            {state.settings.company} · Prepared {today()}
          </p>
        </div>
        <div className="report-mark">
          <BarChart3 />
          <span>Management report</span>
        </div>
      </header>
      <section
        className="panel v2 report-section"
        data-report-section="summary"
      >
        <h3>Cash trend · six calendar months</h3>
        <p>
          Receipts less refunds, expenses and net cash movement — not profit.
        </p>
        {trend.map((t) => (
          <div className="vline" key={t.m}>
            <b>{t.m}</b>
            <span data-tone={tone("net", t.received)}>
              In {money(t.received)}
            </span>
            <span data-tone={tone("expense", t.cost)}>Out {money(t.cost)}</span>
            <strong data-tone={tone("net", t.net)}>Net {money(t.net)}</strong>
          </div>
        ))}
        <p>
          Net change from previous month:{" "}
          <b data-tone={tone("net", trend[5].net - trend[4].net)}>
            {money(trend[5].net - trend[4].net)}
          </b>
        </p>
        <h3>
          Confirmed order value:{" "}
          {money(
            report.orders
              .filter((o) => o.status !== "Pending")
              .reduce((n, o) => n + o.total, 0),
          )}
        </h3>
        <h3>Confirmed dishes · before fees and discounts</h3>
        {[...dishes]
          .sort((a, b) => b[1].qty - a[1].qty)
          .slice(0, 10)
          .map(([name, x]) => (
            <div className="vline" key={name}>
              <b>{name}</b>
              <span>{x.qty} portions</span>
              <span>{money(x.amount)}</span>
            </div>
          ))}
        <h3>Open balances by time since service</h3>
        {aging.map((n, i) => (
          <div className="vline" key={i}>
            <span>
              {["Today or later", "1–7 days", "8–30 days", "31+ days"][i]}
            </span>
            <b data-tone={tone("balance", n)}>{money(n)}</b>
          </div>
        ))}
        <h3>Unpaid supplier invoices · all dates</h3>
        {state.suppliers
          .flatMap((x) =>
            x.transactions
              .filter((t) => t.amount > t.paid)
              .map((t) => ({ name: x.name, t })),
          )
          .sort((a, b) =>
            (a.t.dueDate || "z").localeCompare(b.t.dueDate || "z"),
          )
          .map(({ name, t }) => (
            <div className="vline" key={t.id}>
              {name} · {t.reference} · {t.dueDate || "No due date"} ·{" "}
              <b data-tone="urgent">
                {money(t.amount - t.paid)}{" "}
                {t.dueDate && t.dueDate < today() ? "overdue" : "due"}
              </b>
            </div>
          ))}
      </section>
      <section
        className="report-section report-summary"
        data-report-section="summary"
      >
        <div className="stats report-kpis">
          <ReportStat
            label="Order value"
            value={money(report.orderValue)}
            color={tone("info", report.orderValue)}
            note={`${report.orders.length} non-cancelled orders`}
          />
          <ReportStat
            label="Cash received"
            value={money(report.received)}
            color={tone("net", report.received)}
            note="Payments less refunds"
          />
          <ReportStat
            label="Operating expenses"
            value={money(report.expenses)}
            color={tone("expense", report.expenses)}
            note="Suppliers, payroll and other"
          />
          <ReportStat
            label="Net cash movement"
            value={money(report.netCash)}
            color={tone("net", report.netCash)}
            note={
              report.netCash === 0
                ? "No net change"
                : report.netCash > 0
                  ? "Positive cash flow"
                  : "Negative cash flow"
            }
          />
        </div>
        <div className="report-grid">
          <div className="panel report-chart">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">FINANCIAL PROFILE</p>
                <h3>Income and spending</h3>
              </div>
            </div>
            <div className="bar-chart">
              {chart.map(([name, value, color]) => (
                <div className="bar-row" key={name}>
                  <span>{name}</span>
                  <div className="bar-track">
                    <i
                      className={`bar-fill ${color}`}
                      data-tone={tone(
                        color === "sage"
                          ? "net"
                          : color === "green"
                            ? "info"
                            : "expense",
                        value,
                      )}
                      style={{
                        width: `${Math.max(value ? 4 : 0, (Math.abs(value) / max) * 100)}%`,
                      }}
                    />
                  </div>
                  <b
                    data-tone={tone(
                      color === "sage"
                        ? "net"
                        : color === "green"
                          ? "info"
                          : "expense",
                      value,
                    )}
                  >
                    {money(value)}
                  </b>
                </div>
              ))}
            </div>
          </div>
          <div className="panel report-insight">
            <p className="eyebrow">OPERATING SNAPSHOT</p>
            <h3>{report.guests} guests served</h3>
            <dl>
              <div>
                <dt>Average order</dt>
                <dd>
                  {money(
                    report.orders.length
                      ? Math.round(report.orderValue / report.orders.length)
                      : 0,
                  )}
                </dd>
              </div>
              <div>
                <dt>Customer balances</dt>
                <dd data-tone={tone("balance", report.outstanding)}>
                  {money(report.outstanding)}
                </dd>
              </div>
              <div>
                <dt>Supplier invoices</dt>
                <dd>{report.supplierTransactions.length}</dd>
              </div>
              <div>
                <dt>Payroll records</dt>
                <dd>{report.payroll.length}</dd>
              </div>
            </dl>
            <div className="status-strip">
              {statuses.map((x) => (
                <span key={x.status}>
                  <b
                    data-tone={tone(
                      x.status === "Pending"
                        ? "review"
                        : x.status === "Completed"
                          ? "paid"
                          : "info",
                      x.count,
                    )}
                  >
                    {x.count}
                  </b>
                  {x.status}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="panel report-section" data-report-section="orders">
        <ReportHeading
          title="Orders"
          subtitle={`${report.orders.length} events in ${label}`}
          onPrint={() => printReport("orders")}
        />
        <div className="report-table">
          <div className="report-row report-table-head">
            <span>Date / reference</span>
            <span>Customer</span>
            <span>Event</span>
            <span>Status</span>
            <span className="number">Value</span>
            <span className="number">Received</span>
          </div>
          {report.orders.map((order) => (
            <div className="report-row" key={order.id}>
              <span>
                {order.date}
                <small>{order.id.slice(0, 8).toUpperCase()}</small>
              </span>
              <span>
                {order.name}
                <small>{order.phone}</small>
              </span>
              <span>
                {order.pax} guests<small>{order.time}</small>
              </span>
              <span>{order.status}</span>
              <span className="number">{money(order.total)}</span>
              <span
                className="number"
                data-tone={tone("net", paid(state, order.id))}
              >
                {money(paid(state, order.id))}
              </span>
            </div>
          ))}
          {!report.orders.length && (
            <p className="empty-report">No orders for this period.</p>
          )}
        </div>
        <div className="report-total">
          <span>Order value</span>
          <strong>{money(report.orderValue)}</strong>
        </div>
      </section>
      <section className="panel report-section" data-report-section="suppliers">
        <ReportHeading
          title="Supplier transactions"
          subtitle={`${report.supplierTransactions.length} invoices in ${label}`}
          onPrint={() => printReport("suppliers")}
        />
        <div className="report-table">
          <div className="report-row report-table-head five">
            <span>Date / invoice</span>
            <span>Supplier</span>
            <span>Items</span>
            <span className="number">Total</span>
            <span className="number">Outstanding</span>
          </div>
          {report.supplierTransactions.map(({ supplier, transaction }) => (
            <div className="report-row five" key={transaction.id}>
              <span>
                {transaction.invoiceDate}
                <small>{transaction.reference}</small>
              </span>
              <span>
                {supplier.name}
                <small>{supplier.contact}</small>
              </span>
              <span>{transaction.lines.length || "—"}</span>
              <span className="number">{money(transaction.amount)}</span>
              <span
                className="number"
                data-tone={tone(
                  "balance",
                  transaction.amount - transaction.paid,
                )}
              >
                {money(transaction.amount - transaction.paid)}
              </span>
            </div>
          ))}
          {!report.supplierTransactions.length && (
            <p className="empty-report">
              No supplier transactions for this period.
            </p>
          )}
        </div>
        <div className="report-total">
          <span>Supplier cash paid this period</span>
          <strong data-tone={tone("expense", report.supplierPaid)}>
            {money(report.supplierPaid)}
          </strong>
        </div>
      </section>
      <section className="panel report-section" data-report-section="payroll">
        <ReportHeading
          title="Payroll"
          subtitle={`${report.payroll.length} payments in ${label}`}
          onPrint={() => printReport("payroll")}
        />
        <div className="report-table">
          <div className="report-row report-table-head five">
            <span>Paid / period</span>
            <span>Worker</span>
            <span>Type</span>
            <span>Adjustments</span>
            <span className="number">Net paid</span>
          </div>
          {report.payroll.map(({ worker, payment }) => (
            <div className="report-row five" key={payment.id}>
              <span>
                {payment.date}
                <small>{payment.period}</small>
              </span>
              <span>
                {worker.name}
                <small>{worker.contact}</small>
              </span>
              <span>
                {worker.workerType}
                <small>{worker.basis}</small>
              </span>
              <span>
                OT{" "}
                {money(
                  Math.round(payment.overtimeHours * payment.overtimeRate),
                )}
                <small>
                  Bonus {money(payment.bonus)} · Advance{" "}
                  {money(payment.advance)} · Deduction{" "}
                  {money(payment.deduction)}
                </small>
              </span>
              <span className="number">{money(payment.amount)}</span>
            </div>
          ))}
          {!report.payroll.length && (
            <p className="empty-report">No payroll payments for this period.</p>
          )}
        </div>
        <div className="report-total">
          <span>Total payroll paid</span>
          <strong data-tone={tone("expense", report.payrollPaid)}>
            {money(report.payrollPaid)}
          </strong>
        </div>
      </section>
      <section className="panel report-section" data-report-section="summary">
        <ReportHeading
          title="Transaction ledger"
          subtitle="Cash movement recorded during the period"
        />
        <div className="report-table">
          <div className="report-row report-table-head five">
            <span>Date</span>
            <span>Type</span>
            <span>Category</span>
            <span>Reference / note</span>
            <span className="number">Amount</span>
          </div>
          {report.entries.map((entry) => (
            <div className="report-row five" key={entry.id}>
              <span>{entry.date}</span>
              <span>{entry.kind}</span>
              <span>{entry.category}</span>
              <span>
                {entry.reference}
                <small>{entry.note}</small>
              </span>
              <span
                className="number"
                data-tone={tone(
                  entry.kind === "payment" ? "net" : entry.kind,
                  entry.amount,
                )}
              >
                {entry.kind === "expense" || entry.kind === "refund"
                  ? "−"
                  : "+"}
                {money(entry.amount)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ReportStat({
  color,
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  color: string;
  note: string;
}) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong data-tone={color}>{value}</strong>
      <small>{note}</small>
    </div>
  );
}
function ReportHeading({
  title,
  subtitle,
  onPrint,
}: {
  title: string;
  subtitle: string;
  onPrint?: () => void;
}) {
  return (
    <div className="panel-heading report-heading">
      <div>
        <h3>{title}</h3>
        <p className="muted">{subtitle}</p>
      </div>
      {onPrint && (
        <button className="text-button no-print" onClick={onPrint}>
          <Printer size={15} /> Print section
        </button>
      )}
    </div>
  );
}
