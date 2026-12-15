"use client";
import { tone } from "@/lib/metric";
import { useRef, useState, type FormEvent } from "react";
import { Plus, ArrowRight } from "lucide-react";
import {
  money,
  type Attachment,
  type Entry,
  type Order,
  type State,
} from "@/lib/domain";
import {
  orderPaymentContext,
  paymentPreview,
  type CustomerEntryKind,
} from "@/lib/payment-context";
import { malaysiaDay } from "@/lib/order-workspace";
import { ReceiptLink, Upload } from "./Accounting";

type Props = {
  state: State;
  order: Order;
  kind: CustomerEntryKind;
  connected: boolean;
  busy: boolean;
  submit: (entry: Entry) => Promise<boolean>;
  layout: "drawer" | "finance";
};
const displayDate = (date: string) =>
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
  )[method] || "Other";
export default function CustomerPaymentPanel({
  state,
  order,
  kind,
  connected,
  busy,
  submit,
  layout,
}: Props) {
  const ctx = orderPaymentContext(state, order);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(layout === "finance");
  const maximum = kind === "payment" ? ctx.maxPayment : ctx.maxRefund;
  const blocked =
    kind === "payment" && layout === "drawer" && order.status === "Pending";
  const entries = historyOpen ? ctx.entries : ctx.entries.slice(0, 3);
  return (
    <div className={`context-payment context-payment-${layout}`}>
      <div className="payment-context-info">
        <div className="payment-context-heading">
          <div>
            <h3>Payment summary</h3>
            <p className="muted">
              {order.name} · #{order.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <span className={`badge ${order.status.toLowerCase()}`}>
            {order.status}
          </span>
        </div>
        <div className="payment-context-totals">
          <div>
            <small>Order total</small>
            <strong>{money(order.total)}</strong>
          </div>
          <div>
            <small>Net received</small>
            <strong data-tone={tone("net", ctx.net)}>{money(ctx.net)}</strong>
          </div>
          <div
            className="payment-context-due"
            data-tone={tone(
              "balance",
              order.status === "Cancelled" ? 0 : ctx.balance,
            )}
          >
            <small>Remaining balance</small>
            <strong>
              {order.status === "Cancelled" ? "Not due" : money(ctx.balance)}
            </strong>
          </div>
        </div>
        {ctx.refunded > 0 && (
          <p className="muted small">
            Received {money(ctx.received)} · Refunded {money(ctx.refunded)}
          </p>
        )}
        <div className="payment-context-latest">
          <h4>Most recent transaction</h4>
          {ctx.entries[0] ? (
            <LedgerEntry entry={ctx.entries[0]} />
          ) : (
            <p className="muted">No verified payments or refunds yet.</p>
          )}
        </div>
      </div>
      <div className="payment-context-action">
        {blocked ? (
          <p className="payment-context-message">
            Confirm the pending order using the button below to record its
            initial payment.
          </p>
        ) : maximum <= 0 ? (
          <p className="payment-context-message">
            {kind === "refund"
              ? "No received funds available to refund."
              : order.status === "Cancelled"
                ? "Cancelled orders cannot receive payments."
                : "This order has no outstanding balance."}
          </p>
        ) : formOpen ? (
          <PaymentEntryForm
            key={`${order.id}-${kind}`}
            state={state}
            order={order}
            kind={kind}
            connected={connected}
            busy={busy}
            submit={submit}
            close={layout === "drawer" ? () => setFormOpen(false) : undefined}
          />
        ) : (
          <button
            className="primary"
            disabled={busy}
            onClick={() => setFormOpen(true)}
          >
            Record payment <ArrowRight size={16} />
          </button>
        )}
      </div>
      <div className="payment-context-history">
        <div className="row between wrap">
          <h3>Transaction history</h3>
          <span className="muted small">
            All dates · {ctx.entries.length}{" "}
            {ctx.entries.length === 1 ? "transaction" : "transactions"}
          </span>
        </div>
        {entries.length ? (
          entries.map((e) => <LedgerEntry entry={e} key={e.id} />)
        ) : (
          <p className="muted">No verified transactions recorded.</p>
        )}
        {ctx.entries.length > 3 && (
          <button
            type="button"
            className="text-button"
            onClick={() => setHistoryOpen((x) => !x)}
          >
            {historyOpen
              ? "Show recent transactions"
              : `View all ${ctx.entries.length} transactions`}
          </button>
        )}
      </div>
    </div>
  );
}
function LedgerEntry({ entry: e }: { entry: Entry }) {
  return (
    <div className="payment-context-ledger-row">
      <div>
        <b>
          {e.kind === "refund" ? "Refund" : "Payment"} · {displayDate(e.date)}
        </b>
        <small>
          {e.category}
          {e.reference ? ` · Ref: ${e.reference}` : ""}
        </small>
        {e.note && <small>{e.note}</small>}
        <ReceiptLink file={e.receipt} />
      </div>
      <strong
        data-tone={tone(e.kind === "refund" ? "refund" : "net", e.amount)}
        className={e.kind === "refund" ? "refund-amount" : ""}
      >
        {e.kind === "refund" ? "−" : "+"}
        {money(e.amount)}
      </strong>
    </div>
  );
}
function PaymentEntryForm({
  state,
  order,
  kind,
  connected,
  busy,
  submit,
  close,
}: Omit<Props, "layout"> & { close?: () => void }) {
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState<Attachment>();
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const entryId = useRef<string | null>(null),
    attempt = useRef<string | null>(null),
    lock = useRef(false);
  const preview = paymentPreview(state, order, kind, amount);
  const label = kind === "payment" ? "payment" : "refund";
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || busy || uploading || !preview.valid) return;
    const form = e.currentTarget,
      f = new FormData(form);
    entryId.current ??= crypto.randomUUID();
    const payload: Entry = {
      id: entryId.current,
      kind,
      orderId: order.id,
      amount: preview.cents,
      date: String(f.get("date")),
      category: String(f.get("category")),
      reference: String(f.get("reference") || ""),
      note: String(f.get("note") || ""),
      receipt,
    };
    const signature = JSON.stringify(payload);
    if (attempt.current && attempt.current !== signature) {
      setError(
        "The previous save is unconfirmed. Restore the same details for a safe retry, or close the form and check the ledger before making a different entry.",
      );
      return;
    }
    attempt.current = signature;
    lock.current = true;
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const ok = await submit(payload);
      if (ok) {
        entryId.current = null;
        attempt.current = null;
        setAmount("");
        setReceipt(undefined);
        form.reset();
        setSaved(true);
      } else
        setError(
          `The ${label} could not be confirmed. Review the notice and retry with the same transaction details.`,
        );
    } catch {
      setError(
        `The ${label} could not be confirmed. Retry only with the same transaction details.`,
      );
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  const locked = busy || saving;
  return (
    <form className="contextual-payment-form" onSubmit={handleSubmit}>
      <div className="row between wrap">
        <h3>Record {label}</h3>
        {close && (
          <button
            type="button"
            className="text-button"
            disabled={locked || uploading}
            onClick={close}
          >
            Close form
          </button>
        )}
      </div>
      <p className="muted small">
        {kind === "payment"
          ? "Record only money already received. This does not charge the customer."
          : "Record only money already returned to the customer."}
        {order.status === "Pending" && kind === "payment"
          ? " This does not confirm the order."
          : ""}
      </p>
      <div className="payment-amount-row">
        <label>
          Amount (RM)
          <input
            name="amount"
            type="number"
            required
            min="0.01"
            max={(preview.maximum / 100).toFixed(2)}
            step="0.01"
            inputMode="decimal"
            value={amount}
            disabled={locked}
            onChange={(e) => {
              setAmount(e.target.value);
              setSaved(false);
              setError("");
            }}
            placeholder="0.00"
          />
        </label>
        <button
          type="button"
          className="secondary"
          disabled={locked || preview.maximum <= 0}
          onClick={() => {
            setAmount((preview.maximum / 100).toFixed(2));
            setSaved(false);
            setError("");
          }}
        >
          {kind === "payment"
            ? "Use remaining balance"
            : "Use refundable amount"}
        </button>
      </div>
      {amount !== "" && !preview.valid && (
        <p className="form-error" role="alert">
          Enter an amount between RM0.01 and {money(preview.maximum)}.
        </p>
      )}
      <div className="two-col">
        <label>
          {kind === "payment" ? "Payment date" : "Refund date"}
          <input
            name="date"
            type="date"
            required
            defaultValue={malaysiaDay()}
            disabled={locked}
          />
        </label>
        <label>
          {kind === "payment" ? "Payment method" : "Refund method"}
          <select
            name="category"
            defaultValue={methodName(order.method)}
            disabled={locked}
          >
            {["Bank transfer", "QR payment", "Cash", "Other"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Bank / receipt reference
        <input
          name="reference"
          maxLength={150}
          disabled={locked}
          placeholder="Optional"
        />
      </label>
      <label>
        Notes
        <textarea
          name="note"
          maxLength={1000}
          rows={2}
          disabled={locked}
          placeholder="Optional"
        />
      </label>
      <details className="payment-attachment" open={receipt ? true : undefined}>
        <summary>
          Receipt attachment {receipt ? "(attached)" : "(optional)"}
        </summary>
        <Upload
          kind="receipts"
          value={receipt}
          onChange={setReceipt}
          connected={connected && !locked}
          onPending={setUploading}
        />
      </details>
      {preview.valid && (
        <div className="payment-preview" aria-live="polite">
          <h4>After this {label}</h4>
          <div>
            <span>Previously received (net)</span>
            <b data-tone={tone("net", preview.summary.net)}>
              {money(preview.summary.net)}
            </b>
          </div>
          <div>
            <span>{kind === "payment" ? "New payment" : "New refund"}</span>
            <b
              data-tone={tone(
                kind === "refund" ? "refund" : "net",
                preview.cents,
              )}
            >
              {kind === "refund" ? "−" : "+"}
              {money(preview.cents)}
            </b>
          </div>
          <div>
            <span>New net received</span>
            <b data-tone={tone("net", preview.netAfter)}>
              {money(preview.netAfter)}
            </b>
          </div>
          <div className="preview-final">
            <span>Remaining balance</span>
            <b
              data-tone={tone(
                "balance",
                order.status === "Cancelled" ? 0 : preview.balanceAfter,
              )}
            >
              {order.status === "Cancelled"
                ? "Not due"
                : money(preview.balanceAfter)}
            </b>
          </div>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="payment-saved" role="status">
          {kind === "payment" ? "Payment" : "Refund"} saved. The balance and
          history have been updated.
        </p>
      )}
      <button
        className="primary"
        disabled={locked || uploading || !preview.valid}
        type="submit"
      >
        <Plus size={16} />
        {saving ? "Saving…" : `Save ${label}`}
      </button>
    </form>
  );
}
