"use client";
import { useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Plus,
  Trash2,
  Check,
  ArrowRight,
} from "lucide-react";
import {
  emptyJob,
  ingredientRequirements,
  jobSteps,
  money,
  type CateringJob,
  type Recipe,
  type Order,
  type State,
} from "@/lib/domain";

const localDay = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
};
const dateKey = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const active = (o: Order) =>
  o.status !== "Cancelled" && o.status !== "Completed";
type Props = {
  state: State;
  busy: boolean;
  change: (action: string, data: unknown) => Promise<void>;
  run: (work: () => Promise<void>) => Promise<void>;
  initialOrder: string;
  openOrders: () => void;
};
export default function Operations({
  state,
  busy,
  change,
  run,
  initialOrder,
  openOrders,
}: Props) {
  const today = localDay();
  const first = state.orders.find((o) => o.id === initialOrder);
  const [month, setMonth] = useState((first?.date || today).slice(0, 7));
  const [day, setDay] = useState(first?.date || "");
  const [selected, setSelected] = useState(first?.id || "");
  const [tab, setTab] = useState("jobs");
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate(),
    offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(dateKey(d.getFullYear(), d.getMonth(), 1).slice(0, 7));
    setDay("");
    setSelected("");
  };
  const monthOrders = state.orders.filter(
    (o) => o.date.startsWith(month) && o.status !== "Cancelled",
  );
  const visible = monthOrders
    .filter((o) => !day || o.date === day)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const order = state.orders.find((o) => o.id === selected);
  const todayJobs = state.orders.filter((o) => o.date === today && active(o));
  const upcoming = state.orders.filter((o) => o.date >= today && active(o));
  const needsPlan = upcoming.filter(
    (o) => !state.jobs.some((j) => j.orderId === o.id),
  );
  return (
    <div className="operations">
      <div className="ops-metrics">
        <div className="panel">
          <small>Today's catering jobs</small>
          <strong>{todayJobs.length}</strong>
          <span>
            {todayJobs.reduce((sum, o) => sum + o.pax, 0)} guests to cater for
          </span>
        </div>
        <div className="panel">
          <small>Upcoming active jobs</small>
          <strong>{upcoming.length}</strong>
          <span>Includes pending requests</span>
        </div>
        <div className="panel">
          <small>Jobs without a plan</small>
          <strong>{needsPlan.length}</strong>
          <span>Start planning from a booking</span>
        </div>
      </div>
      <div className="tabs ops-tabs">
        <button
          className={tab === "jobs" ? "selected" : ""}
          onClick={() => setTab("jobs")}
        >
          <CalendarDays size={17} /> Calendar & jobs
        </button>
        <button
          className={tab === "recipes" ? "selected" : ""}
          onClick={() => setTab("recipes")}
        >
          <ClipboardList size={17} /> Ingredient recipes
        </button>
      </div>
      {tab === "recipes" ? (
        <RecipeEditor state={state} busy={busy} change={change} run={run} />
      ) : (
        <>
          <div className="ops-layout">
            <section className="panel ops-calendar">
              <div className="row between">
                <h3>
                  {new Date(y, m - 1, 1).toLocaleDateString("en-MY", {
                    month: "long",
                    year: "numeric",
                  })}
                </h3>
                <div className="row">
                  <button
                    className="secondary ops-icon"
                    aria-label="Previous month"
                    onClick={() => shift(-1)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    className="secondary ops-icon"
                    aria-label="Next month"
                    onClick={() => shift(1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
              <div className="ops-calendar-grid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => (
                  <span key={x} className="ops-weekday">
                    {x}
                  </span>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <span key={`blank-${i}`} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const key = dateKey(y, m - 1, i + 1);
                  const jobs = monthOrders.filter((o) => o.date === key);
                  const pax = jobs.reduce((sum, o) => sum + o.pax, 0);
                  return (
                    <button
                      key={key}
                      className={`ops-day ${key === day ? "active" : ""} ${key === today ? "today" : ""} ${pax >= state.settings.capacity ? "full" : ""}`}
                      aria-label={`${key}, ${jobs.length} bookings, ${pax} guests`}
                      aria-pressed={key === day}
                      onClick={() => {
                        setDay(key);
                        setSelected("");
                      }}
                    >
                      <b>{i + 1}</b>
                      {jobs.length > 0 && (
                        <span>
                          {jobs.length} job{jobs.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="row between top-space">
                <small className="muted">Bookings shown by service date</small>
                <button
                  className="text-button"
                  onClick={() => {
                    setMonth(today.slice(0, 7));
                    setDay(today);
                    setSelected("");
                  }}
                >
                  Today
                </button>
              </div>
            </section>
            <section className="panel ops-bookings">
              <div className="row between">
                <h3>{day || "Monthly bookings"}</h3>
                {day && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setDay("");
                      setSelected("");
                    }}
                  >
                    All month
                  </button>
                )}
              </div>
              {day && (
                <div className="ops-capacity">
                  <div className="row between">
                    <small>Daily capacity</small>
                    <b>
                      {visible.reduce((s, o) => s + o.pax, 0)} /{" "}
                      {state.settings.capacity} guests
                    </b>
                  </div>
                  <progress
                    max={state.settings.capacity}
                    value={visible.reduce((s, o) => s + o.pax, 0)}
                  />
                </div>
              )}
              {visible.length ? (
                <div className="ops-booking-list">
                  {visible.map((o) => (
                    <button
                      key={o.id}
                      className={`ops-booking ${selected === o.id ? "selected" : ""}`}
                      onClick={() => {
                        setSelected(o.id);
                        requestAnimationFrame(() =>
                          document
                            .getElementById("catering-job-plan")
                            ?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            }),
                        );
                      }}
                    >
                      <div>
                        <b>{o.name}</b>
                        <small>
                          {o.date} · {o.time} · {o.pax} guests
                        </small>
                        <small>
                          {state.jobs.some((j) => j.orderId === o.id)
                            ? "Plan saved"
                            : "No plan yet"}{" "}
                          · {money(o.total)}
                        </small>
                      </div>
                      <span className={`badge ${o.status.toLowerCase()}`}>
                        {o.status}
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <CalendarDays />
                  <h3>No bookings here</h3>
                  <p>Choose another date or view customer orders.</p>
                  <button className="secondary" onClick={openOrders}>
                    View orders
                  </button>
                </div>
              )}
            </section>
          </div>
          {order && (
            <JobEditor
              key={order.id}
              order={order}
              state={state}
              busy={busy}
              change={change}
              run={run}
            />
          )}
        </>
      )}
    </div>
  );
}
function JobEditor({
  order,
  state,
  busy,
  change,
  run,
}: Omit<Props, "initialOrder" | "openOrders"> & { order: Order }) {
  const [draft, setDraft] = useState<CateringJob>(() => {
    const j = state.jobs.find((j) => j.orderId === order.id);
    return j ? structuredClone(j) : emptyJob(order.id);
  });
  const [dirty, setDirty] = useState(false);
  const set = (v: Partial<CateringJob>) => {
    setDraft((j) => ({ ...j, ...v }));
    setDirty(true);
  };
  const req = ingredientRequirements(state, order);
  const estimate = draft.costs.reduce((s, c) => s + c.estimate, 0),
    actual = draft.costs.reduce((s, c) => s + (c.actual ?? 0), 0),
    complete = draft.costs.every((c) => c.actual !== null);
  const conflicts = state.jobs.filter(
    (j) =>
      j.orderId !== order.id &&
      j.workerIds.some((id) => draft.workerIds.includes(id)) &&
      state.orders.some(
        (o) => o.id === j.orderId && o.date === order.date && active(o),
      ),
  );
  return (
    <form
      id="catering-job-plan"
      className="panel job-editor"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await change("save_job", {
            ...draft,
            workerIds: draft.workerIds.filter((id) =>
              state.workers.some((w) => w.id === id),
            ),
          });
          setDirty(false);
        });
      }}
    >
      <div className="row between wrap">
        <div>
          <small className="muted">
            Catering job · #{order.id.slice(0, 8).toUpperCase()}
          </small>
          <h2>{order.name}</h2>
          <p className="muted">
            {order.date} · {order.time} · {order.pax} guests · {order.address}
          </p>
        </div>
        <span className={`badge ${order.status.toLowerCase()}`}>
          {order.status}
        </span>
      </div>
      {order.status === "Pending" && (
        <p className="ops-warning">
          Pending request — plan provisionally until the order is confirmed.
        </p>
      )}
      <div className="job-columns">
        <section>
          <h3>Kitchen & delivery</h3>
          <label>
            Food ready by (service date)
            <input
              type="time"
              value={draft.deadline}
              onChange={(e) => set({ deadline: e.target.value })}
            />
          </label>
          <div className="job-checklist">
            {jobSteps.map((step) => (
              <label key={step}>
                <input
                  type="checkbox"
                  checked={draft.checklist.includes(step)}
                  onChange={(e) =>
                    set({
                      checklist: e.target.checked
                        ? [...draft.checklist, step]
                        : draft.checklist.filter((x) => x !== step),
                    })
                  }
                />
                {step}
              </label>
            ))}
          </div>
          <label>
            Internal notes
            <textarea
              rows={3}
              maxLength={2000}
              value={draft.notes}
              onChange={(e) => set({ notes: e.target.value })}
              placeholder="Preparation or delivery instructions"
            />
          </label>
          <h3>Assigned staff</h3>
          {state.workers.length ? (
            state.workers.map((w) => (
              <label className="job-worker" key={w.id}>
                <input
                  type="checkbox"
                  checked={draft.workerIds.includes(w.id)}
                  onChange={(e) =>
                    set({
                      workerIds: e.target.checked
                        ? [...draft.workerIds, w.id]
                        : draft.workerIds.filter((x) => x !== w.id),
                    })
                  }
                />
                {w.name}
              </label>
            ))
          ) : (
            <p className="muted">
              Add worker profiles in Payroll to assign staff here.
            </p>
          )}
          {conflicts.length > 0 && (
            <p className="ops-warning">
              Staff also assigned to {conflicts.length} other active job(s) on
              this date. Check shift timing.
            </p>
          )}
          <small className="muted">
            Assignments do not create payroll payments.
          </small>
        </section>
        <section>
          <h3>Order quantities</h3>
          <div className="line-items">
            {order.items.map((i, n) => (
              <div key={n}>
                <span>{i.name}</span>
                <b>{i.qty} servings</b>
              </div>
            ))}
          </div>
          <h3>Ingredient requirements</h3>
          {req.ingredients.length > 0 && (
            <div className="line-items">
              {req.ingredients.map((i, n) => (
                <div key={n}>
                  <span>{i.name}</span>
                  <b>
                    {Number(i.quantity.toFixed(3))} {i.unit}
                  </b>
                </div>
              ))}
            </div>
          )}
          {req.missing.length > 0 && (
            <p className="ops-warning">
              Recipes missing for {req.missing.join(", ")}. Set them in
              Ingredient recipes. Quantities use current recipes, not stock
              levels.
            </p>
          )}
          <h3>Purchasing checklist</h3>
          <div className="job-purchases">
            {draft.purchases.map((p, i) => (
              <div key={p.id}>
                <input
                  aria-label="Purchased"
                  type="checkbox"
                  checked={p.done}
                  onChange={(e) =>
                    set({
                      purchases: draft.purchases.map((x, n) =>
                        n === i ? { ...x, done: e.target.checked } : x,
                      ),
                    })
                  }
                />
                <input
                  required
                  aria-label="Ingredient"
                  placeholder="Ingredient"
                  maxLength={250}
                  value={p.item}
                  onChange={(e) =>
                    set({
                      purchases: draft.purchases.map((x, n) =>
                        n === i ? { ...x, item: e.target.value } : x,
                      ),
                    })
                  }
                />
                <input
                  required
                  aria-label="Purchase quantity"
                  placeholder="e.g. 5 kg"
                  maxLength={250}
                  value={p.quantity}
                  onChange={(e) =>
                    set({
                      purchases: draft.purchases.map((x, n) =>
                        n === i ? { ...x, quantity: e.target.value } : x,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="secondary ops-icon"
                  aria-label="Remove purchase"
                  onClick={() =>
                    set({
                      purchases: draft.purchases.filter((x) => x.id !== p.id),
                    })
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="row wrap top-space">
            <button
              type="button"
              className="secondary"
              disabled={draft.purchases.length >= 50}
              onClick={() =>
                set({
                  purchases: [
                    ...draft.purchases,
                    {
                      id: crypto.randomUUID(),
                      item: "",
                      quantity: "",
                      done: false,
                    },
                  ],
                })
              }
            >
              <Plus size={16} /> Add item
            </button>
            <button
              type="button"
              className="text-button"
              disabled={
                !req.ingredients.length ||
                draft.purchases.length > 0 ||
                req.ingredients.length > 50
              }
              onClick={() =>
                set({
                  purchases: req.ingredients.map((i) => ({
                    id: crypto.randomUUID(),
                    item: i.name,
                    quantity: `${Number(i.quantity.toFixed(3))} ${i.unit}`,
                    done: false,
                  })),
                })
              }
            >
              Copy recipe requirements
            </button>
          </div>
        </section>
      </div>
      <section className="job-costing">
        <h3>Job costing</h3>
        <p className="muted">
          Record estimated and actual direct costs in RM. This is separate from
          the finance ledger; it does not create expenses or payments.
        </p>
        <div className="job-cost-grid">
          <b>Category</b>
          <b>Estimate (RM)</b>
          <b>Actual (RM)</b>
          {draft.costs.map((c, i) => (
            <div className="job-cost-row" key={c.kind}>
              <span>{c.kind}</span>
              <input
                aria-label={`${c.kind} estimate`}
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                value={c.estimate / 100}
                onChange={(e) =>
                  set({
                    costs: draft.costs.map((x, n) =>
                      n === i
                        ? {
                            ...x,
                            estimate: Math.round(Number(e.target.value) * 100),
                          }
                        : x,
                    ),
                  })
                }
              />
              <input
                aria-label={`${c.kind} actual`}
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                placeholder="Not recorded"
                value={c.actual === null ? "" : c.actual / 100}
                onChange={(e) =>
                  set({
                    costs: draft.costs.map((x, n) =>
                      n === i
                        ? {
                            ...x,
                            actual:
                              e.target.value === ""
                                ? null
                                : Math.round(Number(e.target.value) * 100),
                          }
                        : x,
                    ),
                  })
                }
              />
            </div>
          ))}
        </div>
        <div className="ops-metrics cost-summary">
          <div>
            <small>Order value</small>
            <strong>{money(order.total)}</strong>
          </div>
          <div>
            <small>Projected contribution</small>
            <strong>{money(order.total - estimate)}</strong>
            <span>Before overhead; based on estimates</span>
          </div>
          <div>
            <small>
              {complete ? "Actual contribution" : "Actual costs recorded"}
            </small>
            <strong>{money(complete ? order.total - actual : actual)}</strong>
            <span>
              {complete
                ? "Before overhead"
                : "Enter all actual costs, including zero"}
            </span>
          </div>
        </div>
      </section>
      <div className="row between wrap top-space">
        <small className="muted">
          {dirty ? "Unsaved changes" : "Planning is internal only"}
        </small>
        <button className="primary" disabled={busy} type="submit">
          <Check size={16} /> Save job plan
        </button>
      </div>
    </form>
  );
}
function RecipeEditor({
  state,
  busy,
  change,
  run,
}: Omit<Props, "initialOrder" | "openOrders">) {
  const [id, setId] = useState(state.menus[0]?.id || "");
  return (
    <section className="panel">
      <h3>Ingredients per serving</h3>
      <p className="muted">
        Define only the ingredients used by each dish. Order quantities multiply
        these amounts for purchasing estimates; this is not stock tracking.
      </p>
      <label>
        Menu item
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {state.menus.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {!m.active ? " (hidden)" : ""}
            </option>
          ))}
        </select>
      </label>
      {id && (
        <RecipeForm
          key={id}
          state={state}
          busy={busy}
          change={change}
          run={run}
          id={id}
        />
      )}
    </section>
  );
}
function RecipeForm({
  state,
  id,
  busy,
  change,
  run,
}: Omit<Props, "initialOrder" | "openOrders"> & { id: string }) {
  const [draft, setDraft] = useState<Recipe>(() =>
    structuredClone(
      state.recipes.find((r) => r.menuId === id) || {
        menuId: id,
        ingredients: [],
      },
    ),
  );
  const edit = (i: number, patch: Partial<Recipe["ingredients"][number]>) =>
    setDraft({
      ...draft,
      ingredients: draft.ingredients.map((r, n) =>
        n === i ? { ...r, ...patch } : r,
      ),
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => change("save_recipe", draft));
      }}
    >
      <div className="recipe-list">
        {draft.ingredients.map((r, i) => (
          <div key={i}>
            <input
              aria-label="Ingredient name"
              required
              maxLength={250}
              placeholder="e.g. Chicken"
              value={r.name}
              onChange={(e) => edit(i, { name: e.target.value })}
            />
            <input
              aria-label="Quantity per serving"
              required
              type="number"
              min="0.0001"
              max="100000"
              step="any"
              value={r.quantity}
              onChange={(e) => edit(i, { quantity: Number(e.target.value) })}
            />
            <select
              aria-label="Unit"
              value={r.unit}
              onChange={(e) => edit(i, { unit: e.target.value })}
            >
              {["kg", "g", "L", "ml", "pcs", "pack"].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
            <button
              className="secondary ops-icon"
              type="button"
              aria-label="Remove ingredient"
              onClick={() =>
                setDraft({
                  ...draft,
                  ingredients: draft.ingredients.filter((_, n) => n !== i),
                })
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <div className="row between wrap top-space">
        <button
          type="button"
          className="secondary"
          disabled={draft.ingredients.length >= 40}
          onClick={() =>
            setDraft({
              ...draft,
              ingredients: [
                ...draft.ingredients,
                { name: "", unit: "g", quantity: 1 },
              ],
            })
          }
        >
          <Plus size={16} /> Add ingredient
        </button>
        <button type="submit" className="primary" disabled={busy}>
          Save recipe <ArrowRight size={16} />
        </button>
      </div>
    </form>
  );
}
