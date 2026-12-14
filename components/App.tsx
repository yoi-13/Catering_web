"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  ConfirmPayment,
  Upload,
  ReceiptLink,
  SupplierWorkspace,
  PayrollWorkspace,
} from "./Accounting";
import { Reports } from "./Reports";
import Operations from "./Operations";
import { EventShowcase, ShowcaseManager, PhotoPicker } from "./Showcase";
import type { Attachment } from "@/lib/domain";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Plus,
  Minus,
  ShoppingBag,
  Leaf,
  LayoutDashboard,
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
  type Menu,
} from "@/lib/domain";
const KEY = "gather-v1-demo";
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
  ["Suppliers", Users],
  ["Payroll", Users],
  ["Reports", Download],
  ["Settings", Settings],
  ["Catering showcase", CalendarDays],
  ["Catering operations", CalendarDays],
] as const;
export default function App({ connected }: { connected: boolean }) {
  const [confirmOrder, setConfirmOrder] = useState<Order | null>(null);
  const [qrDraft, setQrDraft] = useState<Attachment | null | undefined>();
  const [qrUploading, setQrUploading] = useState(false);
  const [state, setState] = useState<State>(structuredClone(initial));
  const [ready, setReady] = useState(false);
  const [view, setView] = useState("shop");
  const [section, setSection] = useState("Overview");
  const [jobOrder, setJobOrder] = useState("");
  const [signed, setSigned] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<(Order & { paid?: number }) | null>(
    null,
  );
  const [edit, setEdit] = useState<Menu | null>(null);
  const [menuUploading, setMenuUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryKind, setEntryKind] = useState("payment");
  const [entryOrder, setEntryOrder] = useState("");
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
  }
  useEffect(() => {
    (async () => {
      try {
        if (connected) await refresh();
        else {
          const raw = localStorage.getItem(KEY);
          if (raw) setState(normalizeState(JSON.parse(raw)));
        }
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
  }, [connected]);
  function save(s: State) {
    localStorage.setItem(KEY, JSON.stringify(s));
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
      mutate(s, action, data);
      save(s);
    }
    setNotice("Saved successfully.");
  }
  const items = state.menus.filter((m) => m.active);
  const count = items.reduce((a, m) => a + (cart[m.id] || 0), 0);
  const total = items.reduce((a, m) => a + m.price * (cart[m.id] || 0), 0);
  const qty = (id: string, n: number) =>
    setCart((c) => ({
      ...c,
      [id]: Math.max(0, Math.min(10000, (c[id] || 0) + n)),
    }));
  const go = (v: string) => {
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
    setSection(name);
    setEdit(null);
    setMobileNav(false);
    setNotice("");
    if (name === "Orders") {
      setFilter("All");
      setQuery("");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const pendingOrders = state.orders.filter((o) => o.status === "Pending");
  const upcomingOrders = state.orders.filter(
    (o) => o.date >= today() && !["Cancelled", "Completed"].includes(o.status),
  );
  const filteredOrders = state.orders
    .filter(
      (o) =>
        (filter === "All" || o.status === filter) &&
        (o.name + " " + o.id)
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.status === "Pending") - Number(a.status === "Pending") ||
        a.date.localeCompare(b.date),
    );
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
                  : "Payment details have not been configured. Please wait for the administrator to confirm your order and provide instructions."}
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
                  location.origin + "/#track=" + o.token,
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
  if (!ready)
    return (
      <main className="loading">
        <Leaf />
        <h2>Setting the table…</h2>
      </main>
    );
  return (
    <>
      {(view === "admin" || view === "login") && (
        <div className="demo-strip">
          {connected
            ? "CONNECTED WORKSPACE · Supabase storage"
            : "EXPERIMENTAL DEMO · Data stays in this browser · No real payments are processed"}
        </div>
      )}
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
        <div className="admin-shell">
          <aside>
            <a className="brand" onClick={() => go("shop")}>
              <span className="brand-icon">
                <Leaf size={22} />
              </span>
              gather<span className="brand-dot">.</span>
            </a>
            <button
              className="mobile-nav-toggle secondary"
              aria-expanded={mobileNav}
              onClick={() => setMobileNav(!mobileNav)}
            >
              <MenuIcon size={18} /> {section}
            </button>
            <nav
              aria-label="Workspace navigation"
              className={mobileNav ? "workspace-nav is-open" : "workspace-nav"}
            >
              {[
                {
                  label: "Workspace",
                  links: [nav[0], nav[1], nav[9], nav[2], nav[8]],
                },
                { label: "Business", links: nav.slice(3, 7) },
                { label: "Preferences", links: nav.slice(7, 8) },
              ].map(({ label, links }) => (
                <div className="nav-group" key={label}>
                  <p className="sidebar-label">{label}</p>
                  {links.map(([name, Icon]) => (
                    <button
                      key={name}
                      aria-current={section === name ? "page" : undefined}
                      className={section === name ? "selected" : ""}
                      onClick={() => navigate(name)}
                    >
                      <Icon size={19} />
                      <span>{name}</span>
                      {name === "Orders" && pendingOrders.length > 0 && (
                        <span className="nav-count">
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
                <span className="online-dot" />{" "}
                {connected ? "Shared workspace" : "Demo workspace"}
              </p>
              <button onClick={() => go("shop")}>
                <ArrowUpRight size={18} /> Open storefront
              </button>
              <button
                onClick={() =>
                  run(async () => {
                    if (connected) await api("logout", {});
                    setSigned(false);
                    go("shop");
                  })
                }
              >
                <LogOut size={18} /> Sign out
              </button>
            </div>
          </aside>
          <main className="admin-main">
            <header className="admin-top">
              <span>
                Catering workspace <span className="muted">/ {section}</span>
              </span>
              <span className="avatar">D</span>
            </header>
            <div className="admin-content">
              <div className="page-title">
                <div>
                  <h1>
                    {section === "Overview"
                      ? "Dashboard"
                      : section === "Reports"
                        ? "Monthly reports"
                        : section}
                  </h1>
                  <p className="muted">
                    {
                      (
                        {
                          Overview:
                            "See what needs attention and jump straight into your daily tasks.",
                          Orders:
                            "Review requests, confirm payments and track preparation.",
                          Menus:
                            "Manage dishes customers can order individually.",
                          Finances:
                            "Track money received, refunds and business expenses.",
                          "Catering showcase":
                            "Publish examples of food service at different occasions.",
                          "Catering operations":
                            "Plan kitchen preparation, purchasing, staff and direct job costs.",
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
                {section === "Menus" && (
                  <button
                    className="primary"
                    disabled={menuUploading}
                    onClick={() =>
                      setEdit({
                        id: uid(),
                        name: "",
                        description: "",
                        category: "Mains",
                        price: 1000,
                        active: true,
                        emoji: "",
                        photo: "celebration",
                      })
                    }
                  >
                    <Plus size={17} /> Add menu
                  </button>
                )}
              </div>
              {section === "Overview" && (
                <>
                  <div className="stats">
                    <Stat
                      title="Order value"
                      value={money(
                        state.orders
                          .filter((o) => o.status !== "Cancelled")
                          .reduce((a, o) => a + o.total, 0),
                      )}
                      hint="All non-cancelled orders"
                    />
                    <Stat
                      title="Money received"
                      value={money(
                        state.entries.reduce(
                          (a, e) =>
                            a +
                            (e.kind === "payment"
                              ? e.amount
                              : e.kind === "refund"
                                ? -e.amount
                                : 0),
                          0,
                        ),
                      )}
                      hint="Verified payments less refunds"
                    />
                    <Stat
                      title="Customer balances"
                      value={money(outstanding)}
                      hint="Still to be collected"
                    />
                    <Stat
                      title="Upcoming gatherings"
                      value={String(
                        state.orders.filter(
                          (o) =>
                            o.date >= today() &&
                            !["Cancelled", "Completed"].includes(o.status),
                        ).length,
                      )}
                      hint="Pending and active bookings"
                    />
                  </div>
                  <div className="overview-grid">
                    <div className="panel action-panel">
                      <h3>Needs attention</h3>
                      <button
                        className="task-row"
                        onClick={() => {
                          navigate("Orders");
                          setFilter("Pending");
                        }}
                      >
                        <span className="task-icon">
                          <ClipboardList size={20} />
                        </span>
                        <span>
                          <b>{pendingOrders.length} pending orders</b>
                          <small>Review requests and confirm payment</small>
                        </span>
                        <ArrowRight size={18} />
                      </button>
                      <button
                        className="task-row"
                        onClick={() => {
                          setJobOrder("");
                          navigate("Catering operations");
                        }}
                      >
                        <span className="task-icon">
                          <CalendarDays size={20} />
                        </span>
                        <span>
                          <b>{upcomingOrders.length} upcoming catering jobs</b>
                          <small>
                            View calendar, preparation and purchasing
                          </small>
                        </span>
                        <ArrowRight size={18} />
                      </button>
                      <button
                        className="task-row"
                        onClick={() => navigate("Finances")}
                      >
                        <span className="task-icon">
                          <Wallet size={20} />
                        </span>
                        <span>
                          <b>{money(outstanding)} outstanding</b>
                          <small>Review customer balances and payments</small>
                        </span>
                        <ArrowRight size={18} />
                      </button>
                      <button
                        className="task-row"
                        onClick={() => navigate("Suppliers")}
                      >
                        <span className="task-icon">
                          <Users size={20} />
                        </span>
                        <span>
                          <b>Supplier invoices</b>
                          <small>Check purchases and amounts due</small>
                        </span>
                        <ArrowRight size={18} />
                      </button>
                    </div>
                    <div className="panel">
                      <div className="panel-heading">
                        <h3>Upcoming gatherings</h3>
                        <button
                          className="text-button"
                          onClick={() => navigate("Orders")}
                        >
                          View orders <ArrowRight size={15} />
                        </button>
                      </div>
                      {state.orders
                        .filter(
                          (o) =>
                            o.date >= today() &&
                            !["Cancelled", "Completed"].includes(o.status),
                        )
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .slice(0, 5)
                        .map((o) => (
                          <div className="event-row" key={o.id}>
                            <span className="date-tile">
                              {o.date.slice(8)}
                              <small>
                                {new Date(o.date + "T12:00:00").toLocaleString(
                                  "en",
                                  { month: "short" },
                                )}
                              </small>
                            </span>
                            <div>
                              <b>{o.name}</b>
                              <p>
                                {o.pax} guests · {o.time}
                              </p>
                            </div>
                            {badge(o.status)}
                          </div>
                        ))}
                      {!upcomingOrders.length && (
                        <Empty
                          title="No upcoming catering jobs"
                          text="New bookings will appear here."
                        />
                      )}
                    </div>
                  </div>
                  <div className="panel quick-actions">
                    <h3>Quick actions</h3>
                    <div className="three-col">
                      <button
                        className="secondary"
                        onClick={() => navigate("Menus")}
                      >
                        <UtensilsCrossed size={19} /> Manage menu
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          navigate("Finances");
                          setEntryKind("expense");
                          setEntryOrder("");
                          setEntryOpen(true);
                        }}
                      >
                        <Plus size={19} /> Record expense
                      </button>
                      <button
                        className="secondary"
                        onClick={() => navigate("Reports")}
                      >
                        <Download size={19} /> Monthly report
                      </button>
                    </div>
                  </div>
                </>
              )}
              {section === "Catering operations" && (
                <Operations
                  key={jobOrder}
                  state={state}
                  busy={busy}
                  change={change}
                  run={run}
                  initialOrder={jobOrder}
                  openOrders={() => navigate("Orders")}
                />
              )}
              {section === "Orders" && (
                <>
                  <div className="toolbar">
                    <label className="search">
                      <Search size={17} />
                      <input
                        aria-label="Search orders"
                        placeholder="Search customer or reference"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="status-filters" aria-label="Filter orders">
                    {[
                      "All",
                      "Pending",
                      "Confirmed",
                      "Preparing",
                      "Completed",
                      "Cancelled",
                    ].map((status) => (
                      <button
                        key={status}
                        aria-pressed={filter === status}
                        className={filter === status ? "selected" : ""}
                        onClick={() => setFilter(status)}
                      >
                        {status}{" "}
                        <span>
                          {status === "All"
                            ? state.orders.length
                            : state.orders.filter((o) => o.status === status)
                                .length}
                        </span>
                      </button>
                    ))}
                  </div>
                  {filteredOrders.length > 0 && (
                    <div className="profile-list order-list">
                      <div
                        className="profile-list-header profile-row-layout order-row-layout"
                        aria-hidden="true"
                      >
                        <span>Customer / Reference</span>
                        <span>Service date</span>
                        <span>Status</span>
                        <span>Order value</span>
                        <span>Actions</span>
                      </div>
                      <div role="list" aria-label="Customer orders">
                        {filteredOrders.map((o) => {
                          const expanded = expandedOrder === o.id;
                          const balance = o.total - paid(state, o.id);
                          const next = (
                            {
                              Pending: "Confirmed",
                              Confirmed: "Preparing",
                              Preparing: "Completed",
                            } as Record<string, string>
                          )[o.status];
                          const method =
                            (
                              {
                                transfer: "Bank transfer",
                                qr: "QR payment",
                                cash: "Cash",
                              } as Record<string, string>
                            )[o.method] || o.method;
                          return (
                            <article
                              className={`profile-list-item${expanded ? " expanded" : ""}`}
                              role="listitem"
                              key={o.id}
                            >
                              <div className="profile-row-layout profile-list-row order-row-layout">
                                <div className="profile-identity order-identity">
                                  <h3>{o.name}</h3>
                                  <p className="muted">
                                    #{o.id.slice(0, 8).toUpperCase()}
                                  </p>
                                </div>
                                <div className="profile-list-value order-service">
                                  <small className="profile-mobile-label">
                                    Service date
                                  </small>
                                  <strong>{o.date}</strong>
                                  <small>
                                    {o.time} · {o.pax} guests
                                  </small>
                                </div>
                                <div className="order-row-status">
                                  {badge(o.status)}
                                </div>
                                <div className="profile-list-value order-row-payment">
                                  <small className="profile-mobile-label">
                                    Order value
                                  </small>
                                  <strong>{money(o.total)}</strong>
                                  <small
                                    className={
                                      balance > 0 && o.status !== "Cancelled"
                                        ? "order-balance-due"
                                        : ""
                                    }
                                  >
                                    Balance {money(balance)}
                                  </small>
                                </div>
                                <div className="profile-list-actions order-row-actions">
                                  {next && (
                                    <button
                                      className="primary"
                                      disabled={busy}
                                      onClick={() =>
                                        run(() =>
                                          next === "Confirmed"
                                            ? Promise.resolve(
                                                setConfirmOrder(o),
                                              )
                                            : change("status", {
                                                id: o.id,
                                                status: next,
                                              }),
                                        )
                                      }
                                    >
                                      {next === "Confirmed"
                                        ? "Confirm order"
                                        : next === "Preparing"
                                          ? "Start prep"
                                          : "Complete"}
                                    </button>
                                  )}
                                  <button
                                    className="secondary"
                                    aria-expanded={expanded}
                                    aria-controls={`order-details-${o.id}`}
                                    onClick={() =>
                                      setExpandedOrder(expanded ? null : o.id)
                                    }
                                  >
                                    {expanded ? "Hide details" : "View details"}
                                    {expanded ? (
                                      <ChevronUp size={16} />
                                    ) : (
                                      <ChevronDown size={16} />
                                    )}
                                  </button>
                                </div>
                              </div>
                              {expanded && (
                                <div
                                  className="profile-detail order-list-detail"
                                  id={`order-details-${o.id}`}
                                >
                                  <div className="order-detail-columns">
                                    <section>
                                      <h4>Customer & delivery</h4>
                                      <dl className="order-detail-info">
                                        <div>
                                          <dt>Phone</dt>
                                          <dd>{o.phone}</dd>
                                        </div>
                                        <div>
                                          <dt>Delivery address</dt>
                                          <dd>{o.address}</dd>
                                        </div>
                                        <div>
                                          <dt>Payment method</dt>
                                          <dd>{method}</dd>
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
                                      <h4>Ordered dishes</h4>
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
                                          <span>Order total</span>
                                          <b>{money(o.total)}</b>
                                        </div>
                                        <div>
                                          <span>Received less refunds</span>
                                          <b>{money(paid(state, o.id))}</b>
                                        </div>
                                        <div>
                                          <span>Balance</span>
                                          <b>{money(balance)}</b>
                                        </div>
                                      </div>
                                    </section>
                                  </div>
                                  <div className="order-detail-actions">
                                    {o.status !== "Cancelled" && (
                                      <button
                                        className="secondary"
                                        onClick={() => {
                                          setJobOrder(o.id);
                                          navigate("Catering operations");
                                        }}
                                      >
                                        Open catering job{" "}
                                        <ArrowRight size={15} />
                                      </button>
                                    )}
                                    {o.status !== "Cancelled" &&
                                      o.status !== "Pending" &&
                                      balance > 0 && (
                                        <button
                                          className="primary"
                                          onClick={() => {
                                            navigate("Finances");
                                            setEntryKind("payment");
                                            setEntryOrder(o.id);
                                            setEntryOpen(true);
                                          }}
                                        >
                                          Record payment{" "}
                                          <ArrowRight size={15} />
                                        </button>
                                      )}
                                    {next && (
                                      <button
                                        className="danger-button order-cancel"
                                        disabled={busy}
                                        onClick={() => {
                                          if (
                                            window.confirm(
                                              `Cancel order #${o.id.slice(0, 8).toUpperCase()} for ${o.name}?`,
                                            )
                                          )
                                            run(() =>
                                              change("status", {
                                                id: o.id,
                                                status: "Cancelled",
                                              }),
                                            );
                                        }}
                                      >
                                        Cancel order
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {!filteredOrders.length && (
                    <Empty
                      title={
                        state.orders.length
                          ? "No matching orders"
                          : "No orders yet"
                      }
                      text={
                        state.orders.length
                          ? "Try another status or search term."
                          : "Your customer orders will appear here."
                      }
                    />
                  )}
                </>
              )}
              {section === "Menus" && (
                <>
                  {edit && (
                    <form
                      key={edit.id}
                      className="panel editor"
                      onSubmit={(e) => {
                        const f = form(e);
                        if (menuUploading) return;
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
                        <h3>Edit menu</h3>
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
                        onChange={(p) =>
                          setEdit((old) => (old ? { ...old, ...p } : old))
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
                          disabled={busy || menuUploading}
                        >
                          Save menu
                        </button>
                      </div>
                    </form>
                  )}
                  <div className="menu-grid">
                    {state.menus.map((m) => (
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
                        <button
                          className="secondary"
                          onClick={() => setEdit(m)}
                        >
                          Edit menu
                        </button>
                      </div>
                    ))}
                  </div>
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
                      hint="Payments minus refunds, selected dates"
                    />
                    <Stat
                      title="Expenses paid"
                      value={money(expenses)}
                      hint="Includes supplier and payroll payments"
                    />
                    <Stat
                      title="Net cash movement"
                      value={money(received - expenses)}
                      hint="Cash movement, not accounting profit"
                    />
                    <Stat
                      title="Customer balances"
                      value={money(outstanding)}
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
                    <form
                      className="panel transaction-form"
                      onSubmit={(e) => {
                        const f = form(e);
                        const el = e.currentTarget;
                        run(async () => {
                          await change("entry", {
                            ...f,
                            orderId: entryKind === "expense" ? "" : entryOrder,
                            id: uid(),
                            amount: Math.round(Number(f.amount) * 100),
                          });
                          el.reset();
                          setEntryOpen(false);
                          setEntryOrder("");
                        });
                      }}
                    >
                      <h3>Record a transaction</h3>
                      <p className="muted small">
                        Record payments only after checking your bank or
                        collecting cash. Records are retained; use refunds to
                        reverse customer payments.
                      </p>
                      <div className="three-col">
                        <label>
                          Type
                          <select
                            name="kind"
                            value={entryKind}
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
                              required
                              value={entryOrder}
                              onChange={(e) => setEntryOrder(e.target.value)}
                            >
                              <option value="">Choose order</option>
                              {state.orders.map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.id.slice(0, 8)} · {o.name} ·{" "}
                                  {money(o.total - paid(state, o.id))} due
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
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
                          {entryKind === "expense"
                            ? "Expense category"
                            : "Payment method"}
                          <select name="category" key={entryKind}>
                            {(entryKind === "expense"
                              ? [
                                  "Ingredients",
                                  "Transport",
                                  "Utilities",
                                  "Other",
                                ]
                              : ["Bank transfer", "QR payment", "Cash", "Other"]
                            ).map((x) => (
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
                        <Plus size={17} /> Save transaction
                      </button>
                    </form>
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
                            <td className="number">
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
                    Use test details while experimenting. QR payments are
                    verified manually in V1.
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
                    V1 uses MYR and UTC dates for booking and report cutoffs.
                    Connected administrator credentials are configured on the
                    server.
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
                <Leaf size={22} />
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
              onClick={() => go("checkout")}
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
                      <button
                        className="primary"
                        onClick={() =>
                          document
                            .getElementById("menu")
                            ?.scrollIntoView({ behavior: "smooth" })
                        }
                      >
                        Explore menu <ArrowRight size={17} />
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
                  <div className="section-heading">
                    <h2>Choose your menu</h2>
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
                            alt={`${m.name} — illustrative serving suggestion`}
                            loading="lazy"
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
                                onClick={() => qty(m.id, state.settings.minPax)}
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
                          if (connected) order = await api("order", data);
                          else {
                            const s = structuredClone(state);
                            order = place(s, data, uid(), token());
                            save(s);
                          }
                          setResult({ ...order, paid: 0 });
                          setCart({});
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
                      <div className="three-col">
                        <Field
                          label="Catering date"
                          name="date"
                          type="date"
                          min={new Date(
                            Date.now() + state.settings.leadDays * 86400000,
                          )
                            .toISOString()
                            .slice(0, 10)}
                        />
                        <Field label="Serving time" name="time" type="time" />
                        <Field
                          label="Number of guests"
                          name="pax"
                          type="number"
                          min={String(state.settings.minPax)}
                          value={Math.max(
                            state.settings.minPax,
                            ...Object.values(cart),
                          )}
                        />
                      </div>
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
                        Listed menu prices only. V1 does not calculate delivery
                        fees or tax. Quantities are per item, separate from
                        guest count.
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
                  <Leaf size={45} />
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
                        await api("login", f);
                        await refresh(true);
                      } else if (
                        f.username !== "demo" ||
                        f.password !== "123456"
                      )
                        throw Error("Use demo / 123456 to enter the demo.");
                      setSigned(true);
                      setView("admin");
                    });
                  }}
                >
                  <p className="eyebrow">THE GATHER WORKSPACE</p>
                  <h2>Sign in</h2>
                  <Field label="Username" name="username" value="demo" />
                  <Field label="Password" name="password" type="password" />
                  <button className="primary full" disabled={busy}>
                    Open workspace <ArrowRight size={17} />
                  </button>
                  {!connected && (
                    <p className="demo-credentials">
                      Try it out: <b>demo</b> / <b>123456</b>
                      <br />
                      <small>This demo is isolated to your browser.</small>
                    </p>
                  )}
                </form>
              </div>
            )}
          </main>
          <footer>
            <a className="brand" onClick={() => go("shop")}>
              <Leaf size={22} /> gather.
            </a>
            <span>{state.settings.company} · Malaysian catering</span>
            <span>Demo website · illustrative imagery</span>
          </footer>
          {count > 0 && view === "shop" && (
            <div className="sticky-cart">
              <span>
                <b>{count} portions</b> · {money(total)}
              </span>
              <button onClick={() => go("checkout")}>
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
  title,
  value,
  hint,
}: {
  title: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="stat">
      <span>{title}</span>
      <strong>{value}</strong>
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
