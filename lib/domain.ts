import { malaysiaDay } from "./order-workspace";
import { z } from "zod";
export type Menu = {
  deletedAt?: string;
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  active: boolean;
  emoji: string;
  photo?: string;
  image?: Attachment;
};
export type ShowcaseEvent = {
  id: string;
  title: string;
  category: string;
  location: string;
  guests: number;
  description: string;
  photo: string;
  image?: Attachment;
  active: boolean;
  illustrative: boolean;
};
export const demoPhotos = [
  "kampung-feast",
  "ayam-percik",
  "sayur-lodeh",
  "kuih",
  "limau",
  "celebration",
  "wedding",
  "corporate",
  "raya",
] as const;
const menuPhotos: Record<string, string> = {
  m1: "kampung-feast",
  m2: "ayam-percik",
  m3: "sayur-lodeh",
  m4: "kuih",
  m5: "limau",
  m6: "celebration",
};
const legacyShowcaseDescriptions: Record<string, string> = {
  "event-wedding":
    "A full-service banquet concept with a Malaysian buffet, coordinated serving stations and a thoughtfully arranged dining experience.",
  "event-corporate":
    "A seamless lunch service concept for a busy conference, with efficient buffet stations, freshly prepared mains and refreshments.",
  "event-raya":
    "An outdoor festive gathering concept with traditional Malaysian dishes, multiple serving stations and a comfortable covered dining area.",
};
export const demoEvents: ShowcaseEvent[] = [
  {
    id: "event-wedding",
    title: "An elegant wedding reception",
    category: "Wedding",
    location: "Kuala Lumpur",
    guests: 350,
    description:
      "Nasi minyak, ayam masak merah and acar jelatah, served buffet-style for a wedding lunch.",
    photo: "wedding",
    active: true,
    illustrative: true,
  },
  {
    id: "event-corporate",
    title: "Corporate conference luncheon",
    category: "Corporate",
    location: "Petaling Jaya",
    guests: 220,
    description:
      "Individual rice bowls, seasonal vegetables and chilled lime drinks for a working lunch.",
    photo: "corporate",
    active: true,
    illustrative: true,
  },
  {
    id: "event-raya",
    title: "Hari Raya community open house",
    category: "Open house",
    location: "Shah Alam",
    guests: 500,
    description:
      "A festive spread of rendang, sayur lodeh and assorted kuih for guests arriving throughout the day.",
    photo: "raya",
    active: true,
    illustrative: true,
  },
];
export function photoUrl(
  item: { photo?: string; image?: Attachment; id?: string },
  admin = false,
) {
  if (item.image?.path.startsWith("data:image/webp;base64,"))
    return item.image.path;
  if (item.image)
    return `/api/files?${admin ? "path" : "gallery"}=${encodeURIComponent(item.image.path)}`;
  const key = item.photo || (item.id && menuPhotos[item.id]);
  return key && (demoPhotos as readonly string[]).includes(key)
    ? `/demo/${key}.webp`
    : "/demo/celebration.webp";
}

export type Order = {
  delivery?: number;
  discount?: number;
  version?: number;
  id: string;
  token: string;
  created: string;
  name: string;
  phone: string;
  address: string;
  date: string;
  time: string;
  pax: number;
  method: string;
  note: string;
  status: string;
  items: { name: string; qty: number; price: number; menuId?: string }[];
  total: number;
};
export type Entry = {
  id: string;
  date: string;
  kind: "payment" | "refund" | "expense";
  amount: number;
  orderId: string;
  category: string;
  note: string;
  reference: string;
  billId?: string;
  supplierId?: string;
  supplierTransactionId?: string;
  workerId?: string;
  workerPaymentId?: string;
  receipt?: Attachment;
};
export type Attachment = { path: string; name: string };
export type BillLine = { description: string; quantity: number; rate: number };
export type Payroll = {
  workerType: "permanent" | "part-time";
  basis: "monthly" | "hourly" | "daily" | "event";
  rate: number;
  units: number;
  periodStart: string;
  periodEnd: string;
  overtimeHours: number;
  overtimeRate: number;
  allowance: number;
  deduction: number;
};
export type Bill = {
  id: string;
  party: string;
  kind: "supplier" | "payroll";
  period: string;
  amount: number;
  paid: number;
  invoiceDate?: string;
  dueDate?: string;
  contact?: string;
  notes?: string;
  receipt?: Attachment;
  lines?: BillLine[];
  tax?: number;
  discount?: number;
  payroll?: Payroll;
};
export type SupplierTransaction = {
  id: string;
  reference: string;
  invoiceDate: string;
  dueDate?: string;
  amount: number;
  paid: number;
  notes: string;
  receipt?: Attachment;
  lines: BillLine[];
  tax: number;
  discount: number;
};
export type Supplier = {
  id: string;
  name: string;
  contact: string;
  notes: string;
  transactions: SupplierTransaction[];
};
export type WorkerPayment = {
  id: string;
  period: string;
  periodStart: string;
  periodEnd: string;
  baseRate: number;
  units: number;
  overtimeHours: number;
  overtimeRate: number;
  bonus: number;
  allowance: number;
  advance: number;
  deduction: number;
  amount: number;
  date: string;
  method: "Bank transfer" | "QR payment" | "Cash";
  reference: string;
  notes: string;
  receipt?: Attachment;
};
export type Worker = {
  id: string;
  name: string;
  contact: string;
  workerType: "permanent" | "part-time";
  basis: "monthly" | "hourly" | "daily" | "event";
  defaultRate: number;
  notes: string;
  payments: WorkerPayment[];
};
export type Settings = {
  company: string;
  bank: string;
  account: string;
  holder: string;
  qr: string;
  qrFile?: Attachment;
  leadDays: number;
  minPax: number;
  capacity: number;
};
export const jobSteps = [
  "Ingredients ready",
  "Food prepared",
  "Packed for delivery",
  "Catering handed over",
] as const;
export const costKinds = [
  "Ingredients",
  "Labour",
  "Transport",
  "Packaging",
  "Other",
] as const;
export type CateringJob = {
  orderId: string;
  deadline: string;
  notes: string;
  workerIds: string[];
  checklist: string[];
  costs: {
    kind: (typeof costKinds)[number];
    estimate: number;
    actual: number | null;
  }[];
  purchases: { id: string; item: string; quantity: string; done: boolean }[];
};
export type Recipe = {
  menuId: string;
  ingredients: { name: string; unit: string; quantity: number }[];
};
export function emptyJob(orderId: string): CateringJob {
  return {
    orderId,
    deadline: "",
    notes: "",
    workerIds: [],
    checklist: [],
    costs: costKinds.map((kind) => ({ kind, estimate: 0, actual: null })),
    purchases: [],
  };
}
export function ingredientRequirements(state: State, order: Order) {
  const totals = new Map<
    string,
    { name: string; unit: string; quantity: number }
  >();
  const missing: string[] = [];
  for (const item of order.items) {
    const matching = state.menus.filter((m) => m.name === item.name);
    const menuId =
      item.menuId ?? (matching.length === 1 ? matching[0].id : undefined);
    const recipe = state.recipes.find((r) => r.menuId === menuId);
    if (!recipe?.ingredients.length) {
      missing.push(item.name);
      continue;
    }
    for (const ing of recipe.ingredients) {
      const key = `${ing.name.trim().toLowerCase()}|${ing.unit.toLowerCase()}`;
      const existing = totals.get(key);
      if (existing) existing.quantity += ing.quantity * item.qty;
      else totals.set(key, { ...ing, quantity: ing.quantity * item.qty });
    }
  }
  return { ingredients: [...totals.values()], missing };
}
export type State = {
  menus: Menu[];
  events: ShowcaseEvent[];
  orders: Order[];
  jobs: CateringJob[];
  recipes: Recipe[];
  entries: Entry[];
  bills: Bill[];
  suppliers: Supplier[];
  workers: Worker[];
  settings: Settings;
  quotes?: Order[];
  archive?: {
    at: string;
    action: string;
    record: unknown;
    parent?: string;
    entries: Entry[];
  }[];
  audit: {
    at: string;
    action: string;
    actor?: string;
    target?: string;
    changes?: string[];
    transaction?: {
      kind: "payment" | "refund";
      amount: number;
      method: string;
      reference: string;
    };
  }[];
};
export const initial: State = {
  menus: [
    {
      id: "m1",
      photo: "kampung-feast",
      name: "Kampung feast",
      description:
        "Fragrant rice, ayam masak merah, seasonal vegetables and sambal. A generous crowd favourite.",
      category: "Packages",
      price: 2200,
      active: true,
      emoji: "🍛",
    },
    {
      id: "m2",
      photo: "ayam-percik",
      name: "Grilled chicken bowl",
      description: "Smoky chicken, herbed rice and a crisp garden salad.",
      category: "Mains",
      price: 1800,
      active: true,
      emoji: "🥗",
    },
    {
      id: "m3",
      photo: "sayur-lodeh",
      name: "Garden table",
      description:
        "Colourful vegetables, aromatic rice and a rich coconut curry. Vegetarian.",
      category: "Packages",
      price: 2000,
      active: true,
      emoji: "🥬",
    },
    {
      id: "m4",
      photo: "kuih",
      name: "Kuih selection",
      description:
        "A little sweetness for the table. Three assorted pieces per person.",
      category: "Desserts",
      price: 600,
      active: true,
      emoji: "🍰",
    },
    {
      id: "m5",
      photo: "limau",
      name: "Fresh lime cooler",
      description:
        "Fresh lime, a touch of sweetness and plenty of refreshment.",
      category: "Drinks",
      price: 400,
      active: true,
      emoji: "🍋",
    },
    {
      id: "m6",
      photo: "celebration",
      name: "Celebration spread",
      description:
        "Rice, two mains, vegetables, dessert and a refreshing drink.",
      category: "Packages",
      price: 3500,
      active: true,
      emoji: "🍱",
    },
  ],
  events: structuredClone(demoEvents),
  orders: [],
  jobs: [],
  recipes: [],
  entries: [],
  bills: [],
  suppliers: [],
  workers: [],
  settings: {
    company: "Gather Catering",
    bank: "",
    account: "",
    holder: "",
    qr: "",
    leadDays: 2,
    minPax: 10,
    capacity: 500,
  },
  audit: [],
};
const text = z.string().trim().min(1).max(250),
  amount = z.number().int().positive().max(100000000);
export const attachmentSchema = z.object({
  path: z.string().regex(/^(qr|receipts)\/[a-f0-9-]+\.(png|jpg|webp|pdf)$/),
  name: text,
});
const galleryImageSchema = z.object({
  path: z.string().regex(/^gallery\/[a-f0-9-]+\.(png|jpg|webp)$/),
  name: text,
});
const demoImageSchema = galleryImageSchema.or(
  z.object({
    name: text,
    path: z
      .string()
      .max(550000)
      .regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/),
  }),
);
const photoSchema = z.enum(demoPhotos);
const nonnegative = z.number().int().min(0).max(100000000);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (x) =>
      !Number.isNaN(Date.parse(x)) &&
      new Date(x).toISOString().slice(0, 10) === x,
    "Invalid date",
  );
export const checkout = z.object({
  name: text,
  phone: z.string().trim().min(7).max(30),
  address: text,
  date: day,
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  pax: z.number().int().positive().max(10000),
  method: z.enum(["transfer", "qr", "cash"]),
  note: z.string().max(1000).default(""),
  items: z
    .array(z.object({ id: text, qty: z.number().int().positive().max(10000) }))
    .min(1)
    .max(50),
});
export function today() {
  return malaysiaDay();
}
export function money(cents: number) {
  return new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
  }).format(cents / 100);
}
export function paid(s: State, id: string) {
  return s.entries
    .filter((e) => e.orderId === id)
    .reduce(
      (a, e) =>
        a +
        (e.kind === "payment" ? e.amount : e.kind === "refund" ? -e.amount : 0),
      0,
    );
}
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "record";

export function normalizeState(value: State): State {
  const s = value as State;
  s.bills ??= [];
  s.suppliers ??= [];
  s.workers ??= [];
  s.events ??= structuredClone(demoEvents);
  s.jobs ??= [];
  s.recipes ??= [];
  // Refresh only untouched demo descriptions; never overwrite admin content.
  for (const event of s.events) {
    const prior = legacyShowcaseDescriptions[event.id];
    if (
      event.illustrative &&
      (event.description === prior ||
        /^Example (wedding catering featuring freshly prepared Malaysian dishes served buffet-style for guests|conference lunch catering with freshly prepared mains and refreshments for attendees|open-house catering featuring traditional Malaysian dishes and refreshments for guests)\.$/.test(
          event.description,
        ))
    )
      event.description = demoEvents.find(
        (e) => e.id === event.id,
      )!.description;
  }
  for (const m of s.menus)
    if (!m.photo && menuPhotos[m.id]) m.photo = menuPhotos[m.id];
  s.entries ??= [];
  for (const b of s.bills) {
    if (b.kind === "supplier") {
      let supplier = s.suppliers.find(
        (x) => x.name.toLowerCase() === b.party.toLowerCase(),
      );
      if (!supplier) {
        supplier = {
          id: `supplier-${slug(b.party)}`,
          name: b.party,
          contact: b.contact ?? "",
          notes: "Imported from the earlier bills workspace.",
          transactions: [],
        };
        s.suppliers.push(supplier);
      }
      if (!supplier.transactions.some((x) => x.id === b.id))
        supplier.transactions.push({
          id: b.id,
          reference: b.period,
          invoiceDate: b.invoiceDate ?? today(),
          dueDate: b.dueDate,
          amount: b.amount,
          paid: b.paid,
          notes: b.notes ?? "",
          receipt: b.receipt,
          lines: b.lines ?? [],
          tax: b.tax ?? 0,
          discount: b.discount ?? 0,
        });
      for (const e of s.entries.filter((e) => e.billId === b.id)) {
        e.supplierId = supplier.id;
        e.supplierTransactionId = b.id;
      }
    } else {
      const p = b.payroll;
      let worker = s.workers.find(
        (x) => x.name.toLowerCase() === b.party.toLowerCase(),
      );
      if (!worker) {
        worker = {
          id: `worker-${slug(b.party)}`,
          name: b.party,
          contact: b.contact ?? "",
          workerType: p?.workerType ?? "permanent",
          basis: p?.basis ?? "monthly",
          defaultRate: p?.rate ?? b.amount,
          notes: "Imported from the earlier payroll workspace.",
          payments: [],
        };
        s.workers.push(worker);
      }
      if (!worker.payments.some((x) => x.id === b.id)) {
        const expense = s.entries.find((e) => e.billId === b.id);
        worker.payments.push({
          id: b.id,
          period: b.period,
          periodStart: p?.periodStart ?? b.invoiceDate ?? today(),
          periodEnd: p?.periodEnd ?? b.dueDate ?? b.invoiceDate ?? today(),
          baseRate: p?.rate ?? b.amount,
          units: p?.units ?? 1,
          overtimeHours: p?.overtimeHours ?? 0,
          overtimeRate: p?.overtimeRate ?? 0,
          bonus: 0,
          allowance: p?.allowance ?? 0,
          advance: 0,
          deduction: p?.deduction ?? 0,
          amount: b.amount,
          date: expense?.date ?? b.invoiceDate ?? today(),
          method: "Bank transfer",
          reference: expense?.reference ?? b.id,
          notes: b.notes ?? "",
          receipt: expense?.receipt ?? b.receipt,
        });
        for (const e of s.entries.filter((e) => e.billId === b.id)) {
          e.workerId = worker.id;
          e.workerPaymentId = b.id;
        }
      }
    }
  }
  s.bills = [];
  return s;
}

export function monthlyReport(s: State, month: string, from = "", to = "") {
  const include = (date: string) =>
    from && to ? date >= from && date <= to : date.startsWith(month);
  normalizeState(s);
  const orders = s.orders.filter(
    (o) => include(o.date) && o.status !== "Cancelled",
  );
  const entries = s.entries.filter((e) => include(e.date));
  const supplierTransactions = s.suppliers.flatMap((supplier) =>
    supplier.transactions
      .filter((transaction) => include(transaction.invoiceDate))
      .map((transaction) => ({ supplier, transaction })),
  );
  const payroll = s.workers.flatMap((worker) =>
    worker.payments
      .filter((payment) => include(payment.date))
      .map((payment) => ({ worker, payment })),
  );
  const received = entries.reduce(
    (sum, e) =>
      sum +
      (e.kind === "payment" ? e.amount : e.kind === "refund" ? -e.amount : 0),
    0,
  );
  const supplierPaid = entries
    .filter((e) => e.kind === "expense" && e.category === "Suppliers")
    .reduce((sum, e) => sum + e.amount, 0);
  const payrollPaid = entries
    .filter((e) => e.kind === "expense" && e.category === "Payroll")
    .reduce((sum, e) => sum + e.amount, 0);
  const otherExpenses = entries
    .filter(
      (e) =>
        e.kind === "expense" &&
        e.category !== "Suppliers" &&
        e.category !== "Payroll",
    )
    .reduce((sum, e) => sum + e.amount, 0);
  const orderValue = orders.reduce((sum, o) => sum + o.total, 0);
  return {
    month,
    orders,
    entries,
    supplierTransactions,
    payroll,
    orderValue,
    received,
    supplierPaid,
    payrollPaid,
    otherExpenses,
    expenses: supplierPaid + payrollPaid + otherExpenses,
    netCash: received - supplierPaid - payrollPaid - otherExpenses,
    outstanding: orders.reduce((sum, o) => sum + o.total - paid(s, o.id), 0),
    guests: orders.reduce((sum, o) => sum + o.pax, 0),
  };
}
export function earliestDay(s: State) {
  const d = new Date(today() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + s.settings.leadDays);
  return d.toISOString().slice(0, 10);
}
export function available(s: State, date: string, pax: number) {
  return (
    day.safeParse(date).success &&
    date >= earliestDay(s) &&
    Number.isInteger(pax) &&
    pax >= s.settings.minPax &&
    pax <= 10000 &&
    s.orders.reduce(
      (n, o) => n + (o.status !== "Cancelled" && o.date === date ? o.pax : 0),
      pax,
    ) <= s.settings.capacity
  );
}
export function place(s: State, input: unknown, id: string, token: string) {
  const v = checkout.parse(input);
  const prior = s.orders.find((o) => o.id === id);
  if (prior) {
    if (prior.token === token) return prior;
    throw Error("Order reference already used.");
  }
  const earliest = new Date(today() + "T00:00:00Z");
  earliest.setUTCHours(0, 0, 0, 0);
  earliest.setUTCDate(earliest.getUTCDate() + s.settings.leadDays);
  if (new Date(v.date) < earliest)
    throw Error(`Please book at least ${s.settings.leadDays} days ahead.`);
  if (v.pax < s.settings.minPax)
    throw Error(`Minimum ${s.settings.minPax} guests.`);
  if (
    s.orders
      .filter((o) => o.date === v.date && o.status !== "Cancelled")
      .reduce((a, o) => a + o.pax, 0) +
      v.pax >
    s.settings.capacity
  )
    throw Error("This date has reached capacity. Please choose another date.");
  if (new Set(v.items.map((i) => i.id)).size !== v.items.length)
    throw Error("Duplicate menu items.");
  const items = v.items.map((i) => {
    const m = s.menus.find((m) => m.id === i.id && m.active);
    if (!m) throw Error("A selected menu is unavailable.");
    return { name: m.name, price: m.price, qty: i.qty, menuId: m.id };
  });
  const total = items.reduce((a, i) => a + i.price * i.qty, 0);
  if (!Number.isSafeInteger(total) || total > 100000000)
    throw Error("Order total is too large.");
  const order: Order = {
    ...v,
    id,
    token,
    created: new Date().toISOString(),
    items,
    total,
    status: "Pending",
  };
  s.orders.unshift(order);
  s.audit.unshift({
    at: order.created,
    action: "checkout",
    target: id,
    actor: "Customer",
  });
  return order;
}
export function manualOrder(
  s: State,
  input: unknown,
  id: string,
  token: string,
  actor = "Owner",
) {
  const v = checkout
    .extend({
      delivery: nonnegative,
      discount: nonnegative,
      deposit: nonnegative,
      version: z.number().int().nonnegative(),
      draft: z.boolean(),
      total: nonnegative,
    })
    .parse(input);
  const original = s.orders.find((o) => o.id === id),
    quote = s.quotes?.find((o) => o.id === id),
    old = original ?? quote;
  if (
    (old?.version ?? 0) !== v.version ||
    (original &&
      (v.draft || ["Cancelled", "Completed"].includes(original.status)))
  )
    throw Error("Order changed or closed. Reopen it before editing.");
  if (v.deposit && (original || v.draft))
    throw Error("Record payments on the order, not a draft.");
  const copy = {
    ...s,
    audit: [],
    orders: s.orders.filter((o) => o.id !== id),
    settings: {
      ...s.settings,
      leadDays: 0,
      capacity: v.draft ? Number.MAX_SAFE_INTEGER : s.settings.capacity,
    },
    menus: [...s.menus],
  };
  for (const i of old?.items ?? []) {
    const key = i.menuId ?? s.menus.find((m) => m.name === i.name)?.id;
    if (!key) continue;
    copy.menus = [
      {
        id: key,
        name: i.name,
        price: i.price,
        active: true,
        description: "",
        category: "",
        emoji: "",
      },
      ...copy.menus,
    ];
  }
  const o = place(copy, v, id, old?.token ?? token);
  o.total += v.delivery - v.discount;
  if (o.total !== v.total || o.total <= 0 || o.total < paid(s, id) + v.deposit)
    throw Error(
      "Check prices, discount and payments. Refund any overpayment first.",
    );
  o.created = old?.created ?? o.created;
  o.delivery = v.delivery;
  o.discount = v.discount;
  o.version = v.version + 1;
  o.status = v.draft
    ? "Draft"
    : (original?.status ?? (v.deposit ? "Confirmed" : "Pending"));
  const changes = (
    [
      "name",
      "phone",
      "address",
      "date",
      "time",
      "pax",
      "note",
      "method",
      "items",
      "discount",
      "delivery",
      "total",
      "status",
    ] as const
  )
    .filter((k) => JSON.stringify(old?.[k]) !== JSON.stringify(o[k]))
    .map(
      (k) =>
        k +
        ": " +
        JSON.stringify(old?.[k] ?? "-") +
        " → " +
        JSON.stringify(o[k]),
    );
  if (v.deposit) {
    if (s.entries.some((e) => e.id === "initial-" + id))
      throw Error("Deposit already recorded.");
    s.entries.unshift({
      id: "initial-" + id,
      date: today(),
      kind: "payment",
      orderId: id,
      amount: v.deposit,
      category: { cash: "Cash", transfer: "Bank transfer", qr: "QR payment" }[
        v.method
      ],
      reference: "",
      note: "Opening deposit",
    });
  }
  s.quotes = (s.quotes ?? []).filter((q) => q.id !== id);
  if (v.draft) s.quotes.unshift(o);
  else s.orders = [o, ...s.orders.filter((x) => x.id !== id)];
  s.audit.unshift({
    at: new Date().toISOString(),
    action: v.draft ? "quotation" : original ? "amend" : "create",
    actor,
    target: id,
    ...(v.deposit
      ? {
          transaction: {
            kind: "payment" as const,
            amount: v.deposit,
            method: s.entries[0].category,
            reference: "",
          },
        }
      : {}),
    changes,
  });
  return o;
}
export function mutate(
  s: State,
  action: string,
  data: unknown,
  actor = "Owner",
  localDemo = false,
) {
  normalizeState(s);
  const v = data as Record<string, unknown>;
  const archive = (record: unknown, entries: Entry[]) => {
    if (record)
      (s.archive ??= []).unshift({
        at: new Date().toISOString(),
        action,
        parent: String(v.supplierId ?? v.workerId ?? ""),
        record: structuredClone(record),
        entries,
      });
  };
  if (action === "restore") {
    const found = s.archive?.find(
      (x) => x.at === v.at && x.action === v.action,
    );
    if (
      !found ||
      found.entries.some((x) => s.entries.some((e) => e.id === x.id))
    )
      throw Error("Archive missing or ledger IDs already in use.");
    const restore = <T extends { id: string }>(rows: T[] | undefined) => {
      const item = found.record as T;
      if (!rows || rows.some((x) => x.id === item.id))
        throw Error(
          "Restore the parent first or resolve the duplicate record.",
        );
      rows.unshift(item);
    };
    switch (found.action) {
      case "delete_worker":
        restore(s.workers);
        break;
      case "delete_supplier":
        restore(s.suppliers);
        break;
      case "delete_supplier_transaction":
        restore(s.suppliers.find((x) => x.id === found.parent)?.transactions);
        break;
      case "delete_worker_payment":
        restore(s.workers.find((x) => x.id === found.parent)?.payments);
        break;
      default:
        throw Error("Unknown archive type.");
    }
    s.entries.unshift(...found.entries);
    s.archive = s.archive?.filter((x) => x !== found);
    s.audit.unshift({
      action,
      actor,
      at: new Date().toISOString(),
      target: found.at,
    });
    return;
  }
  if (action === "manual") {
    const x = z
      .object({
        id: z
          .string()
          .refine(
            (id) =>
              z.string().uuid().safeParse(id).success ||
              s.orders.some((o) => o.id === id),
          ),
        token: z.string().regex(/^[0-9a-f]{64}$/),
      })
      .parse(v);
    manualOrder(s, v, x.id, x.token, actor);
    return;
  }
  if (action === "confirm") {
    const p = z
      .object({
        id: text,
        paymentId: text,
        amount: nonnegative,
        date: day,
        method: z.enum(["Bank transfer", "QR payment", "Cash"]),
        reference: z.string().max(150).default(""),
        receipt: attachmentSchema.optional(),
      })
      .parse(v);
    const o = s.orders.find((o) => o.id === p.id);
    if (!o) throw Error("Order not found.");
    const previous = s.entries.find((e) => e.id === p.paymentId);
    if (previous) {
      if (
        previous.orderId !== o.id ||
        previous.amount !== p.amount ||
        previous.kind !== "payment"
      )
        throw Error("Payment reference already used.");
      return;
    }
    if (o.status !== "Pending")
      throw Error("Only pending orders can be confirmed.");
    const due = o.total - paid(s, o.id);
    if (p.amount > due || (due > 0 && p.amount === 0))
      throw Error(
        "Enter the deposit or full amount actually received, up to the outstanding balance.",
      );
    if (p.amount > 0)
      s.entries.unshift({
        id: p.paymentId,
        date: p.date,
        kind: "payment",
        amount: p.amount,
        orderId: o.id,
        category: p.method,
        reference: p.reference,
        note:
          p.amount === due
            ? "Full balance received on confirmation"
            : "Deposit received on confirmation",
        receipt: p.receipt,
      });
    o.status = "Confirmed";
  } else if (action === "save_job") {
    const job = z
      .object({
        orderId: text,
        deadline: z.string().regex(/^(|([01]\d|2[0-3]):[0-5]\d)$/),
        notes: z.string().max(2000),
        workerIds: z.array(text).max(100),
        checklist: z.array(z.enum(jobSteps)).max(jobSteps.length),
        costs: z
          .array(
            z.object({
              kind: z.enum(costKinds),
              estimate: nonnegative,
              actual: nonnegative.nullable(),
            }),
          )
          .max(costKinds.length),
        purchases: z
          .array(
            z.object({
              id: text,
              item: text,
              quantity: text,
              done: z.boolean(),
            }),
          )
          .max(50),
      })
      .parse(v);
    if (!s.orders.some((o) => o.id === job.orderId))
      throw Error("Order not found.");
    if (job.workerIds.some((id) => !s.workers.some((w) => w.id === id)))
      throw Error("A selected worker no longer exists.");
    if (
      new Set(job.workerIds).size !== job.workerIds.length ||
      new Set(job.costs.map((c) => c.kind)).size !== job.costs.length ||
      new Set(job.purchases.map((p) => p.id)).size !== job.purchases.length ||
      new Set(job.checklist).size !== job.checklist.length
    )
      throw Error("Duplicate job details.");
    s.jobs = [...s.jobs.filter((j) => j.orderId !== job.orderId), job];
  } else if (action === "save_recipe") {
    const recipe = z
      .object({
        menuId: text,
        ingredients: z
          .array(
            z.object({
              name: text,
              unit: z.enum(["kg", "g", "L", "ml", "pcs", "pack"]),
              quantity: z.number().positive().max(100000),
            }),
          )
          .max(40),
      })
      .parse(v);
    if (!s.menus.some((m) => m.id === recipe.menuId))
      throw Error("Menu item not found.");
    s.recipes = [
      ...s.recipes.filter((r) => r.menuId !== recipe.menuId),
      recipe,
    ];
  } else if (action === "delete_menu" || action === "restore_menu") {
    const { id } = z.object({ id: text, confirmed: z.literal(true) }).parse(v);
    const menu = s.menus.find((m) => m.id === id);
    if (!menu) throw Error("Dish not found.");
    if (action === "delete_menu") {
      if (menu.deletedAt) throw Error("Dish already deleted.");
      menu.deletedAt = new Date().toISOString();
    } else {
      if (!menu.deletedAt) throw Error("Dish is not in Deleted menus.");
      delete menu.deletedAt;
    }
    menu.active = false;
  } else if (action === "menu") {
    const m = z
      .object({
        id: text,
        name: text,
        description: z.string().max(1000),
        category: z.enum(["Packages", "Mains", "Drinks", "Desserts"]),
        price: amount,
        active: z.boolean(),
        emoji: z.string().max(10),
        photo: photoSchema.optional(),
        image: (localDemo ? demoImageSchema : galleryImageSchema).optional(),
      })
      .parse(v);
    const i = s.menus.findIndex((x) => x.id === m.id);
    if (s.menus[i]?.deletedAt)
      throw Error("Restore this dish before editing it.");
    if (i < 0) s.menus.push(m);
    else s.menus[i] = m;
  } else if (action === "showcase") {
    const event = z
      .object({
        id: text,
        title: text,
        category: text,
        location: text,
        guests: z.number().int().min(1).max(100000),
        description: z.string().trim().min(1).max(1000),
        photo: photoSchema,
        image: (localDemo ? demoImageSchema : galleryImageSchema).optional(),
        active: z.boolean(),
        illustrative: z.boolean(),
      })
      .parse(v);
    if (!event.image) event.illustrative = true;
    const i = s.events.findIndex((e) => e.id === event.id);
    if (i === -1) s.events.push(event);
    else s.events[i] = event;
  } else if (action === "status") {
    const { id, status } = z
      .object({
        id: text,
        status: z.enum(["Confirmed", "Preparing", "Completed", "Cancelled"]),
      })
      .parse(v);
    const o = s.orders.find((x) => x.id === id);
    if (!o) throw Error("Order not found.");
    const allowed: Record<string, string[]> = {
      Pending: ["Cancelled"],
      Confirmed: ["Preparing", "Cancelled"],
      Preparing: ["Completed", "Cancelled"],
      Completed: [],
      Cancelled: [],
    };
    if (!allowed[o.status]?.includes(status))
      throw Error("This status change is not allowed.");
    o.status = status;
  } else if (action === "entry") {
    const e = z
      .object({
        id: text,
        date: day,
        kind: z.enum(["payment", "refund", "expense"]),
        amount,
        orderId: z.string().max(100),
        category: text,
        note: z.string().max(1000),
        reference: z.string().max(150),
        receipt: attachmentSchema.optional(),
      })
      .parse(v);
    if (s.entries.some((x) => x.id === e.id)) return;
    if (e.kind !== "expense") {
      const o = s.orders.find((x) => x.id === e.orderId);
      if (!o) throw Error("Choose an order.");
      const balance = paid(s, o.id);
      if (
        e.kind === "payment" &&
        (o.status === "Cancelled" || e.amount > o.total - balance)
      )
        throw Error("Payment exceeds the balance or order is cancelled.");
      if (e.kind === "refund" && e.amount > balance)
        throw Error("Refund exceeds money received.");
    } else e.orderId = "";
    s.entries.unshift(e);
  } else if (action === "add_supplier") {
    const supplier = z
      .object({
        id: text,
        name: text,
        contact: z.string().max(250).default(""),
        notes: z.string().max(1000).default(""),
      })
      .parse(v);
    if (s.suppliers.some((x) => x.id === supplier.id)) return;
    if (
      s.suppliers.some(
        (x) => x.name.toLowerCase() === supplier.name.toLowerCase(),
      )
    )
      throw Error(
        "This supplier already exists. Open its card to add a transaction.",
      );
    s.suppliers.unshift({ ...supplier, transactions: [] });
  } else if (action === "add_supplier_transaction") {
    const transaction = z
      .object({
        supplierId: text,
        id: text,
        reference: text,
        invoiceDate: day,
        dueDate: day.optional(),
        amount,
        notes: z.string().max(1000).default(""),
        receipt: attachmentSchema.optional(),
        lines: z
          .array(
            z.object({
              description: text,
              quantity: z.number().positive().max(10000),
              rate: nonnegative,
            }),
          )
          .max(50)
          .default([]),
        tax: nonnegative.default(0),
        discount: nonnegative.default(0),
      })
      .parse(v);
    const supplier = s.suppliers.find((x) => x.id === transaction.supplierId);
    if (!supplier) throw Error("Supplier not found.");
    if (supplier.transactions.some((x) => x.id === transaction.id)) return;
    if (
      supplier.transactions.some(
        (x) =>
          x.reference.toLowerCase() === transaction.reference.toLowerCase(),
      )
    )
      throw Error(
        "This transaction reference already exists for the supplier.",
      );
    if (transaction.dueDate && transaction.dueDate < transaction.invoiceDate)
      throw Error("Due date must be on or after the invoice date.");
    if (transaction.lines.length)
      transaction.amount =
        transaction.lines.reduce(
          (sum, line) => sum + Math.round(line.quantity * line.rate),
          0,
        ) +
        transaction.tax -
        transaction.discount;
    if (transaction.amount <= 0)
      throw Error("Transaction total must be positive.");
    const { supplierId: _supplierId, ...record } = transaction;
    supplier.transactions.unshift({ ...record, paid: 0 });
  } else if (action === "pay_supplier_transaction") {
    const payment = z
      .object({
        supplierId: text,
        transactionId: text,
        paymentId: text,
        amount,
        date: day,
        method: z.enum(["Bank transfer", "QR payment", "Cash"]),
        reference: z.string().max(150).default(""),
        receipt: attachmentSchema.optional(),
      })
      .parse(v);
    if (s.entries.some((x) => x.id === payment.paymentId)) return;
    const supplier = s.suppliers.find((x) => x.id === payment.supplierId);
    const transaction = supplier?.transactions.find(
      (x) => x.id === payment.transactionId,
    );
    if (!supplier || !transaction)
      throw Error("Supplier transaction not found.");
    if (payment.amount > transaction.amount - transaction.paid)
      throw Error("Payment exceeds the outstanding balance.");
    transaction.paid += payment.amount;
    s.entries.unshift({
      id: payment.paymentId,
      date: payment.date,
      kind: "expense",
      amount: payment.amount,
      orderId: "",
      category: "Suppliers",
      note: `${supplier.name} — ${transaction.reference} · ${payment.method}`,
      reference: payment.reference || transaction.reference,
      supplierId: supplier.id,
      supplierTransactionId: transaction.id,
      receipt: payment.receipt,
    });
  } else if (action === "delete_supplier_transaction") {
    const deletion = z
      .object({
        supplierId: text,
        transactionId: text,
        confirmed: z.literal(true),
      })
      .parse(v);
    const supplier = s.suppliers.find((x) => x.id === deletion.supplierId);
    if (!supplier) throw Error("Supplier not found.");
    archive(
      supplier.transactions.find((x) => x.id === deletion.transactionId),
      s.entries.filter(
        (e) => e.supplierTransactionId === deletion.transactionId,
      ),
    );
    supplier.transactions = supplier.transactions.filter(
      (x) => x.id !== deletion.transactionId,
    );
    s.entries = s.entries.filter(
      (e) => e.supplierTransactionId !== deletion.transactionId,
    );
  } else if (action === "delete_supplier") {
    const deletion = z
      .object({ id: text, confirmed: z.literal(true) })
      .parse(v);
    const supplier = s.suppliers.find((x) => x.id === deletion.id);
    if (!supplier) throw Error("Supplier not found.");
    const ids = new Set(supplier.transactions.map((x) => x.id));
    archive(
      supplier,
      s.entries.filter(
        (e) =>
          e.supplierId === supplier.id ||
          ids.has(e.supplierTransactionId ?? ""),
      ),
    );
    s.entries = s.entries.filter(
      (e) =>
        e.supplierId !== supplier.id && !ids.has(e.supplierTransactionId ?? ""),
    );
    s.suppliers = s.suppliers.filter((x) => x.id !== supplier.id);
  } else if (action === "add_worker") {
    const worker = z
      .object({
        id: text,
        name: text,
        contact: z.string().max(250).default(""),
        workerType: z.enum(["permanent", "part-time"]),
        basis: z.enum(["monthly", "hourly", "daily", "event"]),
        defaultRate: amount,
        notes: z.string().max(1000).default(""),
      })
      .parse(v);
    if (s.workers.some((x) => x.id === worker.id)) return;
    if (
      s.workers.some((x) => x.name.toLowerCase() === worker.name.toLowerCase())
    )
      throw Error(
        "This worker already exists. Open the worker card to record pay.",
      );
    if (worker.workerType === "permanent" && worker.basis !== "monthly")
      throw Error("Permanent workers use a monthly base salary.");
    if (worker.workerType === "part-time" && worker.basis === "monthly")
      throw Error("Part-time workers use hourly, daily or event rates.");
    s.workers.unshift({ ...worker, payments: [] });
  } else if (action === "record_worker_payment") {
    const payment = z
      .object({
        workerId: text,
        id: text,
        period: text,
        periodStart: day,
        periodEnd: day,
        units: z.number().positive().max(10000),
        overtimeHours: z.number().min(0).max(1000),
        overtimeRate: nonnegative,
        bonus: nonnegative,
        allowance: nonnegative,
        advance: nonnegative,
        deduction: nonnegative,
        date: day,
        method: z.enum(["Bank transfer", "QR payment", "Cash"]),
        reference: z.string().max(150).default(""),
        notes: z.string().max(1000).default(""),
        receipt: attachmentSchema.optional(),
      })
      .parse(v);
    const worker = s.workers.find((x) => x.id === payment.workerId);
    if (!worker) throw Error("Worker not found.");
    if (worker.payments.some((x) => x.id === payment.id)) return;
    if (
      worker.payments.some(
        (x) => x.period.toLowerCase() === payment.period.toLowerCase(),
      )
    )
      throw Error(
        "A payroll record already exists for this worker and period.",
      );
    if (payment.periodEnd < payment.periodStart)
      throw Error("Payroll period end must follow its start.");
    const units = worker.workerType === "permanent" ? 1 : payment.units;
    const total =
      Math.round(worker.defaultRate * units) +
      Math.round(payment.overtimeHours * payment.overtimeRate) +
      payment.bonus +
      payment.allowance +
      payment.advance -
      payment.deduction;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 100000000)
      throw Error("Net pay must be positive and within the allowed limit.");
    const { workerId: _workerId, ...details } = payment;
    const record: WorkerPayment = {
      ...details,
      units,
      baseRate: worker.defaultRate,
      amount: total,
    };
    worker.payments.unshift(record);
    s.entries.unshift({
      id: `expense-${record.id}`,
      date: record.date,
      kind: "expense",
      amount: record.amount,
      orderId: "",
      category: "Payroll",
      note: `${worker.name} — ${record.period} · ${record.method}`,
      reference: record.reference || record.period,
      workerId: worker.id,
      workerPaymentId: record.id,
      receipt: record.receipt,
    });
  } else if (action === "delete_worker_payment") {
    const deletion = z
      .object({ workerId: text, paymentId: text, confirmed: z.literal(true) })
      .parse(v);
    const worker = s.workers.find((x) => x.id === deletion.workerId);
    if (!worker) throw Error("Worker not found.");
    archive(
      worker.payments.find((x) => x.id === deletion.paymentId),
      s.entries.filter((e) => e.workerPaymentId === deletion.paymentId),
    );
    worker.payments = worker.payments.filter(
      (x) => x.id !== deletion.paymentId,
    );
    s.entries = s.entries.filter(
      (e) => e.workerPaymentId !== deletion.paymentId,
    );
  } else if (action === "delete_worker") {
    const deletion = z
      .object({ id: text, confirmed: z.literal(true) })
      .parse(v);
    const worker = s.workers.find((x) => x.id === deletion.id);
    if (!worker) throw Error("Worker not found.");
    const ids = new Set(worker.payments.map((x) => x.id));
    archive(
      worker,
      s.entries.filter(
        (e) => e.workerId === worker.id || ids.has(e.workerPaymentId ?? ""),
      ),
    );
    s.entries = s.entries.filter(
      (e) => e.workerId !== worker.id && !ids.has(e.workerPaymentId ?? ""),
    );
    s.workers = s.workers.filter((x) => x.id !== worker.id);
  } else if (action === "bill") {
    const b = z
      .object({
        id: text,
        party: text,
        kind: z.enum(["supplier", "payroll"]),
        period: text,
        amount,
        invoiceDate: day.optional(),
        dueDate: day.optional(),
        contact: z.string().max(250).default(""),
        notes: z.string().max(1000).default(""),
        receipt: attachmentSchema.optional(),
        lines: z
          .array(
            z.object({
              description: text,
              quantity: z.number().positive().max(10000),
              rate: nonnegative,
            }),
          )
          .min(1)
          .max(50)
          .optional(),
        tax: nonnegative.default(0),
        discount: nonnegative.default(0),
        payroll: z
          .object({
            workerType: z.enum(["permanent", "part-time"]),
            basis: z.enum(["monthly", "hourly", "daily", "event"]),
            rate: amount,
            units: z.number().positive().max(10000),
            periodStart: day,
            periodEnd: day,
            overtimeHours: z.number().min(0).max(1000),
            overtimeRate: nonnegative,
            allowance: nonnegative,
            deduction: nonnegative,
          })
          .optional(),
      })
      .parse(v);
    if (s.bills.some((x) => x.id === b.id)) return;
    if (b.invoiceDate && b.dueDate && b.dueDate < b.invoiceDate)
      throw Error("Due date must be on or after invoice date.");
    if (b.kind === "supplier" && b.lines)
      b.amount =
        b.lines.reduce((n, l) => n + Math.round(l.quantity * l.rate), 0) +
        b.tax -
        b.discount;
    if (b.kind === "payroll" && b.payroll) {
      const p = b.payroll;
      if (p.periodEnd < p.periodStart)
        throw Error("Payroll period end must follow its start.");
      if (
        p.workerType === "permanent" &&
        (p.basis !== "monthly" || p.units !== 1)
      )
        throw Error("Permanent payroll uses one monthly base salary.");
      if (p.workerType === "part-time" && p.basis === "monthly")
        throw Error("Part-time payroll uses hourly, daily or event rates.");
      b.amount =
        Math.round(p.rate * p.units) +
        Math.round(p.overtimeHours * p.overtimeRate) +
        p.allowance -
        p.deduction;
    }
    if (
      !Number.isSafeInteger(b.amount) ||
      b.amount <= 0 ||
      b.amount > 100000000
    )
      throw Error("Net amount must be positive and within the allowed limit.");
    if (
      s.bills.some(
        (x) =>
          x.kind === b.kind &&
          x.party.toLowerCase() === b.party.toLowerCase() &&
          x.period.toLowerCase() === b.period.toLowerCase(),
      )
    )
      throw Error(
        "A record for this person/supplier and reference already exists.",
      );
    s.bills.unshift({ ...b, paid: 0 });
  } else if (action === "paybill") {
    const p = z
      .object({
        id: text,
        amount,
        paymentId: text,
        date: day,
        method: z
          .enum(["Bank transfer", "QR payment", "Cash"])
          .default("Bank transfer"),
        reference: z.string().max(150).default(""),
        receipt: attachmentSchema.optional(),
      })
      .parse(v);
    if (s.entries.some((x) => x.id === p.paymentId)) return;
    const b = s.bills.find((b) => b.id === p.id);
    if (!b || p.amount > b.amount - b.paid)
      throw Error("Payment exceeds bill balance.");
    b.paid += p.amount;
    s.entries.unshift({
      id: p.paymentId,
      date: p.date,
      amount: p.amount,
      kind: "expense",
      orderId: "",
      category: b.kind === "payroll" ? "Payroll" : "Suppliers",
      note: `${b.party} — ${b.period} · ${p.method}`,
      reference: p.reference || b.id,
      billId: b.id,
      receipt: p.receipt,
    });
  } else if (action === "settings") {
    s.settings = z
      .object({
        company: text,
        bank: z.string().max(100),
        account: z.string().max(100),
        holder: z.string().max(100),
        qr: z
          .string()
          .max(2000)
          .refine(
            (x) => !x || /^https:\/\//.test(x) || x === "/api/files?qr=1",
            "QR image must use an HTTPS URL",
          ),
        qrFile: attachmentSchema
          .refine((x) => x.path.startsWith("qr/"), "Choose a QR image upload.")
          .optional(),
        leadDays: z.number().int().min(0).max(365),
        minPax: z.number().int().min(1).max(10000),
        capacity: z.number().int().min(1).max(100000),
      })
      .parse(v);
  } else throw Error("Unknown action.");
  const transaction =
    action === "entry" || action === "confirm"
      ? s.entries.find(
          (e) => e.id === (action === "entry" ? v.id : v.paymentId),
        )
      : undefined;
  s.audit.unshift({
    ...(transaction && transaction.kind !== "expense"
      ? {
          transaction: {
            kind: transaction.kind,
            amount: transaction.amount,
            method: transaction.category,
            reference: transaction.reference,
          },
        }
      : {}),
    at: new Date().toISOString(),
    action,
    actor,
    target: String(v.orderId || v.id || v.transactionId || v.paymentId || ""),
    changes: [v.status, v.amount, v.reference]
      .filter((x) => x !== undefined)
      .map(String),
  });
  s.audit = s.audit.slice(0, 500);
}
