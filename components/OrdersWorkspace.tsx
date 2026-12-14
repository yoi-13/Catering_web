"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  X,
  ArrowRight,
  SlidersHorizontal,
  CalendarDays,
  ClipboardList,
} from "lucide-react";
import { money, jobSteps, type Order, type State } from "@/lib/domain";
import {
  defaults,
  filterRows,
  inView,
  malaysiaDay,
  orderCsv,
  orderRows,
  views,
  type OrderFilters,
  type OrderRow,
  type OrderView,
  type OrderSort,
  type DateFilter,
} from "@/lib/order-workspace";
import { ReceiptLink } from "./Accounting";

type Props = {
  state: State;
  busy: boolean;
  notice: string;
  initialStatus: string;
  onConfirm: (o: Order) => void;
  onStatus: (o: Order, status: string) => Promise<void>;
  onJob: (o: Order) => void;
  onPayment: (o: Order) => void;
};
const dateText = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const methodName = (method: string) =>
  (
    ({ transfer: "Bank transfer", qr: "QR payment", cash: "Cash" }) as Record<
      string,
      string
    >
  )[method] || method;
const ref = (o: Order) => `#${o.id.slice(0, 8).toUpperCase()}`;
const nextStatus = (o: Order) =>
  (
    ({
      Pending: "Confirmed",
      Confirmed: "Preparing",
      Preparing: "Completed",
    }) as Record<string, string>
  )[o.status];
const actionName = (status: string) =>
  status === "Confirmed"
    ? "Confirm & record payment"
    : status === "Preparing"
      ? "Start preparation"
      : "Mark completed";
const paymentBadge = (r: OrderRow) => (
  <span
    className={`badge order-payment-badge ${r.payment === "Paid in full" ? "paid" : r.payment === "Part paid" ? "partial" : "unpaid"}`}
  >
    {r.payment}
  </span>
);
const statusBadge = (o: Order) => (
  <span className={`badge ${o.status.toLowerCase()}`}>{o.status}</span>
);
const priorityLabel = (r: OrderRow) =>
  r.priority && r.priority !== "Upcoming" ? (
    <small
      className={`order-priority-label ${r.priority === "Overdue" ? "overdue" : r.priority === "Review request" ? "review" : r.priority === "Ready" ? "ready" : "due-today"}`}
    >
      {r.priority}
    </small>
  ) : null;

export default function OrdersWorkspace({
  state,
  busy,
  notice,
  initialStatus,
  onConfirm,
  onStatus,
  onJob,
  onPayment,
}: Props) {
  const [filters, setFilters] = useState<OrderFilters>({
    ...defaults,
    status: initialStatus,
  });
  const [page, setPage] = useState(1),
    [size, setSize] = useState(25),
    [selected, setSelected] = useState<Set<string>>(new Set()),
    [activeId, setActiveId] = useState<string | null>(null),
    [advanced, setAdvanced] = useState(initialStatus !== "All");
  const today = malaysiaDay();
  const rows = useMemo(() => orderRows(state, today), [state, today]);
  const filtered = useMemo(
    () => filterRows(rows, filters, today),
    [rows, filters, today],
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        views.map((v) => [
          v.id,
          rows.filter((r) => inView(r, v.id, today)).length,
        ]),
      ),
    [rows, today],
  );
  const maxPage = Math.max(1, Math.ceil(filtered.length / size)),
    currentPage = Math.min(page, maxPage);
  const pageRows = filtered.slice((currentPage - 1) * size, currentPage * size),
    selectedRows = filtered.filter((r) => selected.has(r.order.id));
  const active = rows.find((r) => r.order.id === activeId);
  const allChecked =
    pageRows.length > 0 && pageRows.every((r) => selected.has(r.order.id));
  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current)
      selectAllRef.current.indeterminate =
        !allChecked && pageRows.some((r) => selected.has(r.order.id));
  }, [allChecked, pageRows, selected]);
  const update = (patch: Partial<OrderFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
    setSelected(new Set());
  };
  const chooseView = (view: OrderView) => {
    setFilters({ ...defaults, view });
    setPage(1);
    setSelected(new Set());
  };
  const selectRow = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const togglePage = () =>
    setSelected((prev) => {
      const n = new Set(prev);
      for (const r of pageRows) {
        if (allChecked) n.delete(r.order.id);
        else n.add(r.order.id);
      }
      return n;
    });
  const download = () => {
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + orderCsv(filtered)], {
        type: "text/csv;charset=utf-8;",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `gather-orders-${today}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const print = () => {
    if (!selectedRows.length) return;
    document.body.dataset.printOrders = "true";
    try {
      window.print();
    } finally {
      setTimeout(() => delete document.body.dataset.printOrders, 250);
    }
  };
  const filtersOn =
    filters.status !== "All" ||
    filters.payment !== "All" ||
    filters.dates !== "any" ||
    filters.query !== "";
  return (
    <>
      <div className="orders-screen">
        <nav className="order-view-nav" aria-label="Order working views">
          {views.map((v) => (
            <button
              key={v.id}
              aria-pressed={filters.view === v.id}
              className={filters.view === v.id ? "selected" : ""}
              onClick={() => chooseView(v.id)}
            >
              {v.label}
              <span>{counts[v.id]}</span>
            </button>
          ))}
        </nav>
        <section className="order-workspace-panel">
          <div className="order-control-bar">
            <label className="search order-search">
              <Search size={18} />
              <input
                aria-label="Search orders"
                placeholder="Search this view: customer, phone or reference"
                value={filters.query}
                onChange={(e) => update({ query: e.target.value })}
              />
            </label>
            <button
              className="secondary"
              aria-expanded={advanced}
              onClick={() => setAdvanced((x) => !x)}
            >
              <SlidersHorizontal size={16} /> Filters{" "}
              {filtersOn && <span className="filter-dot" />}
            </button>
            <label className="order-sort">
              <span>Sort</span>
              <select
                aria-label="Sort orders"
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value as OrderSort })}
              >
                <option value="priority">Recommended</option>
                <option value="soonest">Service date: earliest</option>
                <option value="latest">Service date: latest</option>
                <option value="customer">Customer A–Z</option>
                <option value="value">Highest order value</option>
                <option value="balance">Highest balance</option>
              </select>
            </label>
            <button
              className="secondary order-export"
              disabled={!filtered.length}
              onClick={download}
            >
              <Download size={16} /> Export CSV
            </button>
          </div>
          {advanced && (
            <div className="order-filter-fields">
              <label>
                Service date
                <select
                  value={filters.dates}
                  onChange={(e) =>
                    update({ dates: e.target.value as DateFilter })
                  }
                >
                  <option value="any">Any date</option>
                  <option value="today">Today</option>
                  <option value="tomorrow">Tomorrow</option>
                  <option value="week">This week</option>
                  <option value="month">This month</option>
                  <option value="custom">Custom range</option>
                </select>
              </label>
              <label>
                Order status
                <select
                  value={filters.status}
                  onChange={(e) => update({ status: e.target.value })}
                >
                  {[
                    "All",
                    "Pending",
                    "Confirmed",
                    "Preparing",
                    "Completed",
                    "Cancelled",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Payment status
                <select
                  value={filters.payment}
                  onChange={(e) => update({ payment: e.target.value })}
                >
                  {["All", "Unpaid", "Part paid", "Paid in full"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {filters.dates === "custom" && (
                <>
                  <label>
                    From
                    <input
                      type="date"
                      value={filters.from}
                      max={filters.to || undefined}
                      onChange={(e) => update({ from: e.target.value })}
                    />
                  </label>
                  <label>
                    To
                    <input
                      type="date"
                      value={filters.to}
                      min={filters.from || undefined}
                      onChange={(e) => update({ to: e.target.value })}
                    />
                  </label>
                </>
              )}
              <button
                className="text-button"
                onClick={() =>
                  update({
                    query: "",
                    status: "All",
                    payment: "All",
                    dates: "any",
                    from: "",
                    to: "",
                  })
                }
              >
                Clear filters
              </button>
            </div>
          )}
          <div className="order-selection-bar">
            <span>
              <b>{filtered.length}</b>{" "}
              {filtered.length === 1 ? "order" : "orders"}
              {selectedRows.length > 0 && ` · ${selectedRows.length} selected`}
            </span>
            <div className="row wrap">
              {selectedRows.length > 0 && (
                <button
                  className="text-button"
                  onClick={() => setSelected(new Set())}
                >
                  Clear selection
                </button>
              )}
              <button
                className="secondary"
                disabled={!selectedRows.length}
                onClick={print}
              >
                <Printer size={16} /> Print kitchen sheets
                {selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
              </button>
            </div>
          </div>
          {pageRows.length > 0 ? (
            <div className="order-table-scroll">
              <table className="order-data-table">
                <caption className="sr-only">
                  Customer orders in{" "}
                  {views.find((v) => v.id === filters.view)?.label}
                </caption>
                <thead>
                  <tr>
                    <th className="order-select-cell">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        aria-label="Select orders on this page"
                        checked={allChecked}
                        onChange={togglePage}
                      />
                    </th>
                    <th>Customer / reference</th>
                    <th>Service date</th>
                    <th>Order status</th>
                    <th>Payment</th>
                    <th className="order-number">Order total / balance</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => {
                    const o = r.order;
                    return (
                      <tr
                        key={o.id}
                        className={selected.has(o.id) ? "selected" : ""}
                      >
                        <td className="order-select-cell">
                          <input
                            aria-label={`Select ${o.name} ${ref(o)}`}
                            type="checkbox"
                            checked={selected.has(o.id)}
                            onChange={() => selectRow(o.id)}
                          />
                        </td>
                        <td>
                          <button
                            className="order-name-link"
                            onClick={() => setActiveId(o.id)}
                          >
                            {o.name}
                          </button>
                          <small>{ref(o)}</small>
                        </td>
                        <td>
                          <strong>{dateText(o.date)}</strong>
                          <small>
                            {o.time} · {o.pax} guests
                          </small>
                        </td>
                        <td>
                          {statusBadge(o)}
                          {priorityLabel(r)}
                        </td>
                        <td>
                          {paymentBadge(r)}
                          {r.received > 0 && (
                            <small>{money(r.received)} received</small>
                          )}
                        </td>
                        <td className="order-number">
                          <strong>{money(o.total)}</strong>
                          <small
                            className={
                              r.balance > 0 && o.status !== "Cancelled"
                                ? "order-balance-due"
                                : ""
                            }
                          >
                            {o.status === "Cancelled"
                              ? "Not due"
                              : `Balance ${money(r.balance)}`}
                          </small>
                        </td>
                        <td>
                          <button
                            className="secondary order-open"
                            onClick={() => setActiveId(o.id)}
                            aria-label={`View order ${ref(o)}`}
                          >
                            View <ChevronRight size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="order-workspace-empty">
              <ClipboardList size={30} />
              <h3>
                {filtersOn
                  ? "No matching orders"
                  : filters.view === "attention"
                    ? "You're all caught up"
                    : "No orders in this view"}
              </h3>
              <p>
                {filtersOn
                  ? "Try clearing the filters or searching all orders."
                  : filters.view === "attention"
                    ? "There are no pending or overdue orders to review."
                    : "Switch to another working view to see more orders."}
              </p>
              <button
                className="secondary"
                onClick={() =>
                  filters.view !== "all"
                    ? update({
                        view: "all",
                        status: "All",
                        payment: "All",
                        dates: "any",
                        from: "",
                        to: "",
                      })
                    : update({
                        query: "",
                        status: "All",
                        payment: "All",
                        dates: "any",
                        from: "",
                        to: "",
                      })
                }
              >
                {filters.view === "all" ? "Clear filters" : "Search all orders"}
              </button>
            </div>
          )}
          <div className="order-pagination">
            <span>
              {filtered.length
                ? `${(currentPage - 1) * size + 1}–${Math.min(currentPage * size, filtered.length)} of ${filtered.length}`
                : "0 orders"}
            </span>
            <div className="row wrap">
              <label>
                Per page{" "}
                <select
                  value={size}
                  onChange={(e) => {
                    setSize(Number(e.target.value));
                    setPage(1);
                  }}
                >
                  <option value="25">25</option>
                  <option value="50">50</option>
                </select>
              </label>
              <button
                className="secondary"
                aria-label="Previous page"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                Page {currentPage} of {maxPage}
              </span>
              <button
                className="secondary"
                aria-label="Next page"
                disabled={currentPage >= maxPage}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
        {active && (
          <OrderDrawer
            key={active.order.id}
            row={active}
            state={state}
            busy={busy}
            notice={notice}
            close={() => setActiveId(null)}
            onConfirm={(o) => {
              setActiveId(null);
              onConfirm(o);
            }}
            onStatus={onStatus}
            onJob={(o) => {
              setActiveId(null);
              onJob(o);
            }}
            onPayment={(o) => {
              setActiveId(null);
              onPayment(o);
            }}
          />
        )}
      </div>
      <div className="order-print-only">
        {selectedRows.map(({ order: o }) => {
          const job = state.jobs.find((j) => j.orderId === o.id);
          return (
            <section key={o.id} className="order-kitchen-sheet">
              <h1>{state.settings.company} — Kitchen worksheet</h1>
              <p>
                {ref(o)} · {o.status}
              </p>
              <h2>
                {o.name} · {o.pax} guests
              </h2>
              <p>
                {dateText(o.date)} at {o.time}{" "}
                {job?.deadline ? ` · Food ready by ${job.deadline}` : ""}
              </p>
              <p>
                Delivery: {o.address} · {o.phone}
              </p>
              {o.note && <p>Dietary / order notes: {o.note}</p>}
              <table>
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Servings</th>
                    <th>Prepared</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((i, n) => (
                    <tr key={n}>
                      <td>{i.name}</td>
                      <td>{i.qty}</td>
                      <td>□</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {job?.notes && <p>Kitchen instructions: {job.notes}</p>}
              <p>
                Staff:{" "}
                {state.workers
                  .filter((w) => job?.workerIds.includes(w.id))
                  .map((w) => w.name)
                  .join(", ") || "Not assigned"}
              </p>
              <h3>Preparation checklist</h3>
              {jobSteps.map((step) => (
                <p key={step}>
                  {job?.checklist.includes(step) ? "☑" : "□"} {step}
                </p>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
function OrderDrawer({
  row,
  state,
  busy,
  notice,
  close,
  onConfirm,
  onStatus,
  onJob,
  onPayment,
}: Omit<Props, "initialStatus"> & { row: OrderRow; close: () => void }) {
  const o = row.order,
    next = nextStatus(o),
    dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState("details");
  const job = state.jobs.find((j) => j.orderId === o.id),
    entries = state.entries
      .filter(
        (e) =>
          e.orderId === o.id && (e.kind === "payment" || e.kind === "refund"),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="order-drawer"
      aria-labelledby="order-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close();
        }
      }}
    >
      <header className="order-drawer-header">
        <div>
          <small className="muted">{ref(o)}</small>
          <h2 id="order-drawer-title">{o.name}</h2>
          <div className="row wrap">
            {statusBadge(o)}
            {paymentBadge(row)}
            {priorityLabel(row)}
          </div>
        </div>
        <button
          type="button"
          className="secondary drawer-close"
          aria-label="Close order details"
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      <div className="order-drawer-summary">
        <CalendarDays size={20} />
        <div>
          <b>
            {dateText(o.date)} · {o.time}
          </b>
          <small>{o.pax} guests</small>
        </div>
        <div className="order-drawer-total">
          <small>Order total</small>
          <strong>{money(o.total)}</strong>
        </div>
      </div>
      <div className="order-drawer-tabs" aria-label="Order sections">
        {[
          ["details", "Order details"],
          ["payments", "Payments"],
          ["job", "Kitchen & delivery"],
        ].map(([id, label]) => (
          <button
            className={tab === id ? "selected" : ""}
            aria-pressed={tab === id}
            key={id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="order-drawer-content">
        {notice && (
          <p className="drawer-notice" role="status">
            {notice}
          </p>
        )}
        {tab === "details" && (
          <>
            <section>
              <h3>Customer & delivery</h3>
              <dl className="order-detail-info">
                <div>
                  <dt>Phone</dt>
                  <dd>{o.phone}</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{o.address}</dd>
                </div>
                {o.note && (
                  <div>
                    <dt>Order notes</dt>
                    <dd>{o.note}</dd>
                  </div>
                )}
              </dl>
            </section>
            <section>
              <h3>Ordered dishes</h3>
              <div className="line-items">
                {o.items.map((i, n) => (
                  <div key={n}>
                    <span>
                      {i.qty} × {i.name}
                    </span>
                    <b>{money(i.qty * i.price)}</b>
                  </div>
                ))}
              </div>
              <div className="order-detail-totals">
                <div>
                  <b>Order total</b>
                  <b>{money(o.total)}</b>
                </div>
              </div>
            </section>
          </>
        )}
        {tab === "payments" && (
          <>
            <section>
              <h3>Payment summary</h3>
              <dl className="order-detail-info">
                <div>
                  <dt>Preferred method</dt>
                  <dd>{methodName(o.method)}</dd>
                </div>
                <div>
                  <dt>Order total</dt>
                  <dd>{money(o.total)}</dd>
                </div>
                <div>
                  <dt>Net received</dt>
                  <dd>{money(row.received)}</dd>
                </div>
                <div>
                  <dt>Outstanding</dt>
                  <dd>
                    {o.status === "Cancelled"
                      ? "Not due — cancelled"
                      : money(row.balance)}
                  </dd>
                </div>
              </dl>
              {o.status !== "Cancelled" &&
                o.status !== "Pending" &&
                row.balance > 0 && (
                  <button
                    className="primary top-space"
                    disabled={busy}
                    onClick={() => onPayment(o)}
                  >
                    Record payment <ArrowRight size={16} />
                  </button>
                )}
            </section>
            <section>
              <h3>Transaction history</h3>
              {entries.length ? (
                entries.map((e) => (
                  <div className="order-ledger-row" key={e.id}>
                    <div>
                      <b>
                        {e.kind === "refund" ? "Refund" : "Payment"} ·{" "}
                        {dateText(e.date)}
                      </b>
                      <small>
                        {e.category}
                        {e.reference ? ` · ${e.reference}` : ""}
                      </small>
                      <ReceiptLink file={e.receipt} />
                    </div>
                    <strong>
                      {e.kind === "refund" ? "−" : "+"}
                      {money(e.amount)}
                    </strong>
                  </div>
                ))
              ) : (
                <p className="muted">No verified transactions recorded.</p>
              )}
            </section>
          </>
        )}
        {tab === "job" && (
          <section>
            <h3>Preparation progress</h3>
            {job ? (
              <>
                <p className="muted">
                  {job.checklist.length} of {jobSteps.length} steps marked
                  complete
                </p>
                <div className="drawer-checklist">
                  {jobSteps.map((step) => (
                    <div key={step}>
                      <span
                        className={job.checklist.includes(step) ? "done" : ""}
                      >
                        {job.checklist.includes(step) ? "✓" : "○"}
                      </span>
                      {step}
                    </div>
                  ))}
                </div>
                {job.deadline && (
                  <p>
                    Food ready by <b>{job.deadline}</b>
                  </p>
                )}
                {job.notes && <p>{job.notes}</p>}
                <p>
                  Assigned:{" "}
                  {state.workers
                    .filter((w) => job.workerIds.includes(w.id))
                    .map((w) => w.name)
                    .join(", ") || "Not assigned"}
                </p>
              </>
            ) : (
              <p className="muted">No catering job plan has been saved.</p>
            )}
            {o.status !== "Cancelled" && (
              <button className="primary" onClick={() => onJob(o)}>
                Open catering job <ArrowRight size={16} />
              </button>
            )}
          </section>
        )}
      </div>
      <footer className="order-drawer-footer">
        {next && (
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              next === "Confirmed" ? onConfirm(o) : void onStatus(o, next)
            }
          >
            {actionName(next)}
          </button>
        )}
        {o.status !== "Cancelled" && (
          <button className="secondary" onClick={() => onJob(o)}>
            Catering job <ArrowRight size={15} />
          </button>
        )}
        {next && (
          <button
            className="danger-button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`Cancel ${ref(o)} for ${o.name}?`))
                void onStatus(o, "Cancelled");
            }}
          >
            Cancel order
          </button>
        )}
      </footer>
    </dialog>
  );
}
