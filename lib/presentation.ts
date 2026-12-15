import { initial, today, type State, type Order, type Entry } from "./domain";
export function monthOffset(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(
    Date.UTC(
      y,
      m - 1 + n,
      Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate()),
    ),
  )
    .toISOString()
    .slice(0, 10);
}
const contacts = [
  [
    "Nurul Aina Rahman",
    "012-6•• 4821",
    "Dewan Melur, Seksyen 7, Shah Alam",
    "Use the hall entrance next to the surau.",
  ],
  [
    "Lim Wei Jian",
    "016-3•• 7156",
    "Bilik Mesyuarat Cendana, SS 15, Subang Jaya",
    "Label the vegetarian portions separately.",
  ],
  [
    "Suri Angkasa Studio",
    "03-78•• 5924",
    "Level 4, Blok Meranti, Kelana Jaya",
    "Lunch for the design team. Call reception on arrival.",
  ],
  [
    "Arvind Kumar",
    "017-8•• 0247",
    "Dewan Komuniti, Bandar Kinrara, Puchong",
    "Set aside ten mild portions for children.",
  ],
  [
    "Farah Nabilah",
    "013-5•• 8342",
    "Jalan Kristal, Seksyen 7, Shah Alam",
    "Pack sambal separately.",
  ],
  [
    "Azlan Iskandar",
    "019-2•• 6713",
    "Ruang Serbaguna, Presint 9, Putrajaya",
    "Deliver to the covered entrance.",
  ],
  [
    "Kolektif Reka Utama",
    "03-83•• 4285",
    "Suite 5A, Persiaran Multimedia, Cyberjaya",
    "Individual lunch boxes for the training session.",
  ],
  [
    "Chong Mei Ling",
    "012-7•• 9458",
    "Jalan SS 2/64, Petaling Jaya",
    "Please label each tray.",
  ],
  [
    "Nadia Syahirah",
    "018-2•• 3168",
    "Dewan Seri Kenanga, Bangi",
    "Buffet trays for a family reception.",
  ],
  [
    "Hafiz Roslan",
    "019-4•• 6752",
    "Jalan Anggerik, Kota Kemuning",
    "Leave drinks unsweetened.",
  ],
  [
    "Priya Devi",
    "016-5•• 2916",
    "Aras 2, Menara Seroja, Brickfields",
    "Meet the coordinator at the lobby.",
  ],
  [
    "Daniel Tan",
    "012-9•• 8375",
    "Jalan Damai, Taman Tun Dr Ismail",
    "Deliver to the side gate.",
  ],
  [
    "Siti Mariam",
    "014-7•• 4836",
    "Dewan Dahlia, Setia Alam",
    "Use covered serving trays.",
  ],
  [
    "Amir Hakimi",
    "017-3•• 5069",
    "Jalan Equine, Seri Kembangan",
    "Please call before unloading.",
  ],
  [
    "Nusa Titian Resources",
    "03-55•• 6219",
    "Blok B, Glenmarie, Shah Alam",
    "Deliver to the staff cafeteria.",
  ],
  [
    "Lee Xin Yi",
    "016-8•• 3074",
    "Residensi Bayu, Bukit Jalil",
    "Check in at the guardhouse.",
  ],
  [
    "Aiman Zulkifli",
    "013-9•• 2476",
    "Dewan Penduduk, Bandar Baru Bangi",
    "Separate the gravy from the rice.",
  ],
  [
    "Noraini Yusuf",
    "019-6•• 1958",
    "Jalan PJU 5, Kota Damansara",
    "Arrange kuih in sharing boxes.",
  ],
];
export function presentationState(anchor = today()): State {
  const s = structuredClone(initial),
    start = monthOffset(anchor, -2),
    end = monthOffset(anchor, 1);
  const plus = (day: string, n: number) =>
    new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
  const id = () => crypto.randomUUID();
  const token = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
  const at = (day: string, time: string) =>
    new Date(day + "T" + time + ":00+08:00").toISOString();
  const dates = [
    start,
    ...Array.from({ length: 26 }, (_, i) => plus(anchor, -54 + i * 2)),
    plus(anchor, -1),
    anchor,
    anchor,
    anchor,
    ...[1, 2, 3, 4, 6, 7, 9, 11, 13, 15, 17, 20, 22, 25].map((n) =>
      plus(anchor, n),
    ),
    end,
  ];
  const names = [
    "Nasi Minyak & Ayam Masak Merah",
    "Nasi Ayam Percik",
    "Nasi Putih & Sayur Lodeh",
    "Kuih Tradisional",
    "Limau Kasturi Ais",
    "Nasi Beriani & Rendang Daging",
  ];
  s.menus.forEach((m, i) => {
    m.name = names[i];
    m.emoji = "";
    if (m.category === "Packages") m.category = "Mains";
  });
  s.menus[5].description =
    "Fragrant beriani rice with slow-cooked beef rendang, acar timun and dalca.";
  const actors = ["Aina", "Farid", "Mira"];
  dates.forEach((date, i) => {
    const [name, phone, address, note] =
      contacts[(i * 7 + Math.floor(i / 18) * 5) % contacts.length];
    const pax = [
      80, 35, 60, 120, 45, 24, 160, 55, 30, 95, 250, 42, 70, 110, 65, 40, 180,
    ][i % 17];
    const time = [
      "12:30",
      "11:45",
      "13:00",
      "18:30",
      "12:00",
      "19:00",
      "11:30",
    ][i % 7];
    const items = [
      [0, 1, 5, 2, 1, 0, 5][i % 7],
      ...(i % 3 ? [3] : []),
      ...(i % 4 ? [4] : []),
    ].map((k) => {
      const m = s.menus[k];
      return {
        menuId: m.id,
        name: m.name,
        price: m.price,
        qty: k === 3 && i % 2 ? Math.ceil(pax * 0.75) : pax,
      };
    });
    const delivery = [3500, 5000, 2500, 0][i % 4],
      discount = i % 9 === 1 ? 3000 : 0,
      total =
        items.reduce((a, x) => a + x.qty * x.price, 0) + delivery - discount;
    const cancelled = [6, 19].includes(i),
      pending = date > anchor && [32, 35, 39, 44].includes(i);
    const status = cancelled
      ? "Cancelled"
      : pending
        ? "Pending"
        : date < anchor
          ? "Completed"
          : date === anchor && i !== 30
            ? "Preparing"
            : "Confirmed";
    const booked = plus(date, -(6 + (i % 10))),
      placed =
        booked >= anchor
          ? plus(anchor, -((i % 5) + 1))
          : booked < start
            ? start
            : booked;
    const created = at(placed, "09:" + String(11 + (i % 43)));
    const order: Order = {
      id: id(),
      token: token(),
      name,
      phone,
      address,
      note,
      date,
      time,
      pax,
      items,
      delivery,
      discount,
      total,
      status,
      created,
      method: ["transfer", "qr", "transfer", "cash"][i % 4],
    };
    s.orders.unshift(order);
    const activity = (
      action: string,
      when: string,
      changes: string[] = [],
      transaction?: State["audit"][number]["transaction"],
    ) =>
      s.audit.push({
        action,
        at: when,
        changes,
        transaction,
        actor: action === "checkout" ? "Customer" : actors[i % 3],
        target: order.id,
      });
    activity("checkout", created);
    if (pending) return;
    const deposit = Math.round((total * (i % 2 ? 0.3 : 0.5)) / 100) * 100;
    const pay = (
      amount: number,
      day: string,
      clock: string,
      opening: boolean,
      refund = false,
    ) => {
      const kind = refund ? "refund" : "payment",
        category = refund
          ? "Bank transfer"
          : opening
            ? i % 3
              ? "Bank transfer"
              : "QR payment"
            : order.method === "cash"
              ? "Cash"
              : "Bank transfer";
      const reference =
        category === "Cash"
          ? ""
          : (refund ? "RF" : category === "QR payment" ? "DQR" : "IBG") +
            day.replaceAll("-", "").slice(2) +
            (3865 + i * 13 + (opening ? 0 : 5));
      s.entries.push({
        id: id(),
        date: day,
        orderId: order.id,
        amount,
        kind,
        category,
        reference,
        note: refund
          ? "Deposit returned after cancellation"
          : opening
            ? "Booking deposit"
            : "Final payment",
      });
      activity(
        opening ? "confirm" : "entry",
        at(day, clock),
        [String(amount), reference],
        { kind, amount, method: category, reference },
      );
    };
    pay(deposit, placed, "10:45", true);
    if (cancelled) {
      activity("status", at(placed, "14:20"), ["Cancelled"]);
      pay(deposit, placed, "16:10", false, true);
      return;
    }
    if (i % 5 === 2 && placed !== date)
      activity("amend", at(placed, "12:25"), [
        'time: "12:15" → ' + JSON.stringify(time),
      ]);
    if (
      (date < anchor && ![22, 26].includes(i)) ||
      (date >= anchor && i % 4 === 0)
    )
      pay(
        total - deposit,
        date < anchor ? date : placed,
        date < anchor ? "11:05" : "15:20",
        false,
      );
    if (status === "Preparing" || status === "Completed")
      activity("status", at(date, placed === date ? "10:55" : "07:30"), [
        "Preparing",
      ]);
    if (status === "Completed")
      activity("status", at(date, "20:15"), ["Completed"]);
  });
  for (const i of [2, 8]) {
    const base = s.orders[i];
    (s.quotes ??= []).push({
      ...structuredClone(base),
      id: id(),
      token: token(),
      created: at(plus(anchor, -1), "11:45"),
      date: plus(anchor, i + 7),
      status: "Draft",
      version: 1,
    });
  }
  const expense = (
    date: string,
    amount: number,
    category: string,
    reference: string,
    note: string,
    links: Partial<Entry> = {},
  ) =>
    s.entries.push({
      id: id(),
      date,
      amount,
      category,
      kind: "expense",
      orderId: "",
      reference,
      note,
      ...links,
    });
  const supplies: [string, string, string, number][] = [
    ["Segar Rimbun Trading", "03-61•• 6724", "Chicken thighs (kg)", 1450],
    ["Beras Lembah Murni", "03-51•• 2038", "Basmati rice (10 kg)", 7800],
    ["Dapur Hijau Enterprise", "012-7•• 9581", "Mixed vegetables (kg)", 650],
    ["Kemas Ria Packaging", "03-80•• 2576", "Meal boxes (100 pcs)", 4600],
  ];
  supplies.forEach(([name, contact, description, rate], i) => {
    const supplierId = id();
    const transactions = Array.from({ length: 5 }, (_, j) => {
      const invoiceDate = plus(anchor, [-54, -40, -25, -14, -5][j] + i),
        dueDate = plus(invoiceDate, 10);
      const quantity = [95, 9, 60, 12][i] + j,
        amount = quantity * rate,
        paid =
          j < 3
            ? amount
            : j === 3 && i % 2
              ? amount
              : j === 3
                ? Math.round(amount / 2)
                : 0;
      const reference =
          ["SRT", "BLM", "DHE", "KRP"][i] + "-" + (7230 + j * 19 + i),
        tx = id();
      if (paid)
        expense(plus(invoiceDate, 3), paid, "Suppliers", reference, name, {
          supplierId,
          supplierTransactionId: tx,
        });
      return {
        id: tx,
        reference,
        invoiceDate,
        dueDate,
        amount,
        paid,
        lines: [{ description, quantity, rate }],
        notes: "",
        tax: 0,
        discount: 0,
      };
    });
    s.suppliers.push({
      id: supplierId,
      name,
      contact,
      notes: "",
      transactions,
    });
  });
  ["Aina Sofea", "Farid Hakim", "Mira Zainal", "Kumar Rajan"].forEach(
    (name, i) => {
      const workerId = id(),
        monthly = i < 2,
        baseRate = [285000, 265000, 12500, 14000][i];
      const payments = [-1, 0]
        .map((offset, j) => {
          const month = monthOffset(anchor, offset - 1).slice(0, 7),
            periodStart = month + "-01",
            periodEnd = plus(monthOffset(periodStart, 1), -1),
            date = periodEnd;
          const units = monthly ? 1 : 6 + j + i,
            amount = units * baseRate,
            paymentId = id(),
            reference = "SAL-" + month.replace("-", "") + "-0" + (i + 1);
          const period = new Date(periodStart).toLocaleDateString("en-MY", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          });
          expense(date, amount, "Payroll", reference, name, {
            workerId,
            workerPaymentId: paymentId,
          });
          return {
            id: paymentId,
            period,
            periodStart,
            periodEnd,
            baseRate,
            units,
            overtimeHours: 0,
            overtimeRate: 0,
            bonus: 0,
            allowance: 0,
            advance: 0,
            deduction: 0,
            amount,
            date,
            method: "Bank transfer" as const,
            reference,
            notes: "",
          };
        })
        .filter((p) => p.date >= start);
      s.workers.push({
        id: workerId,
        name,
        contact: [
          "+60 12-4•• 5163",
          "+60 13-7•• 6259",
          "+60 16-8•• 1497",
          "+60 17-5•• 6043",
        ][i],
        workerType: monthly ? "permanent" : "part-time",
        basis: monthly ? "monthly" : "daily",
        defaultRate: baseRate,
        notes: "",
        payments,
      });
    },
  );
  for (let i = 0; i < 8; i++)
    expense(
      plus(anchor, -54 + i * 7),
      [13400, 26000, 8950, 18200][i % 4],
      ["Transport", "Utilities", "Cleaning", "Kitchen supplies"][i % 4],
      "PV-" + (481 + i),
      [
        "Van fuel and tolls",
        "Cooking gas refill",
        "Sanitiser and gloves",
        "Foil trays and cling film",
      ][i % 4],
    );
  s.orders.sort((a, b) => b.created.localeCompare(a.created));
  s.entries.sort((a, b) => b.date.localeCompare(a.date));
  s.audit.sort((a, b) => b.at.localeCompare(a.at));
  return s;
}
