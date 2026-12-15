"use client";
import { tone } from "@/lib/metric";
import { useEffect, useState, type FormEvent } from "react";
import {
  ConfirmPayment,
  Upload,
  ReceiptLink,
  SupplierWorkspace,
  PayrollWorkspace,
} from "./Accounting";
import { Today, Customers, Quotes, Editor, type Edit } from "./WorkspaceV2";
import { available, earliestDay } from "@/lib/domain";
import { Reports } from "./Reports";
import Operations from "./Operations";
import OrdersWorkspace from "./OrdersWorkspace";
import CustomerPaymentPanel from "./CustomerPaymentPanel";
import { orderRows, malaysiaDay } from "@/lib/order-workspace";
import { EventShowcase, ShowcaseManager, PhotoPicker } from "./Showcase";
import type { Attachment } from "@/lib/domain";
import {
  ArrowUpRight,
  ArrowRight,
  Plus,
  Minus,
  ShoppingBag,
  ConciergeBell,
  LayoutDashboard,
  Trash2,
  RotateCcw,
  PanelLeftClose,
  PanelLeftOpen,
  Truck,
  Banknote,
  ChartColumn,
  Images,
  UtensilsCrossed,
  ClipboardList,
  Wallet,
  Settings,
  LogOut,
  Search,
  Check,
  CalendarDays,
  Download,
  Users,
  X,
  Menu as MenuIcon,
} from "lucide-react";
import {
  initial,
  mutate,
  place,
  paid,
  money,
  today,
  normalizeState,
  photoUrl,
  type State,
  type Order,
  type Entry,
  type Menu,
} from "@/lib/domain";

const uid = () => crypto.randomUUID();
const token = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
const form = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
const errorText = (e: unknown) =>
  e instanceof Error
    ? e.message.startsWith("[")
      ? "Please check the form fields."
      : e.message
    : "Something went wrong.";
const nav = [
  ["Overview", LayoutDashboard],
  ["Orders", ClipboardList],
  ["Menus", UtensilsCrossed],
  ["Finances", Wallet],
  ["Suppliers", Truck],
  ["Payroll", Banknote],
  ["Reports", ChartColumn],
  ["Settings", Settings],
  ["Catering showcase", Images],
  ["Booking calendar", CalendarDays],
  ["Customers", Users],
] as const;
export default function App({
  connected,
  presentation = false,
}: {
  connected: boolean;
  presentation?: boolean;
}) {
  const KEY = presentation ? "gather-presentation-1" : "gather-v1-demo";
  const cartKey = presentation ? "gather-presentation-cart" : "gather-cart-v2";

  const [confirmOrder, setConfirmOrder] = useState<Order | null>(null);
  const [qrDraft, setQrDraft] = useState<Attachment | null | undefined>();
  const [qrUploading, setQrUploading] = useState(false);
  const [state, setState] = useState<State>(structuredClone(initial));
  const [ready, setReady] = useState(false);
  const [view, setView] = useState("shop");
  const [section, setSection] = useState("Overview");
  const [orderInitialId, setOrderInitialId] = useState("");
  const [schedule, S] = useState<
    | Pick<
        Order,
        "name" | "time" | "date" | "pax" | "address" | "note" | "items"
      >[]
    | null
  >(null);
  useEffect(() => {
    if (!schedule) return;
    const id = setTimeout(() => S(null), 30 * 60 * 1000);
    return () => clearTimeout(id);
  }, [schedule]);
  const [signed, setSigned] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [editor, setEditor] = useState<Edit | null>(null);
  const [booking, B] = useState({ date: "", time: "", pax: "" });
  const [pendingDish, pickDish] = useState<Menu | null>(null);
  const [availability, A] = useState("");
  const guests = Number(booking.pax) || state.settings.minPax;
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<(Order & { paid?: number }) | null>(
    null,
  );
  const [edit, setEdit] = useState<Menu | null>(null);
  const [menuPhotoFailed, setMenuPhotoFailed] = useState(false);
  const [menuUploading, setMenuUploading] = useState(false);
  const [orderInitialStatus, setOrderInitialStatus] = useState("All");
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryKind, setEntryKind] = useState("payment");
  const [entryOrder, setEntryOrder] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("gather-sidebar") === "compact");
    } catch {
      /* Storage may be disabled. */
    }
  }, []);
  const toggleSidebar = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(
        "gather-sidebar",
        collapsed ? "expanded" : "compact",
      );
    } catch {
      /* Keep the preference for this session. */
    }
  };
  const [mobileNav, setMobileNav] = useState(false);
  const [shopQuery, setShopQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  async function api(action: string, data: unknown) {
    const r = await fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, data }),
    });
    const value = await r.json();
    if (!r.ok) throw Error(value.error);
    return value;
  }
  async function refresh(admin = false) {
    const r = await fetch("/api/data" + (admin ? "?admin=1" : ""), {
      cache: "no-store",
    });
    const data = await r.json();
    if (!r.ok) {
      if (r.status === 401) setSigned(false);
      throw Error(data.error);
    }
    setState((s) => (admin ? data : { ...s, ...data }));
    return data;
  }
  useEffect(() => {
    (async () => {
      try {
        if (connected) await refresh();
        else {
          const raw = localStorage.getItem(KEY);
          if (raw) setState(normalizeState(JSON.parse(raw)));
          else if (presentation) {
            const { presentationState } = await import("@/lib/presentation");
            const stored = localStorage.getItem(KEY);
            if (stored) setState(normalizeState(JSON.parse(stored)));
            else save(presentationState());
          }
        }
        try {
          const saved = JSON.parse(localStorage.getItem(cartKey) || "null");
          if (
            saved?.cart &&
            saved?.booking &&
            Date.now() - saved.at < 7 * 86400000
          ) {
            setCart(saved.cart);
            B(saved.booking);
          }
        } catch {}
        const fragment = location.hash.slice(1);
        if (fragment === "events") setView("events");
        if (fragment.startsWith("track=")) {
          setView("track");
          const t = fragment.slice(6);
          if (connected) setResult(await api("track", { token: t }));
          else {
            const s = JSON.parse(
              localStorage.getItem(KEY) || JSON.stringify(initial),
            ) as State;
            const o = s.orders.find((o) => o.token === t);
            if (o) setResult({ ...o, paid: paid(s, o.id) });
          }
        }
      } catch (e) {
        setNotice(errorText(e));
      } finally {
        setReady(true);
      }
    })();
  }, [connected, KEY, presentation, cartKey]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(
          cartKey,
          JSON.stringify({ booking, cart, at: Date.now() }),
        );
      } catch {}
  }, [cart, booking, ready, cartKey]);
  useEffect(() => {
    A("");
    if (
      !ready ||
      !booking.date ||
      !booking.pax ||
      !["checkout", "shop"].includes(view)
    )
      return;
    let active = true;
    A("Checking availability…");
    const timer = setTimeout(async () => {
      try {
        const ok = connected
          ? (await api("availability", { date: booking.date, pax: guests }))
              .available
          : available(state, booking.date, guests);
        if (active)
          A(
            ok
              ? "Available for " + guests + " guests"
              : "Unavailable. Check the date and guest count.",
          );
      } catch {
        if (active) A("Unable to check. We’ll verify when you submit.");
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [booking.date, booking.pax, guests, connected, ready, state, view]);
  const validPlan =
    booking.date >= earliestDay(state) &&
    !!booking.time &&
    !!booking.pax &&
    Number.isInteger(guests) &&
    guests >= state.settings.minPax &&
    guests <= 10000;
  const blocked = availability.startsWith("Unavailable");
  const checking = availability.startsWith("Checking");
  function focusPlan() {
    const form = document.getElementById(
      "service-plan",
    ) as HTMLFormElement | null;
    form?.scrollIntoView({ block: "center" });
    (
      form?.querySelector<HTMLInputElement>("input:invalid") ??
      form?.querySelector<HTMLInputElement>("input")
    )?.focus({ preventScroll: true });
  }
  function addDish(m: Menu) {
    if (!validPlan || blocked || checking) {
      pickDish(m);
      focusPlan();
      return;
    }
    pickDish(null);
    qty(m.id, guests);
  }
  const planner = (
    <div className="vplanner">
      {view === "shop" && (
        <header className="plan-title">
          <span>
            <CalendarDays size={24} />
          </span>
          <div>
            <h2>Plan your catering</h2>
            <p>
              Choose a date, time and guest count. Each dish starts with one
              portion per guest.
            </p>
          </div>
        </header>
      )}
      <div className="three-col">
        <label>
          Catering date
          <input
            type="date"
            name="date"
            min={earliestDay(state)}
            required
            value={booking.date}
            onChange={(e) => B({ ...booking, date: e.target.value })}
          />
        </label>
        <label>
          Serving time
          <input
            required
            type="time"
            name="time"
            value={booking.time}
            onChange={(e) => B({ ...booking, time: e.target.value })}
          />
        </label>
        <label>
          Guests
          <input
            required
            type="number"
            name="pax"
            min={state.settings.minPax}
            max={10000}
            placeholder={"Minimum " + state.settings.minPax}
            value={booking.pax}
            onChange={(e) => B({ ...booking, pax: e.target.value })}
          />
        </label>
      </div>
      <div className="plan-actions">
        <div role="status">
          {view === "shop" && pendingDish && (
            <b>Complete your details to add {pendingDish.name}.</b>
          )}
          <small className={blocked ? "form-error" : ""}>
            {availability ||
              (view === "shop"
                ? "Minimum " +
                  state.settings.minPax +
                  " guests · " +
                  state.settings.leadDays +
                  " days’ notice"
                : "Changing guests won’t change portions already selected.")}
          </small>
        </div>
        {view === "shop" && (
          <button
            className="primary"
            disabled={checking || blocked}
            type="submit"
          >
            {checking
              ? "Checking…"
              : pendingDish
                ? "Add " + pendingDish.name
                : "Choose dishes"}{" "}
            <ArrowRight size={17} />
          </button>
        )}
      </div>
    </div>
  );
  function save(s: State) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      throw Error(
        "Browser storage is full or unavailable. Try a smaller photo or enable site storage.",
      );
    }
    setState(s);
  }
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await work();
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function change(action: string, data: unknown) {
    if (connected) {
      await api(action, data);
      await refresh(true);
    } else {
      const s = structuredClone(state);
      mutate(s, action, data, "Admin", true);
      save(s);
    }
    setNotice("Saved successfully.");
  }
  async function recordCustomerEntry(entry: Entry): Promise<boolean> {
    let saved = false;
    await run(async () => {
      try {
        await change("entry", entry);
        saved = true;
      } catch (error) {
        // A lost response may hide a successful save. Re-read the ledger before retrying.
        if (connected) {
          try {
            const latest = (await refresh(true)) as State;
            if (latest.entries.some((e) => e.id === entry.id)) {
              saved = true;
              setNotice("Saved successfully.");
              return;
            }
          } catch {
            /* Retain the original failure; a retry uses the same entry ID. */
          }
        }
        throw error;
      }
    });
    return saved;
  }
  const selectedFinanceOrder = state.orders.find((o) => o.id === entryOrder);
  const items = state.menus.filter((m) => m.active);
  const count = items.reduce((a, m) => a + (cart[m.id] || 0), 0);
  const total = items.reduce((a, m) => a + m.price * (cart[m.id] || 0), 0);
  const qty = (id: string, n: number) =>
    setCart((c) => ({
      ...c,
      [id]: Math.max(0, Math.min(10000, (c[id] || 0) + n)),
    }));
  const go = (v: string) => {
    pickDish(null);
    setView(v);
    setNotice("");
    if (v !== "track")
      history.replaceState(
        null,
        "",
        location.pathname + (v === "events" ? "#events" : ""),
      );
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const navigate = (name: string) => {
    setEditor(null);
    setSection(name);
    setEdit(null);
    setMobileNav(false);
    setNotice("");
    if (name === "Orders") {
      setOrderInitialStatus("All");
      setOrderInitialId("");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const openOrder = (o: Order) => {
    navigate("Orders");
    setOrderInitialId(o.id);
  };
  const start = (e: Edit) => {
    navigate(e.old ? "Edit order" : "Create order");
    setEditor(e);
  };
  const pendingOrders = state.orders.filter((o) => o.status === "Pending");

  const shopItems = items.filter(
    (m) =>
      (category === "All" ||
        m.category === category ||
        (category === "Mains" && m.category === "Packages")) &&
      (m.name + " " + m.description)
        .toLowerCase()
        .includes(shopQuery.trim().toLowerCase()),
  );
  const visibleEntries = state.entries.filter(
    (e) => (!from || e.date >= from) && (!to || e.date <= to),
  );
  const received = visibleEntries.reduce(
    (a, e) =>
      a +
      (e.kind === "payment" ? e.amount : e.kind === "refund" ? -e.amount : 0),
    0,
  );
  const expenses = visibleEntries
    .filter((e) => e.kind === "expense")
    .reduce((a, e) => a + e.amount, 0);
  const outstanding = state.orders
    .filter((o) => o.status !== "Cancelled")
    .reduce((a, o) => a + o.total - paid(state, o.id), 0);
  function csv() {
    const rows = [
      ["Date", "Type", "Category", "Amount MYR", "Order", "Reference", "Note"],
      ...visibleEntries.map((e) => [
        e.date,
        e.kind,
        e.category,
        (e.amount / 100).toFixed(2),
        e.orderId,
        e.reference,
        e.note,
      ]),
    ];
    const data = rows
      .map((r) =>
        r
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + data], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "gather-transactions.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  const badge = (status: string) => (
    <span className={"badge " + status.toLowerCase()}>{status}</span>
  );
  function orderCard(o: Order & { paid?: number }) {
    return (
      <div className="panel confirmation">
        <div className="check-icon">
          <Check />
        </div>
        <p className="eyebrow">YOUR GATHERING</p>
        <h2>
          {o.status === "Pending"
            ? "Request received."
            : o.status === "Cancelled"
              ? "Order cancelled."
              : "Your order, at a glance."}
        </h2>
        <p>
          Reference {o.id.slice(0, 8).toUpperCase()} · {badge(o.status)}
        </p>
        <div className="detail-grid">
          <div>
            <small>DELIVERY</small>
            <b>
              {o.date} at {o.time}
            </b>
          </div>
          <div>
            <small>GUESTS</small>
            <b>{o.pax} people</b>
          </div>
          <div>
            <small>TOTAL</small>
            <b>{money(o.total)}</b>
          </div>
          <div>
            <small>RECEIVED</small>
            <b>{money(o.paid ?? 0)}</b>
          </div>
        </div>
        <div className="line-items">
          {o.items.map((i, n) => (
            <div key={n}>
              <span>
                {i.name} × {i.qty}
              </span>
              <b>{money(i.price * i.qty)}</b>
            </div>
          ))}
        </div>
        <p>
          Delivery {money(o.delivery ?? 0)} · Discount {money(o.discount ?? 0)}{" "}
          · Balance {money(o.total - (o.paid ?? 0))}
        </p>
        <p>{o.address}</p>
        <div className="payment-instructions">
          <b>
            {o.method === "cash"
              ? "Pay by cash"
              : o.method === "qr"
                ? "Pay by QR"
                : "Bank transfer"}
          </b>
          {o.method === "cash" ? (
            <p>
              Pay the team when collecting or receiving your order. The
              administrator records cash after collection.
            </p>
          ) : (
            <>
              <p>
                {state.settings.bank && state.settings.account
                  ? `${state.settings.bank} · ${state.settings.account} · ${state.settings.holder}`
                  : "We’ll share payment details when we confirm your request."}
              </p>
              {o.method === "qr" && state.settings.qr && (
                <img
                  className="qr"
                  src={state.settings.qr}
                  alt="Merchant payment QR code"
                />
              )}
              <p>
                Use {o.id.slice(0, 8).toUpperCase()} as your reference. Payment
                is confirmed only after the administrator verifies it.
              </p>
            </>
          )}
        </div>
        <label>
          Private tracking code
          <input readOnly value={o.token} />
        </label>
        <p className="muted small">
          Save this code to return to your order. Anyone with the code can view
          it.
        </p>
        <div className="row">
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(
                  location.origin + location.pathname + "#track=" + o.token,
                );
                setNotice("Private tracking link copied.");
              })
            }
          >
            Copy tracking link
          </button>
          <button className="secondary" onClick={() => window.print()}>
            Print order summary
          </button>
        </div>
      </div>
    );
  }
  if (schedule)
    return (
      <main className="public-main v2">
        <div className="vline">
          <h1>Service schedule</h1>
          <button className="secondary" onClick={() => S(null)}>
            Sign out
          </button>
        </div>
        <p>
          Read-only snapshot · Sign in again to refresh. Closes after 30
          minutes.
        </p>
        {!schedule.length && <p>No upcoming confirmed orders.</p>}
        {schedule.map((o, i) => (
          <section className="panel" key={i}>
            <h3>
              {o.date} · {o.time} · {o.name}
            </h3>
            <p>
              {o.pax} guests · {o.address}
            </p>
            {o.items.map((x, j) => (
              <div key={j}>
                {x.qty} × {x.name}
              </div>
            ))}
            <b>{o.note}</b>
          </section>
        ))}
      </main>
    );
  if (!ready)
    return (
      <main className="loading">
        <ConciergeBell />
        <h2>Setting the table…</h2>
      </main>
    );
  return (
    <>
      {confirmOrder && (
        <ConfirmPayment
          order={confirmOrder}
          state={state}
          connected={connected}
          busy={busy}
          cancel={() => setConfirmOrder(null)}
          submit={(data) =>
            run(async () => {
              await change("confirm", data);
              setConfirmOrder(null);
            })
          }
        />
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {view === "admin" && signed ? (
        <div className={collapsed ? "admin-shell is-compact" : "admin-shell"}>
          <aside>
            <div className="sidebar-head">
              <button
                type="button"
                className="brand"
                aria-label="Gather storefront"
                onClick={() => go("shop")}
              >
                <span className="brand-icon">
                  <ConciergeBell size={22} />
                </span>
                gather<span className="brand-dot">.</span>
              </button>
              <button
                type="button"
                className="sidebar-toggle"
                aria-controls="workspace-navigation"
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleSidebar}
              >
                {collapsed ? (
                  <PanelLeftOpen size={20} />
                ) : (
                  <PanelLeftClose size={20} />
                )}
              </button>
            </div>
            <button
              className="mobile-nav-toggle secondary"
              aria-controls="workspace-navigation"
              aria-expanded={mobileNav}
              onClick={() => setMobileNav(!mobileNav)}
            >
              <MenuIcon size={18} /> {section}
            </button>
            <nav
              id="workspace-navigation"
              aria-label="Workspace navigation"
              className={mobileNav ? "workspace-nav is-open" : "workspace-nav"}
            >
              {[
                {
                  label: "Workspace",
                  links: [nav[0], nav[1], nav[9], nav[10]],
                },
                { label: "Catalogue", links: [nav[2], nav[8]] },
                { label: "Finance", links: nav.slice(3, 7) },
                { label: "Preferences", links: nav.slice(7, 8) },
              ].map(({ label, links }) => (
                <div
                  className="nav-group"
                  role="group"
                  aria-label={label}
                  key={label}
                >
                  <p className="sidebar-label">{label}</p>
                  {links.map(([name, Icon]) => (
                    <button
                      key={name}
                      title={collapsed ? name : undefined}
                      aria-label={
                        name === "Orders" && pendingOrders.length
                          ? name + ", " + pendingOrders.length + " pending"
                          : name
                      }
                      aria-current={section === name ? "page" : undefined}
                      className={section === name ? "selected" : ""}
                      onClick={() => navigate(name)}
                    >
                      <Icon size={19} />
                      <span className="nav-text">{name}</span>
                      {name === "Orders" && pendingOrders.length > 0 && (
                        <span className="nav-count" data-tone="review">
                          {pendingOrders.length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <p>
                <span className="online-dot" /> {state.settings.company}
              </p>
              <button
                aria-label="Open storefront"
                title={collapsed ? "Open storefront" : undefined}
                onClick={() => go("shop")}
              >
                <ArrowUpRight size={18} />{" "}
                <span className="nav-text">Open storefront</span>
              </button>
              <button
                aria-label="Sign out"
                title={collapsed ? "Sign out" : undefined}
                onClick={() =>
                  run(async () => {
                    if (connected) await api("logout", {});
                    setSigned(false);
                    if (connected) {
                      setState(structuredClone(initial));
                      await refresh();
                    }
                    go("shop");
                  })
                }
              >
                <LogOut size={18} /> <span className="nav-text">Sign out</span>
              </button>
            </div>
          </aside>
          <main className="admin-main">
            <header className="admin-top">
              <span>
                Catering workspace <span className="muted">/ {section}</span>
              </span>
              <span className="avatar">G</span>
            </header>
            <div className="admin-content">
              <div className="page-title">
                <div>
                  <h1>
                    {section === "Overview"
                      ? "Daily overview"
                      : section === "Reports"
                        ? "Business reports"
                        : section}
                  </h1>
                  <p className="muted">
                    {
                      (
                        {
                          Overview:
                            "Service times and balances for the selected day. Attention items cover all dates.",
                          Customers:
                            "Open a customer to see their bookings or repeat an order.",
                          Orders:
                            "Review requests, confirm payments and track preparation.",
                          Menus:
                            "Manage dishes customers can order individually.",
                          Finances:
                            "Track money received, refunds and business expenses.",
                          "Catering showcase":
                            "Publish examples of food service at different occasions.",
                          "Booking calendar":
                            "View catering bookings and available capacity by service date.",
                          Suppliers: "Manage invoices and supplier payments.",
                          Payroll:
                            "Manage worker profiles and salary payments.",
                          Reports:
                            "Review monthly sales, cash movement, supplier costs and payroll.",
                          Settings:
                            "Manage business details, payment instructions and booking rules.",
                        } as Record<string, string>
                      )[section]
                    }
                  </p>
                </div>
                {section === "Orders" && (
                  <button className="primary" onClick={() => start({})}>
                    <Plus size={17} />
                    Create order
                  </button>
                )}
                {section === "Menus" && (
                  <button
                    className="primary"
                    disabled={busy || menuUploading || !!edit}
                    onClick={() => {
                      setMenuPhotoFailed(false);
                      setEdit({
                        id: uid(),
                        name: "",
                        description: "",
                        category: "Mains",
                        price: 1000,
                        active: true,
                        emoji: "",
                        photo: "celebration",
                      });
                    }}
                  >
                    <Plus size={17} /> Add menu
                  </button>
                )}
              </div>
              {section === "Overview" && (
                <Today s={state} go={navigate} start={start} open={openOrder} />
              )}
              {section === "Customers" && (
                <Customers s={state} open={openOrder} start={start} />
              )}
              {editor && (
                <Editor
                  s={state}
                  edit={editor}
                  cancel={() => navigate("Orders")}
                  busy={busy}
                  save={async (data) => {
                    setBusy(true);
                    try {
                      await change("manual", data);
                      navigate("Orders");
                      if (!data.draft) setOrderInitialId(String(data.id));
                      setNotice(
                        data.draft ? "Quotation saved." : "Order saved.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              )}
              {section === "Orders" && <Quotes s={state} start={start} />}
              {section === "Booking calendar" && (
                <Operations
                  state={state}
                  openOrder={(o) => {
                    navigate("Orders");
                    setOrderInitialId(o.id);
                  }}
                  openOrders={() => navigate("Orders")}
                />
              )}
              {section === "Orders" && (
                <OrdersWorkspace
                  start={start}
                  key={`${orderInitialStatus}-${orderInitialId}`}
                  state={state}
                  busy={busy}
                  notice={notice}
                  initialStatus={orderInitialStatus}
                  initialOrderId={orderInitialId}
                  onConfirm={setConfirmOrder}
                  onStatus={(o, status) =>
                    run(() => change("status", { id: o.id, status }))
                  }
                  connected={connected}
                  onPayment={recordCustomerEntry}
                />
              )}
              {section === "Menus" && (
                <>
                  {edit && (
                    <form
                      key={edit.id}
                      className="panel editor"
                      onSubmit={(e) => {
                        const f = form(e);
                        if (menuUploading || menuPhotoFailed || busy) return;
                        run(async () => {
                          await change("menu", {
                            ...edit,
                            name: f.name,
                            description: f.description,
                            category: f.category,
                            price: Math.round(Number(f.price) * 100),
                            emoji: edit.emoji || "",
                            active: f.active === "on",
                          });
                          setEdit(null);
                        });
                      }}
                    >
                      <div className="panel-heading">
                        <h3>
                          {state.menus.some((m) => m.id === edit.id)
                            ? "Edit menu"
                            : "Add menu"}
                        </h3>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => setEdit(null)}
                          disabled={menuUploading}
                          aria-label="Close menu editor"
                        >
                          <X />
                        </button>
                      </div>
                      <div className="three-col">
                        <Field label="Name" name="name" value={edit.name} />
                        <Field
                          label="Price per person (RM)"
                          name="price"
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={edit.price / 100}
                        />
                      </div>
                      <label>
                        Description
                        <textarea
                          name="description"
                          defaultValue={edit.description}
                        />
                      </label>
                      <PhotoPicker
                        value={edit}
                        connected={connected}
                        onPending={setMenuUploading}
                        onFailed={setMenuPhotoFailed}
                        onChange={(p) =>
                          setEdit((old) =>
                            old?.id === edit.id ? { ...old, ...p } : old,
                          )
                        }
                      />
                      <div className="row top-space">
                        <select
                          aria-label="Menu category"
                          name="category"
                          defaultValue={edit.category}
                        >
                          {["Packages", "Mains", "Desserts", "Drinks"].map(
                            (x) => (
                              <option key={x} value={x}>
                                {x === "Packages" ? "Meal dishes (legacy)" : x}
                              </option>
                            ),
                          )}
                        </select>
                        <label className="checkbox">
                          <input
                            type="checkbox"
                            name="active"
                            defaultChecked={edit.active}
                          />{" "}
                          Available to order
                        </label>
                        <button
                          className="primary"
                          disabled={busy || menuUploading || menuPhotoFailed}
                        >
                          Save menu
                        </button>
                      </div>
                    </form>
                  )}
                  <div className="menu-grid">
                    {state.menus
                      .filter((m) => !m.deletedAt)
                      .map((m) => (
                        <div className="panel menu-admin" key={m.id}>
                          <img
                            className="admin-menu-photo"
                            src={photoUrl(m, true)}
                            alt={m.name}
                          />
                          <div>
                            <small className="eyebrow">
                              {m.category === "Packages" ? "Mains" : m.category}
                            </small>
                            <h3>{m.name}</h3>
                            <p className="muted">{m.description}</p>
                            <div className="row between">
                              <b>{money(m.price)} / pax</b>
                              {badge(m.active ? "Available" : "Archived")}
                            </div>
                          </div>
                          <div className="dish-actions">
                            <button
                              className="secondary"
                              disabled={busy || menuUploading}
                              onClick={() => {
                                setMenuPhotoFailed(false);
                                setEdit(m);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                            >
                              Edit menu
                            </button>
                            <button
                              type="button"
                              className="danger-button"
                              disabled={busy || menuUploading}
                              aria-label={"Delete " + m.name}
                              onClick={() => {
                                if (
                                  !confirm(
                                    "Delete “" +
                                      m.name +
                                      "” from the menu? Existing orders and quotations will stay intact. You can restore it from Deleted menus.",
                                  )
                                )
                                  return;
                                run(async () => {
                                  await change("delete_menu", {
                                    id: m.id,
                                    confirmed: true,
                                  });
                                  if (edit?.id === m.id) setEdit(null);
                                  setCart((c) => {
                                    const next = { ...c };
                                    delete next[m.id];
                                    return next;
                                  });
                                  if (pendingDish?.id === m.id) pickDish(null);
                                  setNotice(
                                    m.name +
                                      " deleted. Restore it under Deleted menus.",
                                  );
                                });
                              }}
                            >
                              <Trash2 size={16} />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                  {state.menus.some((m) => m.deletedAt) && (
                    <details className="panel v2 deleted-menus">
                      <summary>
                        Deleted menus (
                        {state.menus.filter((m) => m.deletedAt).length})
                      </summary>
                      {state.menus
                        .filter((m) => m.deletedAt)
                        .map((m) => (
                          <div className="vline" key={m.id}>
                            <b>{m.name}</b>
                            <button
                              className="secondary"
                              disabled={busy || menuUploading}
                              onClick={() =>
                                run(async () => {
                                  await change("restore_menu", {
                                    id: m.id,
                                    confirmed: true,
                                  });
                                  setNotice(
                                    "Restored as archived. Edit the dish to make it available.",
                                  );
                                })
                              }
                            >
                              <RotateCcw size={16} /> Restore
                            </button>
                          </div>
                        ))}
                    </details>
                  )}
                </>
              )}
              {section === "Catering showcase" && (
                <ShowcaseManager
                  events={state.events}
                  connected={connected}
                  busy={busy}
                  change={change}
                  run={run}
                />
              )}
              {section === "Finances" && (
                <>
                  <div className="toolbar">
                    <label>
                      From
                      <input
                        aria-label="From date"
                        type="date"
                        value={from}
                        onChange={(e) => setFrom(e.target.value)}
                      />
                    </label>
                    <label>
                      To
                      <input
                        aria-label="To date"
                        type="date"
                        value={to}
                        onChange={(e) => setTo(e.target.value)}
                      />
                    </label>
                    <button className="secondary" onClick={csv}>
                      <Download size={16} /> Export CSV
                    </button>
                  </div>
                  <div className="stats">
                    <Stat
                      title="Net receipts"
                      value={money(received)}
                      color={tone("net", received)}
                      hint="Payments minus refunds, selected dates"
                    />
                    <Stat
                      title="Expenses paid"
                      value={money(expenses)}
                      color={tone("expense", expenses)}
                      hint="Includes supplier and payroll payments"
                    />
                    <Stat
                      title="Net cash movement"
                      value={money(received - expenses)}
                      color={tone("net", received - expenses)}
                      hint="Cash movement, not accounting profit"
                    />
                    <Stat
                      title="Customer balances"
                      value={money(outstanding)}
                      color={tone("balance", outstanding)}
                      hint="All dates, excluding cancelled orders"
                    />
                  </div>
                  <div className="panel-heading finance-action">
                    <h3>Transactions</h3>
                    <button
                      className="primary"
                      onClick={() => setEntryOpen(!entryOpen)}
                      aria-expanded={entryOpen}
                    >
                      {entryOpen ? "Close form" : "+ Record transaction"}
                    </button>
                  </div>
                  {entryOpen && (
                    <div className="panel transaction-form">
                      <h3>Record a transaction</h3>
                      <p className="muted small">
                        Record only verified money received, returned or spent.
                        Selecting a customer order shows its full payment
                        history.
                      </p>
                      <div className="finance-order-selector two-col">
                        <label>
                          Type
                          <select
                            name="kind"
                            value={entryKind}
                            disabled={busy}
                            onChange={(e) => setEntryKind(e.target.value)}
                          >
                            <option value="payment">Customer payment</option>
                            <option value="refund">Customer refund</option>
                            <option value="expense">Business expense</option>
                          </select>
                        </label>
                        {entryKind !== "expense" && (
                          <label>
                            Customer order
                            <select
                              name="orderId"
                              value={entryOrder}
                              disabled={busy}
                              onChange={(e) => setEntryOrder(e.target.value)}
                            >
                              <option value="">Choose order</option>
                              {orderRows(state, malaysiaDay()).map((row) => {
                                const o = row.order;
                                return (
                                  <option key={o.id} value={o.id}>
                                    {o.name} · #{o.id.slice(0, 8).toUpperCase()}{" "}
                                    ·{" "}
                                    {entryKind === "refund"
                                      ? `${money(row.received)} received`
                                      : o.status === "Cancelled"
                                        ? "Cancelled"
                                        : `${money(row.balance)} due`}
                                  </option>
                                );
                              })}
                            </select>
                          </label>
                        )}
                      </div>
                      {entryKind === "expense" ? (
                        <form
                          onSubmit={(e) => {
                            const f = form(e);
                            const el = e.currentTarget;
                            run(async () => {
                              await change("entry", {
                                ...f,
                                kind: "expense",
                                orderId: "",
                                id: uid(),
                                amount: Math.round(Number(f.amount) * 100),
                              });
                              el.reset();
                              setEntryOpen(false);
                              setEntryOrder("");
                            });
                          }}
                        >
                          <div className="three-col">
                            <Field
                              label="Amount (RM)"
                              name="amount"
                              type="number"
                              min="0.01"
                              step="0.01"
                            />
                            <Field
                              label="Date"
                              name="date"
                              type="date"
                              value={today()}
                            />
                            <label>
                              Expense category
                              <select name="category">
                                {[
                                  "Ingredients",
                                  "Transport",
                                  "Utilities",
                                  "Other",
                                ].map((x) => (
                                  <option key={x}>{x}</option>
                                ))}
                              </select>
                            </label>
                            <Field
                              label="Bank / receipt reference"
                              name="reference"
                              required={false}
                            />
                          </div>
                          <label>
                            Notes
                            <textarea name="note" />
                          </label>
                          <button className="primary" disabled={busy}>
                            <Plus size={16} /> Save expense
                          </button>
                        </form>
                      ) : selectedFinanceOrder ? (
                        <CustomerPaymentPanel
                          key={`${selectedFinanceOrder.id}-${entryKind}`}
                          order={selectedFinanceOrder}
                          state={state}
                          kind={entryKind === "refund" ? "refund" : "payment"}
                          connected={connected}
                          busy={busy}
                          submit={recordCustomerEntry}
                          layout="finance"
                        />
                      ) : (
                        <p className="payment-context-message">
                          Select a customer order to review its balance and
                          transactions before recording a {entryKind}.
                        </p>
                      )}
                    </div>
                  )}
                  <div className="panel table-wrap">
                    <h3>Transaction history</h3>
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Type</th>
                          <th>Category</th>
                          <th>Reference / notes</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleEntries.map((e) => (
                          <tr key={e.id}>
                            <td>{e.date}</td>
                            <td>{badge(e.kind)}</td>
                            <td>{e.category}</td>
                            <td>
                              {e.reference}
                              <ReceiptLink file={e.receipt} />
                              <small className="block muted">{e.note}</small>
                            </td>
                            <td
                              className="number"
                              data-tone={tone(
                                e.kind === "payment" ? "net" : e.kind,
                                e.amount,
                              )}
                            >
                              {e.kind === "payment" ? "+" : "−"}
                              {money(e.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!visibleEntries.length && (
                      <Empty
                        title="A clean ledger"
                        text="Verified payments and expenses will appear here."
                      />
                    )}
                  </div>
                </>
              )}
              {section === "Suppliers" && (
                <SupplierWorkspace
                  state={state}
                  connected={connected}
                  busy={busy}
                  change={change}
                  run={run}
                />
              )}
              {section === "Payroll" && (
                <PayrollWorkspace
                  state={state}
                  connected={connected}
                  busy={busy}
                  change={change}
                  run={run}
                />
              )}
              {section === "Reports" && <Reports state={state} />}
              {section === "Settings" && (
                <details className="panel v2">
                  <summary>Backups, archive and recent activity</summary>
                  <p>
                    Contains private customer and payment records. Store
                    securely. Attachments are not included.
                  </p>
                  <button
                    className="secondary"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.download = "gather-" + today() + ".json";
                      a.href = URL.createObjectURL(
                        new Blob([JSON.stringify(state)], {
                          type: "application/json",
                        }),
                      );
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                    }}
                  >
                    Download data backup
                  </button>
                  <h4>Archived records ({state.archive?.length ?? 0})</h4>
                  {state.archive?.map((r, i) => {
                    const rec = r.record as Record<string, string>;
                    return (
                      <div className="vline" key={i}>
                        <span>
                          {r.action.replace("delete_", "").replaceAll("_", " ")}{" "}
                          · {rec.name || rec.period || rec.reference} ·{" "}
                          {r.at.slice(0, 10)}
                        </span>
                        <button
                          disabled={busy}
                          className="secondary"
                          onClick={() => {
                            if (
                              confirm(
                                "Restore this record and linked ledger entries?",
                              )
                            )
                              run(() =>
                                change("restore", {
                                  at: r.at,
                                  action: r.action,
                                }),
                              );
                          }}
                        >
                          Restore
                        </button>
                      </div>
                    );
                  })}
                  <h4>Recent activity</h4>
                  {state.audit.slice(0, 25).map((x, i) => (
                    <p key={i}>
                      {new Date(x.at).toLocaleString("en-MY", {
                        timeZone: "Asia/Kuala_Lumpur",
                      })}{" "}
                      · {x.actor ?? "Legacy"} · {x.action} ·{" "}
                      {x.target?.slice(0, 8)}
                    </p>
                  ))}
                </details>
              )}
              {section === "Settings" && (
                <form
                  className="panel settings-form"
                  onSubmit={(e) => {
                    const f = form(e);
                    run(() =>
                      change("settings", {
                        ...f,
                        qrFile:
                          qrDraft === undefined
                            ? state.settings.qrFile
                            : qrDraft || undefined,
                        qr: (
                          qrDraft === undefined
                            ? state.settings.qrFile
                            : qrDraft
                        )
                          ? "/api/files?qr=1"
                          : qrDraft === null
                            ? ""
                            : state.settings.qr,
                        leadDays: Number(f.leadDays),
                        minPax: Number(f.minPax),
                        capacity: Number(f.capacity),
                      }),
                    );
                  }}
                >
                  <h3>The details behind your table</h3>
                  <Field
                    label="Company name"
                    name="company"
                    value={state.settings.company}
                  />
                  <h4>Payment instructions</h4>
                  <p className="muted small">
                    Check the bank details and QR code before sharing them with
                    customers.
                  </p>
                  <div className="three-col">
                    <Field
                      label="Bank name"
                      name="bank"
                      value={state.settings.bank}
                      required={false}
                    />
                    <Field
                      label="Account number"
                      name="account"
                      value={state.settings.account}
                      required={false}
                    />
                    <Field
                      label="Account holder"
                      name="holder"
                      value={state.settings.holder}
                      required={false}
                    />
                  </div>
                  <Upload
                    kind="qr"
                    connected={connected}
                    value={
                      qrDraft === undefined
                        ? state.settings.qrFile
                        : qrDraft || undefined
                    }
                    onChange={(f) => setQrDraft(f || null)}
                    onPending={setQrUploading}
                  />
                  {(qrDraft === undefined
                    ? state.settings.qrFile
                    : qrDraft) && (
                    <img
                      className="qr top-space"
                      alt="Merchant QR preview"
                      src={
                        "/api/files?path=" +
                        encodeURIComponent(
                          (qrDraft === undefined
                            ? state.settings.qrFile
                            : qrDraft)!.path,
                        )
                      }
                    />
                  )}
                  {!state.settings.qrFile &&
                    qrDraft === undefined &&
                    state.settings.qr && (
                      <img
                        className="qr"
                        src={state.settings.qr}
                        alt="Current merchant QR"
                      />
                    )}
                  <p className="muted small">
                    Choose an image, then Save settings. Replacing the image
                    preserves the original file for existing records.
                  </p>
                  <h4>Booking rules</h4>
                  <div className="three-col">
                    <Field
                      label="Minimum guests"
                      name="minPax"
                      type="number"
                      min="1"
                      value={state.settings.minPax}
                    />
                    <Field
                      label="Advance notice (days)"
                      name="leadDays"
                      type="number"
                      min="0"
                      value={state.settings.leadDays}
                    />
                    <Field
                      label="Maximum guests per date"
                      name="capacity"
                      type="number"
                      min="1"
                      value={state.settings.capacity}
                    />
                  </div>
                  <button className="primary" disabled={busy || qrUploading}>
                    Save settings
                  </button>
                  <p className="muted small">
                    Currency: MYR · Time zone: Kuala Lumpur (UTC+8)
                  </p>
                </form>
              )}
            </div>
          </main>
        </div>
      ) : (
        <>
          <header className="public-header">
            <a className="brand" onClick={() => go("shop")}>
              <span className="brand-icon">
                <ConciergeBell size={22} />
              </span>
              gather<span className="brand-dot">.</span>
            </a>
            <nav>
              <button
                className={view === "shop" ? "active" : ""}
                onClick={() => go("shop")}
              >
                Our menu
              </button>
              <button
                className={view === "events" ? "active" : ""}
                onClick={() => go("events")}
              >
                Catering showcase
              </button>
              <button
                className={view === "track" ? "active" : ""}
                onClick={() => {
                  setResult(null);
                  go("track");
                }}
              >
                Track order
              </button>
              <button onClick={() => go(signed ? "admin" : "login")}>
                Admin workspace <ArrowUpRight size={14} />
              </button>
            </nav>
            <button
              className="cart-button"
              onClick={() => {
                if (!booking.pax)
                  B({
                    ...booking,
                    pax: String(
                      Math.max(state.settings.minPax, ...Object.values(cart)),
                    ),
                  });
                go("checkout");
              }}
              aria-label="Open your order"
            >
              <ShoppingBag size={18} />
              <span>Your order</span>
              <b>{count}</b>
            </button>
          </header>
          <main className="public-main">
            {view === "shop" && (
              <>
                <section className="modern-hero">
                  <div className="modern-hero-copy">
                    <h1>
                      Malaysian flavours.
                      <br />
                      Memorable gatherings.
                    </h1>
                    <p>
                      Thoughtfully prepared catering for weddings, corporate
                      events and celebrations. Pick the dishes and quantities
                      you need, and tell us when and where to deliver your food.
                    </p>
                    <div className="row wrap">
                      <button className="primary" onClick={focusPlan}>
                        Start your order <ArrowRight size={17} />
                      </button>
                      <button
                        className="hero-link"
                        onClick={() => go("events")}
                      >
                        Catering showcase <ArrowUpRight size={16} />
                      </button>
                    </div>
                    <div className="hero-requirements">
                      <CalendarDays size={18} /> Minimum {state.settings.minPax}{" "}
                      guests <span>·</span> {state.settings.leadDays} days'
                      notice
                    </div>
                  </div>
                  <div className="modern-hero-image">
                    <img
                      src="/demo/celebration.webp"
                      alt="Malaysian catering spread with nasi minyak, rendang and kuih"
                      fetchPriority="high"
                    />
                  </div>
                </section>
                <section id="menu" className="menu-section">
                  <form
                    id="service-plan"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!validPlan || checking || blocked) return;
                      if (pendingDish) {
                        addDish(pendingDish);
                        setNotice(
                          pendingDish.name + " added · " + guests + " portions",
                        );
                      }
                      document.getElementById("dish-list")?.focus();
                    }}
                  >
                    <div className="plan-progress" aria-label="Ordering steps">
                      <strong>1 · Booking details</strong>
                      <span>2 · Choose dishes</span>
                      <span>3 · Review order</span>
                    </div>
                    {planner}
                  </form>
                  <div className="section-heading">
                    <h2 id="dish-list" tabIndex={-1}>
                      Choose your menu
                    </h2>
                    <label className="search shop-search">
                      <Search size={18} />
                      <input
                        aria-label="Search menu"
                        placeholder="Search dishes"
                        value={shopQuery}
                        onChange={(e) => setShopQuery(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="tabs">
                    {["All", "Mains", "Desserts", "Drinks"].map((c) => (
                      <button
                        className={category === c ? "selected" : ""}
                        aria-pressed={category === c}
                        key={c}
                        onClick={() => setCategory(c)}
                      >
                        {c === "All" ? "All items" : c}
                      </button>
                    ))}
                  </div>
                  <div className="menu-grid">
                    {shopItems.map((m) => (
                      <article className="food-card" key={m.id}>
                        <div className="food-art">
                          <img
                            src={photoUrl(m)}
                            alt={`${m.name} — serving suggestion`}
                            loading="lazy"
                            decoding="async"
                          />
                          <small>
                            {m.category === "Packages" ? "Mains" : m.category}
                          </small>
                        </div>
                        <div className="food-body">
                          <h3>{m.name}</h3>
                          <p className="description">{m.description}</p>
                          <div className="row between">
                            <div>
                              <b className="price">{money(m.price)}</b>
                              <small className="muted"> / person</small>
                            </div>
                            {cart[m.id] ? (
                              <div className="quantity">
                                <button
                                  aria-label={"Remove " + m.name}
                                  onClick={() => qty(m.id, -1)}
                                >
                                  <Minus size={15} />
                                </button>
                                <input
                                  type="number"
                                  aria-label={"Servings for " + m.name}
                                  min="0"
                                  max="10000"
                                  value={cart[m.id]}
                                  onChange={(e) =>
                                    setCart((c) => ({
                                      ...c,
                                      [m.id]: Math.max(
                                        0,
                                        Math.min(
                                          10000,
                                          Math.floor(Number(e.target.value)),
                                        ),
                                      ),
                                    }))
                                  }
                                />
                                <button
                                  aria-label={"Add " + m.name}
                                  onClick={() => qty(m.id, 1)}
                                >
                                  <Plus size={15} />
                                </button>
                              </div>
                            ) : (
                              <button
                                className="add-button"
                                aria-label={"Add " + m.name}
                                onClick={() => addDish(m)}
                              >
                                <Plus size={17} /> Add
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
                {!shopItems.length && (
                  <Empty
                    title="No matching menu items"
                    text="Try a different category or search term."
                  />
                )}
                <EventShowcase events={state.events} go={go} compact />
              </>
            )}
            {view === "events" && (
              <EventShowcase events={state.events} go={go} />
            )}
            {view === "checkout" && (
              <>
                <div className="page-title">
                  <div>
                    <p className="eyebrow">LET’S MAKE IT A GATHERING</p>
                    <h1>Review your order</h1>
                    <p className="muted">
                      Tell us a little about your event. We’ll review and
                      confirm your request.
                    </p>
                  </div>
                </div>
                {count ? (
                  <div className="checkout-grid">
                    <form
                      className="panel"
                      onSubmit={(e) => {
                        const f = form(e);
                        run(async () => {
                          const data = {
                            ...f,
                            pax: Number(f.pax),
                            items: items
                              .filter((m) => cart[m.id] > 0)
                              .map((m) => ({ id: m.id, qty: cart[m.id] })),
                          };
                          let order: Order;
                          if (connected) {
                            const hash = Array.from(
                              new Uint8Array(
                                await crypto.subtle.digest(
                                  "SHA-256",
                                  new TextEncoder().encode(
                                    JSON.stringify(data),
                                  ),
                                ),
                              ),
                            ).join("-");
                            let prev: { hash: string; key: string } | null =
                              null;
                            try {
                              prev = JSON.parse(
                                localStorage.getItem("gather-retry") || "null",
                              );
                            } catch {}
                            const requestKey =
                              prev?.hash === hash ? prev.key : token();
                            try {
                              localStorage.setItem(
                                "gather-retry",
                                JSON.stringify({ hash, key: requestKey }),
                              );
                            } catch {
                              throw Error(
                                "Allow site storage before submitting to prevent duplicate orders.",
                              );
                            }
                            order = await api("order", { ...data, requestKey });
                            try {
                              localStorage.removeItem("gather-retry");
                            } catch {}
                          } else {
                            const s = structuredClone(state);
                            order = place(s, data, uid(), token());
                            save(s);
                          }
                          setResult({
                            ...order,
                            paid:
                              (order as Order & { paid?: number }).paid ?? 0,
                          });
                          setCart({});
                          B({ date: "", time: "", pax: "" });
                          setView("track");
                          history.replaceState(
                            null,
                            "",
                            "#track=" + order.token,
                          );
                        });
                      }}
                    >
                      <h3>01 · Your details</h3>
                      <div className="two-col">
                        <Field label="Full name" name="name" />
                        <Field label="Phone number" name="phone" type="tel" />
                      </div>
                      <Field label="Delivery address" name="address" />
                      <h3>02 · The gathering</h3>
                      {planner}
                      <label>
                        Dietary requests / delivery notes
                        <textarea
                          name="note"
                          placeholder="Let us know what would make your gathering special."
                          maxLength={1000}
                        />
                      </label>
                      <h3>03 · Payment preference</h3>
                      <div className="payment-options">
                        {[
                          ["transfer", "Bank transfer"],
                          ["qr", "QR payment"],
                          ["cash", "Cash"],
                        ].map(([v, l]) => (
                          <label key={v}>
                            <input
                              type="radio"
                              name="method"
                              value={v}
                              defaultChecked={v === "transfer"}
                            />
                            {l}
                          </label>
                        ))}
                      </div>
                      <p className="small muted">
                        This submits an order request. Your payment is not
                        collected here. You’ll receive payment instructions
                        after submitting.
                      </p>
                      <button className="primary full" disabled={busy}>
                        {busy ? "Submitting…" : "Submit order request"}
                        <ArrowRight size={17} />
                      </button>
                    </form>
                    <div className="panel cart-summary">
                      <h3>Order summary</h3>
                      {items
                        .filter((m) => cart[m.id] > 0)
                        .map((m) => (
                          <div className="cart-line" key={m.id}>
                            <div>
                              <b>{m.name}</b>
                              <small>{money(m.price)} / person</small>
                              <div className="quantity">
                                <button
                                  aria-label={"Remove " + m.name}
                                  onClick={() => qty(m.id, -1)}
                                >
                                  <Minus size={14} />
                                </button>
                                <input
                                  aria-label={"Quantity for " + m.name}
                                  type="number"
                                  min="0"
                                  max="10000"
                                  value={cart[m.id]}
                                  onChange={(e) =>
                                    setCart((c) => ({
                                      ...c,
                                      [m.id]: Math.max(
                                        0,
                                        Math.min(10000, Number(e.target.value)),
                                      ),
                                    }))
                                  }
                                />
                                <button
                                  aria-label={"Add " + m.name}
                                  onClick={() => qty(m.id, 1)}
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                            </div>
                            <b>{money(m.price * cart[m.id])}</b>
                          </div>
                        ))}
                      <div className="row between total">
                        <span>Total</span>
                        <b>{money(total)}</b>
                      </div>
                      <p className="small muted">
                        Food subtotal only. We’ll confirm any delivery charges
                        with you before booking.
                      </p>
                      <button
                        className="text-button"
                        onClick={() => go("shop")}
                      >
                        ← Continue browsing
                      </button>
                    </div>
                  </div>
                ) : (
                  <Empty
                    title="Your table is waiting"
                    text="Choose a few favourites from the menu to start your order."
                    action={() => go("shop")}
                  />
                )}
              </>
            )}
            {view === "track" && (
              <div className="narrow">
                <p className="eyebrow">FROM OUR KITCHEN TO YOUR TABLE</p>
                <h1>Track your order</h1>
                {result ? (
                  orderCard(result)
                ) : (
                  <form
                    className="panel"
                    onSubmit={(e) => {
                      const f = form(e);
                      run(async () => {
                        if (connected)
                          setResult(
                            await api("track", { token: f.token.trim() }),
                          );
                        else {
                          const o = state.orders.find(
                            (o) => o.token === f.token.trim(),
                          );
                          if (!o)
                            throw Error(
                              "Order not found. Use your private tracking code.",
                            );
                          setResult({ ...o, paid: paid(state, o.id) });
                        }
                      });
                    }}
                  >
                    <h3>Track your order</h3>
                    <Field label="Private tracking code" name="token" />
                    <p className="muted small">
                      Use the code you received when placing your order.
                    </p>
                    <button className="primary" disabled={busy}>
                      Find my order <Search size={16} />
                    </button>
                  </form>
                )}
              </div>
            )}
            {view === "login" && (
              <div className="login-grid">
                <div className="login-intro">
                  <ConciergeBell size={45} />
                  <h1>
                    Welcome back
                    <br />
                    to your table.
                  </h1>
                  <p>Less admin. More room for what you love.</p>
                </div>
                <form
                  className="panel"
                  onSubmit={(e) => {
                    const f = form(e);
                    run(async () => {
                      if (connected) {
                        const login = await api("login", f);
                        if (login.schedule) {
                          setSigned(false);
                          S(login.schedule);
                          return;
                        }
                        await refresh(true);
                      } else if (
                        (f.username !== "demo" &&
                          !(presentation && f.username === "admin")) ||
                        f.password !== "123456"
                      )
                        throw Error("Incorrect username or password.");
                      setSigned(true);
                      setView("admin");
                    });
                  }}
                >
                  <p className="eyebrow">THE GATHER WORKSPACE</p>
                  <h2>Sign in</h2>
                  <Field
                    label="Username"
                    name="username"
                    value={presentation ? "admin" : ""}
                  />
                  <Field label="Password" name="password" type="password" />
                  <button className="primary full" disabled={busy}>
                    Open workspace <ArrowRight size={17} />
                  </button>
                </form>
              </div>
            )}
          </main>
          <footer>
            <a className="brand" onClick={() => go("shop")}>
              <ConciergeBell size={22} /> gather.
            </a>
            <span>{state.settings.company} · Malaysian catering</span>
            <span>
              © {today().slice(0, 4)} {state.settings.company}
            </span>
          </footer>
          {count > 0 && view === "shop" && (
            <div className="sticky-cart" aria-live="polite">
              <span>
                <b>{items.filter((m) => cart[m.id] > 0).length} dishes</b> ·{" "}
                {money(total)}
              </span>
              <button
                onClick={() => {
                  if (!booking.pax)
                    B({
                      ...booking,
                      pax: String(
                        Math.max(state.settings.minPax, ...Object.values(cart)),
                      ),
                    });
                  go("checkout");
                }}
              >
                Review your order <ArrowRight size={17} />
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
function Field({
  label,
  name,
  value,
  type = "text",
  required = true,
  ...rest
}: {
  label: string;
  name: string;
  value?: string | number;
  type?: string;
  required?: boolean;
  min?: string;
  max?: string;
  step?: string;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        {...rest}
      />
    </label>
  );
}
function Stat({
  color,
  title,
  value,
  hint,
}: {
  title: string;
  value: string;
  color?: string;
  hint: string;
}) {
  return (
    <div className="stat">
      <span>{title}</span>
      <strong data-tone={color}>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}
function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: () => void;
}) {
  return (
    <div className="empty">
      <ShoppingBag size={28} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="primary" onClick={action}>
          Explore the menu <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
