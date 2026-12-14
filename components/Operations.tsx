"use client";
import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { money, type Order, type State } from "@/lib/domain";
import { malaysiaDay, isActive } from "@/lib/order-workspace";

const dateKey = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const dateText = (date: string) =>
  new Date(date + "T12:00:00Z").toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
type Props = {
  state: State;
  openOrder: (order: Order) => void;
  openOrders: () => void;
};
export default function Operations({ state, openOrder, openOrders }: Props) {
  const today = malaysiaDay();
  const [month, setMonth] = useState(today.slice(0, 7)),
    [day, setDay] = useState("");
  const [y, m] = month.split("-").map(Number),
    days = new Date(y, m, 0).getDate(),
    offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(dateKey(d.getFullYear(), d.getMonth(), 1).slice(0, 7));
    setDay("");
  };
  const monthOrders = state.orders.filter(
    (o) => o.date.startsWith(month) && o.status !== "Cancelled",
  );
  const visible = monthOrders
    .filter((o) => !day || o.date === day)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const todays = state.orders.filter((o) => o.date === today && isActive(o));
  const upcoming = state.orders.filter((o) => o.date > today && isActive(o));
  const pax = visible.reduce((sum, o) => sum + o.pax, 0);
  return (
    <div className="operations booking-calendar">
      <div className="ops-metrics">
        <div className="panel">
          <small>Today's active bookings</small>
          <strong>{todays.length}</strong>
          <span>
            {todays.reduce((sum, o) => sum + o.pax, 0)} guests to cater for
          </span>
        </div>
        <div className="panel">
          <small>Upcoming bookings</small>
          <strong>{upcoming.length}</strong>
          <span>Includes pending requests</span>
        </div>
        <div className="panel">
          <small>Bookings in selected month</small>
          <strong>{monthOrders.length}</strong>
          <span>
            {monthOrders.reduce((sum, o) => sum + o.pax, 0)} guests · excluding
            cancelled
          </span>
        </div>
      </div>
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
              <span className="ops-weekday" key={x}>
                {x}
              </span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const key = dateKey(y, m - 1, i + 1);
              const orders = monthOrders.filter((o) => o.date === key);
              const guests = orders.reduce((sum, o) => sum + o.pax, 0);
              return (
                <button
                  key={key}
                  className={`ops-day ${key === day ? "active" : ""} ${key === today ? "today" : ""} ${guests >= state.settings.capacity ? "full" : ""}`}
                  aria-label={`${key}, ${orders.length} bookings, ${guests} guests`}
                  aria-pressed={key === day}
                  onClick={() => setDay(key)}
                >
                  <b>{i + 1}</b>
                  {orders.length > 0 && (
                    <span>
                      {orders.length}{" "}
                      {orders.length === 1 ? "booking" : "bookings"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="row between top-space">
            <small className="muted">
              Select a service date to view bookings.
            </small>
            <button
              className="text-button"
              onClick={() => {
                setMonth(today.slice(0, 7));
                setDay(today);
              }}
            >
              Today
            </button>
          </div>
        </section>
        <section className="panel ops-bookings">
          <div className="row between">
            <h3>{day ? dateText(day) : "Monthly bookings"}</h3>
            {day && (
              <button className="text-button" onClick={() => setDay("")}>
                All month
              </button>
            )}
          </div>
          {day && (
            <div className="ops-capacity">
              <div className="row between">
                <small>Daily capacity</small>
                <b>
                  {pax} / {state.settings.capacity} guests
                </b>
              </div>
              <progress max={state.settings.capacity} value={pax} />
            </div>
          )}
          {visible.length > 0 ? (
            <div className="ops-booking-list">
              {visible.map((o) => (
                <button
                  className="ops-booking"
                  key={o.id}
                  onClick={() => openOrder(o)}
                  aria-label={`View order for ${o.name}`}
                >
                  <div>
                    <b>{o.name}</b>
                    <small>
                      {dateText(o.date)} · {o.time} · {o.pax} guests
                    </small>
                    <small>{money(o.total)}</small>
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
    </div>
  );
}
