"use client";
import { tone } from "@/lib/metric";
import { useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  type Attachment,
  type State,
  type Order,
  type Payroll,
  type BillLine,
  money,
  paid,
  today,
} from "@/lib/domain";
export function ReceiptLink({ file }: { file?: Attachment }) {
  return file ? (
    <a
      className="receipt-link"
      href={"/api/files?path=" + encodeURIComponent(file.path)}
      target="_blank"
      rel="noopener noreferrer"
    >
      📎 {file.name}
    </a>
  ) : null;
}
export function Upload({
  kind,
  value,
  onChange,
  connected,
  onPending,
}: {
  kind: "qr" | "receipts";
  value?: Attachment;
  onChange: (x: Attachment | undefined) => void;
  connected: boolean;
  onPending?: (x: boolean) => void;
}) {
  const [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="upload-box">
      <label>
        {kind === "qr"
          ? "Upload merchant QR image"
          : "Attach receipt / invoice"}
        <input
          type="file"
          disabled={!connected || loading}
          accept={
            kind === "qr"
              ? "image/png,image/jpeg,image/webp"
              : "image/png,image/jpeg,image/webp,application/pdf"
          }
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setError("");
            setLoading(true);
            onPending?.(true);
            try {
              if (file.size > 3 * 1024 * 1024)
                throw Error("Maximum file size is 3 MB.");
              const data = new FormData();
              data.append("file", file);
              data.append("kind", kind);
              const r = await fetch("/api/files", {
                method: "POST",
                body: data,
              });
              const result = await r.json();
              if (!r.ok) throw Error(result.error);
              onChange(result);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Upload failed.");
            } finally {
              setLoading(false);
              onPending?.(false);
            }
          }}
        />
      </label>
      <small className="muted">
        {loading
          ? "Uploading…"
          : connected
            ? "PNG, JPEG, WebP" +
              (kind === "receipts" ? " or PDF" : "") +
              " · Maximum 3 MB"
            : "File attachments are unavailable."}
      </small>
      {value && (
        <div className="row top-space">
          <ReceiptLink file={value} />
          <button
            type="button"
            className="text-button"
            onClick={() => onChange(undefined)}
          >
            Remove attachment
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
const cents = (value: string) => Math.round(Number(value || 0) * 100);
function Input({
  name,
  label,
  type = "text",
  value,
  required = true,
  step,
  min,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string | number;
  required?: boolean;
  step?: string;
  min?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        step={step}
        min={min}
      />
    </label>
  );
}
function Method() {
  return (
    <label>
      Payment method
      <select name="method">
        <option>Bank transfer</option>
        <option>QR payment</option>
        <option>Cash</option>
      </select>
    </label>
  );
}
export function ConfirmPayment({
  order,
  state,
  connected,
  busy,
  submit,
  cancel,
}: {
  order: Order;
  state: State;
  connected: boolean;
  busy: boolean;
  submit: (data: unknown) => void;
  cancel: () => void;
}) {
  const due = order.total - paid(state, order.id);
  const [mode, setMode] = useState("full"),
    [receipt, setReceipt] = useState<Attachment>(),
    [uploading, setUploading] = useState(false),
    [paymentId] = useState(() => crypto.randomUUID());
  return (
    <div className="modal-shade">
      <section
        className="panel payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <h2 id="confirm-title">Confirm order & payment</h2>
        <p>
          {order.name} · Order {order.id.slice(0, 8).toUpperCase()}
        </p>
        <div className="balance-box">
          <span>Total {money(order.total)}</span>
          <span data-tone={tone("net", paid(state, order.id))}>
            Already received {money(paid(state, order.id))}
          </span>
          <b data-tone={tone("balance", due)}>Outstanding {money(due)}</b>
        </div>
        <form
          onSubmit={(e) => {
            const f = fields(e);
            submit({
              id: order.id,
              paymentId,
              amount: due === 0 ? 0 : mode === "full" ? due : cents(f.amount),
              date: f.date,
              method: f.method,
              reference: f.reference,
              receipt,
            });
          }}
        >
          {due > 0 ? (
            <>
              <label>
                Amount received
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="full">
                    Full outstanding balance — {money(due)}
                  </option>
                  <option value="deposit">Deposit / partial payment</option>
                </select>
              </label>
              {mode === "deposit" && (
                <Input
                  label="Deposit received (RM)"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                />
              )}
            </>
          ) : (
            <p>
              Fully paid already. Confirmation will not add another transaction.
            </p>
          )}
          <div className="two-col">
            <Input
              label="Payment date"
              name="date"
              type="date"
              value={today()}
            />
            <Method />
          </div>
          <Input
            label="Bank / payment reference"
            name="reference"
            required={false}
          />
          <Upload
            kind="receipts"
            value={receipt}
            onChange={setReceipt}
            onPending={setUploading}
            connected={connected}
          />
          <p className="muted small">
            Confirm only after receiving the money. This saves the payment to
            transaction history and confirms the order together.
          </p>
          <div className="row">
            <button className="primary" disabled={busy || uploading}>
              Confirm & record payment
            </button>
            <button className="secondary" type="button" onClick={cancel}>
              Cancel
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
export function Accounts({
  kind,
  state,
  connected,
  busy,
  change,
  run,
}: {
  kind: "supplier" | "payroll";
  state: State;
  connected: boolean;
  busy: boolean;
  change: (action: string, data: unknown) => Promise<void>;
  run: (fn: () => Promise<void>) => void;
}) {
  const [adding, setAdding] = useState(false),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("All"),
    [workerFilter, setWorkerFilter] = useState("All"),
    [receipt, setReceipt] = useState<Attachment>(),
    [uploading, setUploading] = useState(false),
    [workerType, setWorkerType] = useState<"permanent" | "part-time">(
      "permanent",
    ),
    [basis, setBasis] = useState<Payroll["basis"]>("monthly"),
    [lines, setLines] = useState<BillLine[]>([
      { description: "", quantity: 1, rate: 0 },
    ]);
  const [payReceipt, setPayReceipt] = useState<
    Record<string, Attachment | undefined>
  >({});
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [payNumbers, setPayNumbers] = useState({
    rate: 0,
    units: 1,
    overtimeHours: 0,
    overtimeRate: 0,
    allowance: 0,
    deduction: 0,
  });
  const [tax, setTax] = useState(0),
    [discount, setDiscount] = useState(0);
  const bills = state.bills.filter((b) => b.kind === kind);
  const dueTotal = bills.reduce((a, b) => a + b.amount - b.paid, 0);
  const dueOverdue = bills
    .filter((b) => b.dueDate && b.dueDate < today() && b.paid < b.amount)
    .reduce((a, b) => a + b.amount - b.paid, 0);
  const statusOf = (b: (typeof bills)[number]) =>
    b.paid >= b.amount
      ? "Paid"
      : b.dueDate && b.dueDate < today()
        ? "Overdue"
        : b.paid > 0
          ? "Partial"
          : "Unpaid";
  const visible = bills.filter(
    (b) =>
      (b.party + " " + b.period + " " + (b.contact || ""))
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (status === "All" || statusOf(b) === status) &&
      (workerFilter === "All" || b.payroll?.workerType === workerFilter),
  );
  const subtotal = lines.reduce(
    (n, l) => n + Math.round(l.quantity * l.rate),
    0,
  );
  const net =
    kind === "supplier"
      ? subtotal + tax - discount
      : Math.round(
          payNumbers.rate * (workerType === "permanent" ? 1 : payNumbers.units),
        ) +
        Math.round(payNumbers.overtimeHours * payNumbers.overtimeRate) +
        payNumbers.allowance -
        payNumbers.deduction;
  function num(name: keyof typeof payNumbers, label: string, isMoney = true) {
    return (
      <label>
        {label}
        <input
          type="number"
          min="0"
          step="0.01"
          value={isMoney ? payNumbers[name] / 100 : payNumbers[name]}
          onChange={(e) =>
            setPayNumbers((n) => ({
              ...n,
              [name]: isMoney ? cents(e.target.value) : Number(e.target.value),
            }))
          }
        />
      </label>
    );
  }
  return (
    <>
      <div className="stats">
        <div className="stat">
          <span>
            {kind === "supplier" ? "Supplier bills" : "Payroll records"}
          </span>
          <strong>{bills.length}</strong>
          <small>
            {new Set(bills.map((b) => b.party.toLowerCase())).size}{" "}
            {kind === "supplier" ? "suppliers" : "workers"}
          </small>
        </div>
        <div className="stat">
          <span>Total owed</span>
          <strong data-tone={tone("balance", dueTotal)}>
            {money(dueTotal)}
          </strong>
          <small>After recorded payments</small>
        </div>
        <div className="stat">
          <span>Paid to date</span>
          <strong>{money(bills.reduce((a, b) => a + b.paid, 0))}</strong>
          <small>All periods</small>
        </div>
        <div className="stat">
          <span>Overdue balance</span>
          <strong data-tone={tone("balance", dueOverdue)}>
            {money(dueOverdue)}
          </strong>
          <small>Past the recorded due date</small>
        </div>
      </div>
      <div className="toolbar">
        <input
          aria-label="Search records"
          placeholder={
            kind === "supplier"
              ? "Search supplier, invoice or contact"
              : "Search worker or pay period"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Payment status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["All", "Unpaid", "Partial", "Paid", "Overdue"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {kind === "payroll" && (
          <select
            aria-label="Worker type filter"
            value={workerFilter}
            onChange={(e) => setWorkerFilter(e.target.value)}
          >
            <option value="All">All workers</option>
            <option value="permanent">Permanent</option>
            <option value="part-time">Part-time</option>
          </select>
        )}
        <button className="primary" onClick={() => setAdding(!adding)}>
          {adding
            ? "Close form"
            : kind === "supplier"
              ? "+ Add supplier bill"
              : "+ Add payroll"}
        </button>
      </div>
      {adding && (
        <form
          className="panel"
          onSubmit={(e) => {
            const f = fields(e);
            run(async () => {
              await change("bill", {
                id: draftId,
                kind,
                party: f.party,
                period: f.period,
                amount: Math.max(1, net),
                invoiceDate: f.invoiceDate,
                dueDate: f.dueDate,
                contact: f.contact,
                notes: f.notes,
                receipt,
                ...(kind === "supplier"
                  ? { lines, tax, discount }
                  : {
                      payroll: {
                        workerType,
                        basis,
                        periodStart: f.periodStart,
                        periodEnd: f.periodEnd,
                        ...payNumbers,
                        units:
                          workerType === "permanent" ? 1 : payNumbers.units,
                      },
                    }),
              });
              setAdding(false);
              setReceipt(undefined);
              setDraftId(crypto.randomUUID());
            });
          }}
        >
          <h3>
            {kind === "supplier"
              ? "Supplier invoice details"
              : "Worker & salary breakdown"}
          </h3>
          <div className="three-col">
            <Input
              name="party"
              label={kind === "supplier" ? "Supplier / company" : "Worker name"}
            />
            <Input
              name="period"
              label={
                kind === "supplier"
                  ? "Invoice number"
                  : "Pay period reference (e.g. Oct 2026)"
              }
            />
            <Input
              name="contact"
              label="Phone / email / employee reference"
              required={false}
            />
            <Input
              name="invoiceDate"
              label={kind === "supplier" ? "Invoice date" : "Prepared date"}
              type="date"
              value={today()}
            />
            <Input
              name="dueDate"
              label="Payment due date"
              type="date"
              value={today()}
            />
          </div>
          {kind === "supplier" ? (
            <>
              <h4>Item breakdown</h4>
              <div className="bill-lines">
                {lines.map((l, i) => (
                  <div className="bill-line" key={i}>
                    <label>
                      Description
                      <input
                        required
                        value={l.description}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((r, n) =>
                              n === i
                                ? { ...r, description: e.target.value }
                                : r,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Quantity
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((r, n) =>
                              n === i
                                ? { ...r, quantity: Number(e.target.value) }
                                : r,
                            ),
                          )
                        }
                      />
                    </label>
                    <label>
                      Unit price (RM)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        required
                        value={l.rate / 100}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((r, n) =>
                              n === i
                                ? { ...r, rate: cents(e.target.value) }
                                : r,
                            ),
                          )
                        }
                      />
                    </label>
                    <b>{money(Math.round(l.rate * l.quantity))}</b>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={"Remove line " + (i + 1)}
                      disabled={lines.length === 1}
                      onClick={() =>
                        setLines((rows) => rows.filter((_, n) => n !== i))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  setLines((rows) => [
                    ...rows,
                    { description: "", quantity: 1, rate: 0 },
                  ])
                }
              >
                + Add item
              </button>
              <div className="two-col top-space">
                <label>
                  Tax / other invoice charges (RM)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={tax / 100}
                    onChange={(e) => setTax(cents(e.target.value))}
                  />
                </label>
                <label>
                  Invoice discount (RM)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount / 100}
                    onChange={(e) => setDiscount(cents(e.target.value))}
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              <div className="three-col">
                <label>
                  Worker type
                  <select
                    value={workerType}
                    onChange={(e) => {
                      const t = e.target.value as typeof workerType;
                      setWorkerType(t);
                      setBasis(t === "permanent" ? "monthly" : "hourly");
                    }}
                  >
                    <option value="permanent">Permanent</option>
                    <option value="part-time">Part-time</option>
                  </select>
                </label>
                <label>
                  Salary basis
                  <select
                    value={basis}
                    onChange={(e) => setBasis(e.target.value as typeof basis)}
                  >
                    {(workerType === "permanent"
                      ? ["monthly"]
                      : ["hourly", "daily", "event"]
                    ).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {num(
                  "rate",
                  workerType === "permanent"
                    ? "Monthly base salary (RM)"
                    : "Rate per " +
                        (basis === "hourly"
                          ? "hour"
                          : basis === "daily"
                            ? "day"
                            : "event") +
                        " (RM)",
                )}
                {workerType === "part-time" &&
                  num(
                    "units",
                    basis === "hourly"
                      ? "Hours worked"
                      : basis === "daily"
                        ? "Days worked"
                        : "Events worked",
                    false,
                  )}
                <Input
                  name="periodStart"
                  label="Period start"
                  type="date"
                  value={today()}
                />
                <Input
                  name="periodEnd"
                  label="Period end"
                  type="date"
                  value={today()}
                />
                {num("overtimeHours", "Overtime hours", false)}
                {num("overtimeRate", "Overtime rate per hour (RM)")}
                {num("allowance", "Allowances / bonus (RM)")}
                {num("deduction", "Deductions (RM)")}
              </div>
              <p className="muted small">
                Base earnings + overtime + allowances − deductions. Enter
                approved figures; statutory deductions and overtime rules are
                not calculated automatically.
              </p>
            </>
          )}
          <div className="balance-box">
            <span>
              {kind === "supplier"
                ? "Subtotal " + money(subtotal)
                : "Calculated net salary"}
            </span>
            <b>
              {kind === "supplier" ? "Invoice total" : "Net payable"}{" "}
              {money(net)}
            </b>
          </div>
          <label>
            Notes / description
            <textarea name="notes" maxLength={1000} />
          </label>
          <Upload
            kind="receipts"
            connected={connected}
            value={receipt}
            onChange={setReceipt}
            onPending={setUploading}
          />
          <button
            className="primary top-space"
            disabled={busy || uploading || net <= 0}
          >
            Save {kind === "supplier" ? "supplier bill" : "payroll"}
          </button>
        </form>
      )}
      <div className="order-grid">
        {visible.map((b) => {
          const history = state.entries.filter(
            (e) =>
              e.billId === b.id ||
              (e.kind === "expense" && e.reference === b.id),
          );
          return (
            <article className="panel" key={b.id}>
              <div className="panel-heading">
                <div>
                  <small className="eyebrow">
                    {b.payroll
                      ? `${b.payroll.workerType} · ${b.payroll.basis}`
                      : kind === "supplier"
                        ? "SUPPLIER INVOICE"
                        : "PAYROLL"}
                  </small>
                  <h3>{b.party}</h3>
                </div>
                <span className={"badge " + statusOf(b).toLowerCase()}>
                  {statusOf(b)}
                </span>
              </div>
              <p>
                <b>{b.period}</b>
                <br />
                <span className="muted small">
                  {b.contact}
                  {b.dueDate && " · Due " + b.dueDate}
                </span>
              </p>
              <div className="balance-box">
                <span>Total {money(b.amount)}</span>
                <span>Paid {money(b.paid)}</span>
                <b>Due {money(b.amount - b.paid)}</b>
              </div>
              <ReceiptLink file={b.receipt} />
              <details className="record-details">
                <summary>Breakdown & payment history</summary>
                {b.lines && (
                  <>
                    <div className="line-items">
                      {b.lines.map((l, i) => (
                        <div key={i}>
                          <span>
                            {l.description} · {l.quantity} × {money(l.rate)}
                          </span>
                          <b>{money(Math.round(l.quantity * l.rate))}</b>
                        </div>
                      ))}
                      <div>
                        <span>Charges / tax</span>
                        <b>{money(b.tax || 0)}</b>
                      </div>
                      <div>
                        <span>Discount</span>
                        <b>−{money(b.discount || 0)}</b>
                      </div>
                    </div>
                  </>
                )}
                {b.payroll && (
                  <div className="line-items">
                    <p>
                      {b.payroll.periodStart} → {b.payroll.periodEnd}
                    </p>
                    <div>
                      <span>
                        Base · {b.payroll.units} × {money(b.payroll.rate)}
                      </span>
                      <b>
                        {money(Math.round(b.payroll.units * b.payroll.rate))}
                      </b>
                    </div>
                    <div>
                      <span>Overtime · {b.payroll.overtimeHours} hours</span>
                      <b>
                        {money(
                          Math.round(
                            b.payroll.overtimeHours * b.payroll.overtimeRate,
                          ),
                        )}
                      </b>
                    </div>
                    <div>
                      <span>Allowances</span>
                      <b>{money(b.payroll.allowance)}</b>
                    </div>
                    <div>
                      <span>Deductions</span>
                      <b>−{money(b.payroll.deduction)}</b>
                    </div>
                  </div>
                )}
                {!b.lines && !b.payroll && (
                  <p className="muted small">
                    Original approved amount retained.
                  </p>
                )}
                {b.notes && <p>{b.notes}</p>}
                <h4>Payments</h4>
                {history.map((e) => (
                  <div className="payment-history" key={e.id}>
                    <div className="row between">
                      <span>{e.date}</span>
                      <b>{money(e.amount)}</b>
                    </div>
                    <small>
                      {e.note}
                      <br />
                      Ref: {e.reference}
                    </small>
                    <ReceiptLink file={e.receipt} />
                  </div>
                ))}
                {!history.length && (
                  <p className="muted">No payments recorded.</p>
                )}
              </details>
              {b.paid < b.amount && (
                <details className="record-details">
                  <summary>+ Record payment</summary>
                  <form
                    onSubmit={(e) => {
                      const f = fields(e);
                      run(async () => {
                        await change("paybill", {
                          id: b.id,
                          paymentId: crypto.randomUUID(),
                          amount: cents(f.amount),
                          date: f.date,
                          method: f.method,
                          reference: f.reference,
                          receipt: payReceipt[b.id],
                        });
                        setPayReceipt((p) => ({ ...p, [b.id]: undefined }));
                      });
                    }}
                  >
                    <div className="two-col">
                      <Input
                        name="amount"
                        label="Amount paid (RM)"
                        type="number"
                        min="0.01"
                        step="0.01"
                      />
                      <Input
                        name="date"
                        label="Payment date"
                        type="date"
                        value={today()}
                      />
                      <Method />
                      <Input
                        name="reference"
                        label="Payment reference"
                        required={false}
                      />
                    </div>
                    <Upload
                      kind="receipts"
                      value={payReceipt[b.id]}
                      connected={connected}
                      onChange={(file) =>
                        setPayReceipt((p) => ({ ...p, [b.id]: file }))
                      }
                      onPending={setUploading}
                    />
                    <button
                      className="primary top-space"
                      disabled={busy || uploading}
                    >
                      Save payment
                    </button>
                  </form>
                </details>
              )}
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <div className="empty">
          <h3>
            No matching{" "}
            {kind === "supplier" ? "supplier bills" : "payroll records"}
          </h3>
          <p>Add a record or adjust your filters.</p>
        </div>
      )}
    </>
  );
}

type WorkspaceProps = {
  state: State;
  connected: boolean;
  busy: boolean;
  change: (action: string, data: unknown) => Promise<void>;
  run: (work: () => Promise<void>) => void;
};

function DangerButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="danger-button" onClick={onClick}>
      {children}
    </button>
  );
}

export function SupplierWorkspace(props: WorkspaceProps) {
  const { state, connected, busy, change, run } = props;
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const total = state.suppliers.reduce(
    (sum, supplier) =>
      sum + supplier.transactions.reduce((n, t) => n + t.amount, 0),
    0,
  );
  const paidTotal = state.suppliers.reduce(
    (sum, supplier) =>
      sum + supplier.transactions.reduce((n, t) => n + t.paid, 0),
    0,
  );
  return (
    <div className="workspace-stack">
      <div className="stats">
        <div className="stat">
          <span>Suppliers</span>
          <strong>{state.suppliers.length}</strong>
          <small>One profile per supplier</small>
        </div>
        <div className="stat">
          <span>Purchases</span>
          <strong data-tone={tone("expense", total)}>{money(total)}</strong>
          <small>All recorded invoices</small>
        </div>
        <div className="stat">
          <span>Paid</span>
          <strong data-tone={tone("paid", paidTotal)}>
            {money(paidTotal)}
          </strong>
          <small>Supplier payments made</small>
        </div>
        <div className="stat">
          <span>Outstanding</span>
          <strong data-tone={tone("balance", total - paidTotal)}>
            {money(total - paidTotal)}
          </strong>
          <small>Still due to suppliers</small>
        </div>
      </div>
      <div className="toolbar workspace-toolbar">
        <p className="muted">
          Add a supplier once, then keep every invoice and payment inside its
          profile.
        </p>
        <button className="primary" onClick={() => setAdding((x) => !x)}>
          + Add supplier
        </button>
      </div>
      {adding && (
        <form
          className="panel compact-form"
          onSubmit={(e) => {
            const f = fields(e);
            run(async () => {
              await change("add_supplier", {
                id: crypto.randomUUID(),
                name: f.name,
                contact: f.contact,
                notes: f.notes,
              });
              setAdding(false);
            });
          }}
        >
          <h3>New supplier profile</h3>
          <div className="three-col">
            <Input name="name" label="Supplier / company" />
            <Input name="contact" label="Contact" required={false} />
            <Input name="notes" label="Notes" required={false} />
          </div>
          <div className="row">
            <button className="primary" disabled={busy}>
              Save supplier
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {state.suppliers.length > 0 && (
        <div className="profile-list">
          <div
            className="profile-list-header profile-row-layout"
            aria-hidden="true"
          >
            <span>Supplier</span>
            <span>Outstanding</span>
            <span>Purchases</span>
            <span>Actions</span>
          </div>
          <div role="list" aria-label="Suppliers">
            {state.suppliers.map((supplier) => (
              <SupplierCard
                key={supplier.id}
                supplier={supplier}
                expanded={open === supplier.id}
                setExpanded={() =>
                  setOpen(open === supplier.id ? null : supplier.id)
                }
                {...props}
              />
            ))}
          </div>
        </div>
      )}
      {!state.suppliers.length && (
        <div className="panel empty">
          <h3>No suppliers yet</h3>
          <p>
            Add each supplier once. Their transactions will stay grouped in one
            profile.
          </p>
        </div>
      )}
    </div>
  );
}

function SupplierCard({
  supplier,
  expanded,
  setExpanded,
  state,
  connected,
  busy,
  change,
  run,
}: WorkspaceProps & {
  supplier: State["suppliers"][number];
  expanded: boolean;
  setExpanded: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [receipt, setReceipt] = useState<Attachment>();
  const [lines, setLines] = useState([
    { description: "", quantity: "1", rate: "" },
  ]);
  const due = supplier.transactions.reduce(
    (sum, t) => sum + t.amount - t.paid,
    0,
  );
  return (
    <article
      className={`profile-list-item${expanded ? " expanded" : ""}`}
      role="listitem"
    >
      <div className="profile-row-layout profile-list-row">
        <div className="profile-identity">
          <h3>{supplier.name}</h3>
          <p className="muted">{supplier.contact || "No contact saved"}</p>
        </div>
        <div className="profile-list-value">
          <small className="profile-mobile-label">Outstanding</small>
          <strong data-tone={tone("balance", due)}>{money(due)}</strong>
        </div>
        <div className="profile-list-value">
          <small className="profile-mobile-label">Purchases</small>
          <strong>
            {money(supplier.transactions.reduce((n, t) => n + t.amount, 0))}
          </strong>
          <small>
            {supplier.transactions.length}{" "}
            {supplier.transactions.length === 1
              ? "transaction"
              : "transactions"}
          </small>
        </div>
        <div className="profile-list-actions">
          <button
            className="primary"
            onClick={() => {
              if (!expanded) setExpanded();
              setAdding(true);
            }}
          >
            Add transaction
          </button>
          <button
            className="secondary"
            aria-expanded={expanded}
            aria-controls={`supplier-records-${supplier.id}`}
            onClick={setExpanded}
          >
            {expanded ? "Close records" : "View records"}
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="profile-detail" id={`supplier-records-${supplier.id}`}>
          <div className="profile-detail-heading">
            <h4>Supplier records</h4>
            <DangerButton
              onClick={() => {
                if (
                  confirm(
                    `Archive ${supplier.name} and all linked transactions?`,
                  )
                )
                  run(() =>
                    change("delete_supplier", {
                      id: supplier.id,
                      confirmed: true,
                    }),
                  );
              }}
            >
              Archive supplier
            </DangerButton>
          </div>
          {adding && (
            <form
              className="record-form"
              onSubmit={(e) => {
                const f = fields(e);
                run(async () => {
                  await change("add_supplier_transaction", {
                    supplierId: supplier.id,
                    id: crypto.randomUUID(),
                    reference: f.reference,
                    invoiceDate: f.invoiceDate,
                    dueDate: f.dueDate || undefined,
                    amount: cents(f.amount),
                    tax: cents(f.tax),
                    discount: cents(f.discount),
                    notes: f.notes,
                    receipt,
                    lines: lines
                      .filter((x) => x.description && Number(x.rate) >= 0)
                      .map((x) => ({
                        description: x.description,
                        quantity: Number(x.quantity),
                        rate: cents(x.rate),
                      })),
                  });
                  setAdding(false);
                  setReceipt(undefined);
                  setLines([{ description: "", quantity: "1", rate: "" }]);
                });
              }}
            >
              <h4>Add purchase / invoice</h4>
              <div className="three-col">
                <Input name="reference" label="Invoice / reference" />
                <Input
                  name="invoiceDate"
                  label="Invoice date"
                  type="date"
                  value={today()}
                />
                <Input
                  name="dueDate"
                  label="Due date"
                  type="date"
                  required={false}
                />
              </div>
              <div className="line-editor">
                {lines.map((line, i) => (
                  <div className="bill-line" key={i}>
                    <input
                      aria-label="Item description"
                      placeholder="Item or service"
                      value={line.description}
                      onChange={(e) =>
                        setLines(
                          lines.map((x, n) =>
                            n === i ? { ...x, description: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <input
                      aria-label="Quantity"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={line.quantity}
                      onChange={(e) =>
                        setLines(
                          lines.map((x, n) =>
                            n === i ? { ...x, quantity: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <input
                      aria-label="Rate"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Rate (RM)"
                      value={line.rate}
                      onChange={(e) =>
                        setLines(
                          lines.map((x, n) =>
                            n === i ? { ...x, rate: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <b>
                      {money(cents(line.rate) * Number(line.quantity || 0))}
                    </b>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setLines(lines.filter((_, n) => n !== i))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setLines([
                      ...lines,
                      { description: "", quantity: "1", rate: "" },
                    ])
                  }
                >
                  + Add line item
                </button>
              </div>
              <div className="three-col">
                <Input
                  name="amount"
                  label="Total if no line items (RM)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value="0.01"
                />
                <Input
                  name="tax"
                  label="Tax / delivery (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
                <Input
                  name="discount"
                  label="Discount (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
              </div>
              <Input name="notes" label="Transaction notes" required={false} />
              <Upload
                kind="receipts"
                value={receipt}
                onChange={setReceipt}
                connected={connected}
              />
              <div className="row">
                <button className="primary" disabled={busy}>
                  Save transaction
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setAdding(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {supplier.transactions.map((transaction) => (
            <SupplierTransactionRow
              key={transaction.id}
              supplier={supplier}
              transaction={transaction}
              connected={connected}
              busy={busy}
              change={change}
              run={run}
              state={state}
            />
          ))}
          {!supplier.transactions.length && !adding && (
            <p className="muted">No transactions recorded for this supplier.</p>
          )}
        </div>
      )}
    </article>
  );
}

function SupplierTransactionRow({
  supplier,
  transaction,
  connected,
  busy,
  change,
  run,
}: WorkspaceProps & {
  supplier: State["suppliers"][number];
  transaction: State["suppliers"][number]["transactions"][number];
}) {
  const [receipt, setReceipt] = useState<Attachment>();
  const balance = transaction.amount - transaction.paid;
  return (
    <details className="record-details">
      <summary>
        <span>
          {transaction.reference} · {transaction.invoiceDate}
        </span>
        <b data-tone={balance ? "urgent" : "positive"}>
          {balance
            ? money(balance) +
              (transaction.dueDate && transaction.dueDate < today()
                ? " overdue"
                : " due")
            : "Paid in full"}
        </b>
      </summary>
      <div className="transaction-summary">
        <span>
          Total <b>{money(transaction.amount)}</b>
        </span>
        <span>
          Paid{" "}
          <b data-tone={tone("paid", transaction.paid)}>
            {money(transaction.paid)}
          </b>
        </span>
        {transaction.dueDate && (
          <span>
            Due <b>{transaction.dueDate}</b>
          </span>
        )}
        <ReceiptLink file={transaction.receipt} />
      </div>
      {!!transaction.lines.length && (
        <div className="mini-table">
          {transaction.lines.map((line, i) => (
            <div key={i}>
              <span>
                {line.description} × {line.quantity}
              </span>
              <b>{money(Math.round(line.quantity * line.rate))}</b>
            </div>
          ))}
        </div>
      )}
      {balance > 0 && (
        <form
          className="payment-inline"
          onSubmit={(e) => {
            const f = fields(e);
            run(() =>
              change("pay_supplier_transaction", {
                supplierId: supplier.id,
                transactionId: transaction.id,
                paymentId: crypto.randomUUID(),
                amount: cents(f.amount),
                date: f.date,
                method: f.method,
                reference: f.reference,
                receipt,
              }),
            );
          }}
        >
          <h4>Record payment</h4>
          <div className="three-col">
            <Input
              name="amount"
              label="Amount (RM)"
              type="number"
              min="0.01"
              step="0.01"
              value={(balance / 100).toFixed(2)}
            />
            <Input
              name="date"
              label="Payment date"
              type="date"
              value={today()}
            />
            <Method />
          </div>
          <Input name="reference" label="Payment reference" required={false} />
          <Upload
            kind="receipts"
            value={receipt}
            onChange={setReceipt}
            connected={connected}
          />
          <button className="primary" disabled={busy}>
            Record payment
          </button>
        </form>
      )}
      <DangerButton
        onClick={() => {
          if (
            confirm(
              `Archive transaction ${transaction.reference} and its payment records?`,
            )
          )
            run(() =>
              change("delete_supplier_transaction", {
                supplierId: supplier.id,
                transactionId: transaction.id,
                confirmed: true,
              }),
            );
        }}
      >
        Archive transaction
      </DangerButton>
    </details>
  );
}

export function PayrollWorkspace(props: WorkspaceProps) {
  const { state, busy, change, run } = props;
  const [adding, setAdding] = useState(false);
  const [workerType, setWorkerType] = useState<"permanent" | "part-time">(
    "permanent",
  );
  const total = state.workers.reduce(
    (sum, worker) => sum + worker.payments.reduce((n, p) => n + p.amount, 0),
    0,
  );
  return (
    <div className="workspace-stack">
      <div className="stats">
        <div className="stat">
          <span>Workers</span>
          <strong>{state.workers.length}</strong>
          <small>
            {state.workers.filter((w) => w.workerType === "permanent").length}{" "}
            permanent ·{" "}
            {state.workers.filter((w) => w.workerType === "part-time").length}{" "}
            part-time
          </small>
        </div>
        <div className="stat">
          <span>Payroll paid</span>
          <strong data-tone={tone("expense", total)}>{money(total)}</strong>
          <small>All recorded pay runs</small>
        </div>
        <div className="stat">
          <span>Permanent payroll</span>
          <strong>
            {money(
              state.workers
                .filter((w) => w.workerType === "permanent")
                .reduce((n, w) => n + w.defaultRate, 0),
            )}
          </strong>
          <small>Preset monthly base</small>
        </div>
        <div className="stat">
          <span>Pay runs</span>
          <strong>
            {state.workers.reduce((n, w) => n + w.payments.length, 0)}
          </strong>
          <small>Recorded salary payments</small>
        </div>
      </div>
      <div className="toolbar workspace-toolbar">
        <p className="muted">
          Set each worker’s normal rate once. Record each pay run with only the
          adjustments that changed.
        </p>
        <button className="primary" onClick={() => setAdding((x) => !x)}>
          + Add worker
        </button>
      </div>
      {adding && (
        <form
          className="panel compact-form"
          onSubmit={(e) => {
            const f = fields(e);
            run(async () => {
              await change("add_worker", {
                id: crypto.randomUUID(),
                name: f.name,
                contact: f.contact,
                workerType,
                basis: f.basis,
                defaultRate: cents(f.defaultRate),
                notes: f.notes,
              });
              setAdding(false);
            });
          }}
        >
          <h3>New worker</h3>
          <div className="three-col">
            <Input name="name" label="Worker name" />
            <Input name="contact" label="Contact" required={false} />
            <label>
              Worker type
              <select
                name="workerType"
                value={workerType}
                onChange={(e) =>
                  setWorkerType(e.target.value as typeof workerType)
                }
              >
                <option value="permanent">Permanent</option>
                <option value="part-time">Part-time</option>
              </select>
            </label>
          </div>
          <div className="three-col">
            <label>
              Pay basis
              <select
                name="basis"
                value={workerType === "permanent" ? "monthly" : undefined}
                disabled={workerType === "permanent"}
              >
                <option value="monthly">Monthly</option>
                <option value="hourly">Hourly</option>
                <option value="daily">Daily</option>
                <option value="event">Per event</option>
              </select>
              {workerType === "permanent" && (
                <input type="hidden" name="basis" value="monthly" />
              )}
            </label>
            <Input
              name="defaultRate"
              label="Preset rate (RM)"
              type="number"
              step="0.01"
              min="0.01"
            />
            <Input name="notes" label="Role / notes" required={false} />
          </div>
          <div className="row">
            <button className="primary" disabled={busy}>
              Save worker
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {state.workers.length > 0 && (
        <div className="profile-list">
          <div
            className="profile-list-header profile-row-layout"
            aria-hidden="true"
          >
            <span>Worker</span>
            <span>Preset rate</span>
            <span>Payroll paid</span>
            <span>Actions</span>
          </div>
          <div role="list" aria-label="Workers">
            {state.workers.map((worker) => (
              <WorkerCard key={worker.id} worker={worker} {...props} />
            ))}
          </div>
        </div>
      )}
      {!state.workers.length && (
        <div className="panel empty">
          <h3>No workers yet</h3>
          <p>
            Add permanent and part-time workers, then record their pay from the
            saved rate.
          </p>
        </div>
      )}
    </div>
  );
}

function WorkerCard({
  worker,
  connected,
  busy,
  change,
  run,
  state,
}: WorkspaceProps & { worker: State["workers"][number] }) {
  const [expanded, setExpanded] = useState(false),
    [paying, setPaying] = useState(false),
    [receipt, setReceipt] = useState<Attachment>();
  const month = today().slice(0, 7);
  return (
    <article
      className={`profile-list-item${expanded ? " expanded" : ""}`}
      role="listitem"
    >
      <div className="profile-row-layout profile-list-row">
        <div className="profile-identity">
          <h3>{worker.name}</h3>
          <div className="profile-identity-meta">
            <span className="profile-type">
              {worker.workerType === "permanent" ? "Permanent" : "Part-time"}
            </span>
            <span className="muted">
              {worker.contact || worker.notes || "No contact saved"}
            </span>
          </div>
        </div>
        <div className="profile-list-value">
          <small className="profile-mobile-label">Preset rate</small>
          <strong>{money(worker.defaultRate)}</strong>
          <small>
            {worker.basis === "monthly"
              ? "Per month"
              : worker.basis === "daily"
                ? "Per day"
                : worker.basis === "hourly"
                  ? "Per hour"
                  : "Per job"}
          </small>
        </div>
        <div className="profile-list-value">
          <small className="profile-mobile-label">Payroll paid</small>
          <strong>
            {money(worker.payments.reduce((n, p) => n + p.amount, 0))}
          </strong>
          <small>
            {worker.payments.length}{" "}
            {worker.payments.length === 1 ? "pay run" : "pay runs"}
          </small>
        </div>
        <div className="profile-list-actions">
          <button
            className="primary"
            onClick={() => {
              setExpanded(true);
              setPaying(true);
            }}
          >
            Record pay
          </button>
          <button
            className="secondary"
            aria-expanded={expanded}
            aria-controls={`worker-records-${worker.id}`}
            onClick={() => setExpanded((x) => !x)}
          >
            {expanded ? "Close history" : "View history"}
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="profile-detail" id={`worker-records-${worker.id}`}>
          <div className="profile-detail-heading">
            <h4>Payroll history</h4>
            <DangerButton
              onClick={() => {
                if (
                  confirm(
                    `Archive ${worker.name} and all linked payroll records?`,
                  )
                )
                  run(() =>
                    change("delete_worker", { id: worker.id, confirmed: true }),
                  );
              }}
            >
              Archive worker
            </DangerButton>
          </div>
          {paying && (
            <form
              className="record-form"
              onSubmit={(e) => {
                const f = fields(e);
                run(async () => {
                  await change("record_worker_payment", {
                    workerId: worker.id,
                    id: crypto.randomUUID(),
                    period: f.period,
                    periodStart: f.periodStart,
                    periodEnd: f.periodEnd,
                    units: Number(f.units),
                    overtimeHours: Number(f.overtimeHours),
                    overtimeRate: cents(f.overtimeRate),
                    bonus: cents(f.bonus),
                    allowance: cents(f.allowance),
                    advance: cents(f.advance),
                    deduction: cents(f.deduction),
                    date: f.date,
                    method: f.method,
                    reference: f.reference,
                    notes: f.notes,
                    receipt,
                  });
                  setPaying(false);
                  setReceipt(undefined);
                });
              }}
            >
              <h4>Record payroll payment</h4>
              <p className="muted">
                Base rate: {money(worker.defaultRate)}{" "}
                {worker.basis === "monthly"
                  ? "per month"
                  : worker.basis === "hourly"
                    ? "per hour"
                    : worker.basis === "daily"
                      ? "per day"
                      : "per job"}
                . Add only the adjustments for this pay run.
              </p>
              <div className="three-col">
                <Input
                  name="period"
                  label="Payroll period"
                  value={new Date(month + "-01T12:00:00").toLocaleString(
                    "en-MY",
                    { month: "long", year: "numeric" },
                  )}
                />
                <Input
                  name="periodStart"
                  label="Period start"
                  type="date"
                  value={month + "-01"}
                />
                <Input
                  name="periodEnd"
                  label="Period end"
                  type="date"
                  value={`${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`}
                />
              </div>
              <div className="three-col">
                <Input
                  name="units"
                  label={
                    worker.workerType === "permanent"
                      ? "Months"
                      : `${worker.basis} units`
                  }
                  type="number"
                  step="0.01"
                  min="0.01"
                  value="1"
                />
                <Input
                  name="overtimeHours"
                  label="Overtime hours"
                  type="number"
                  step="0.25"
                  min="0"
                  value="0"
                />
                <Input
                  name="overtimeRate"
                  label="Overtime rate (RM/hr)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
              </div>
              <div className="three-col">
                <Input
                  name="bonus"
                  label="Bonus (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
                <Input
                  name="allowance"
                  label="Allowance (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
                <Input
                  name="advance"
                  label="Advance paid now (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
              </div>
              <div className="three-col">
                <Input
                  name="deduction"
                  label="Deduction (RM)"
                  type="number"
                  step="0.01"
                  min="0"
                  value="0"
                />
                <Input
                  name="date"
                  label="Payment date"
                  type="date"
                  value={today()}
                />
                <Method />
              </div>
              <div className="two-col">
                <Input
                  name="reference"
                  label="Payment reference"
                  required={false}
                />
                <Input name="notes" label="Notes" required={false} />
              </div>
              <Upload
                kind="receipts"
                value={receipt}
                onChange={setReceipt}
                connected={connected}
              />
              <div className="row">
                <button className="primary" disabled={busy}>
                  Record payment
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setPaying(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
          {worker.payments.map((payment) => (
            <div className="pay-run" key={payment.id}>
              <div>
                <b>{payment.period}</b>
                <small>
                  {payment.periodStart} to {payment.periodEnd} ·{" "}
                  {payment.method}
                </small>
                <small>
                  Base {money(payment.baseRate * payment.units)} · OT{" "}
                  {money(
                    Math.round(payment.overtimeHours * payment.overtimeRate),
                  )}{" "}
                  · Bonus {money(payment.bonus)} · Advance{" "}
                  {money(payment.advance)} · Deductions{" "}
                  {money(payment.deduction)}
                </small>
                <ReceiptLink file={payment.receipt} />
              </div>
              <strong data-tone={tone("expense", payment.amount)}>
                {money(payment.amount)}
              </strong>
              <DangerButton
                onClick={() => {
                  if (confirm(`Archive ${payment.period} payroll record?`))
                    run(() =>
                      change("delete_worker_payment", {
                        workerId: worker.id,
                        paymentId: payment.id,
                        confirmed: true,
                      }),
                    );
                }}
              >
                Archive
              </DangerButton>
            </div>
          ))}
          {!worker.payments.length && !paying && (
            <p className="muted">No payroll payments recorded.</p>
          )}
        </div>
      )}
    </article>
  );
}
