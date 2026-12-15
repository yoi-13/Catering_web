"use client";
import { useState, type FormEvent } from "react";
import {
  CalendarDays,
  MapPin,
  Users,
  Plus,
  Pencil,
  ArrowRight,
  Image as ImageIcon,
  UploadCloud,
} from "lucide-react";
import {
  demoPhotos,
  photoUrl,
  type Attachment,
  type ShowcaseEvent,
} from "@/lib/domain";
const photoNames: Record<string, string> = {
  "kampung-feast": "Kampung feast",
  "ayam-percik": "Ayam percik rice bowl",
  "sayur-lodeh": "Sayur lodeh",
  kuih: "Assorted kuih",
  limau: "Iced limau kasturi",
  celebration: "Malaysian buffet spread",
  wedding: "Wedding reception",
  corporate: "Corporate luncheon",
  raya: "Hari Raya open house",
};
export function PhotoPicker({
  value,
  onChange,
  connected,
  onPending,
}: {
  value: { photo?: string; image?: Attachment; id?: string };
  onChange: (value: { photo: string; image?: Attachment }) => void;
  connected: boolean;
  onPending?: (x: boolean) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const selected = value.photo || "celebration";
  return (
    <div className="photo-picker">
      <img src={photoUrl(value, true)} alt="Selected image preview" />
      <div>
        <label>
          Photo from demo collection
          <select
            value={selected}
            onChange={(e) =>
              onChange({ photo: e.target.value, image: undefined })
            }
          >
            {demoPhotos.map((p) => (
              <option value={p} key={p}>
                {photoNames[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="photo-upload">
          <span>
            <UploadCloud size={16} /> Upload your own photo
          </span>
          <input
            type="file"
            aria-label="Upload your own photo"
            accept="image/png,image/jpeg,image/webp"
            disabled={!connected || busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              onPending?.(true);
              setError("");
              try {
                if (file.size > 3 * 1024 * 1024)
                  throw Error("Maximum photo size is 3 MB.");
                const body = new FormData();
                body.append("file", file);
                body.append("kind", "gallery");
                const r = await fetch("/api/files", { method: "POST", body });
                const data = await r.json();
                if (!r.ok) throw Error(data.error);
                onChange({ photo: selected, image: data });
              } catch (error) {
                setError(
                  error instanceof Error ? error.message : "Upload failed.",
                );
              } finally {
                setBusy(false);
                onPending?.(false);
              }
            }}
          />
        </label>
        <small className="muted">
          {busy
            ? "Uploading photo…"
            : connected
              ? "JPG, PNG or WebP, up to 3 MB."
              : "Custom uploads require a connected workspace."}
        </small>
        {value.image && (
          <button
            type="button"
            className="text-button"
            onClick={() => onChange({ photo: selected, image: undefined })}
          >
            Use demo photo instead
          </button>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
export function EventCard({
  event,
  admin = false,
  onEdit,
}: {
  event: ShowcaseEvent;
  admin?: boolean;
  onEdit?: () => void;
}) {
  return (
    <article className="showcase-card">
      <div className="showcase-photo">
        <img
          src={photoUrl(event, admin)}
          alt={`${event.category} catering setup${event.illustrative ? " (illustrative)" : ""}`}
          loading="lazy"
          decoding="async"
        />
        <span className="photo-tag">{event.category}</span>
      </div>
      <div className="showcase-copy">
        <div className="event-meta">
          <span>
            <MapPin size={14} />
            {event.location}
          </span>
          <span>
            <Users size={14} />
            {event.guests.toLocaleString()} guests
          </span>
        </div>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        {event.illustrative && (
          <small className="illustrative-label">Illustrative demo event</small>
        )}
        {admin && (
          <div className="row between top-space">
            <span
              className={"badge " + (event.active ? "confirmed" : "cancelled")}
            >
              {event.active ? "Published" : "Hidden"}
            </span>
            <button className="secondary" onClick={onEdit}>
              <Pencil size={15} /> Edit event
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
export function EventShowcase({
  events,
  go,
  compact = false,
}: {
  events: ShowcaseEvent[];
  go: (value: string) => void;
  compact?: boolean;
}) {
  const visible = events.filter((e) => e.active);
  return (
    <section
      className={"showcase-section " + (compact ? "compact-showcase" : "")}
    >
      <div className="section-heading">
        <div>
          <h2>
            {compact ? "Catering for every occasion" : "Catering showcase"}
          </h2>
          <p className="muted">
            {compact
              ? "Food service for wedding receptions, corporate functions and open houses."
              : "Discover examples of our food service for celebrations and large gatherings."}
          </p>
        </div>
        {compact && (
          <button className="secondary" onClick={() => go("events")}>
            View showcase <ArrowRight size={16} />
          </button>
        )}
      </div>
      {visible.some((e) => e.illustrative) && (
        <p className="showcase-note">
          Demo portfolio — generated event photographs represent example setups,
          not verified past bookings.
        </p>
      )}
      <div className="showcase-grid">
        {visible.slice(0, compact ? 3 : undefined).map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
      {!visible.length && (
        <div className="panel empty">
          <ImageIcon />
          <h3>No events published yet</h3>
          <p>Browse our dishes for your occasion.</p>
        </div>
      )}
      {!compact && (
        <div className="showcase-cta">
          <div>
            <h2>Choose food for your gathering</h2>
            <p>Select your dishes and order the quantities you need.</p>
          </div>
          <button className="primary" onClick={() => go("shop")}>
            Explore menu <ArrowRight size={17} />
          </button>
        </div>
      )}
    </section>
  );
}
export function ShowcaseManager({
  events,
  connected,
  busy,
  change,
  run,
}: {
  events: ShowcaseEvent[];
  connected: boolean;
  busy: boolean;
  change: (action: string, data: unknown) => Promise<void>;
  run: (work: () => Promise<void>) => Promise<void>;
}) {
  const [edit, setEdit] = useState<ShowcaseEvent | null>(null),
    [uploading, setUploading] = useState(false);
  const create = () =>
    setEdit({
      id: crypto.randomUUID(),
      title: "",
      category: "Wedding",
      location: "",
      guests: 100,
      description: "",
      photo: "wedding",
      active: true,
      illustrative: true,
    });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit || uploading) return;
    const f = new FormData(e.currentTarget);
    const data = {
      ...edit,
      title: String(f.get("title")),
      category: String(f.get("category")),
      location: String(f.get("location")),
      guests: Number(f.get("guests")),
      description: String(f.get("description")),
      active: f.get("active") === "on",
      illustrative: !edit.image || f.get("illustrative") === "on",
    };
    run(async () => {
      await change("showcase", data);
      setEdit(null);
    });
  }
  return (
    <>
      <div className="showcase-manager-bar">
        <div>
          <b>{events.filter((e) => e.active).length} published</b>
          <span className="muted">
            {" "}
            · {events.filter((e) => !e.active).length} hidden
          </span>
        </div>
        <button
          className="primary"
          onClick={create}
          disabled={busy || uploading}
        >
          <Plus size={18} /> Add event
        </button>
      </div>
      {edit && (
        <form
          key={edit.id}
          className="panel editor showcase-editor"
          onSubmit={submit}
        >
          <div className="panel-heading">
            <h3>
              {events.some((e) => e.id === edit.id)
                ? "Edit showcase event"
                : "Add showcase event"}
            </h3>
            <button
              type="button"
              className="secondary"
              onClick={() => setEdit(null)}
              disabled={uploading}
            >
              Cancel
            </button>
          </div>
          <div className="two-col">
            <label>
              Event title
              <input
                name="title"
                required
                maxLength={250}
                defaultValue={edit.title}
              />
            </label>
            <label>
              Event type
              <select name="category" defaultValue={edit.category}>
                {[
                  "Wedding",
                  "Corporate",
                  "Open house",
                  "Private event",
                  "Community event",
                  "Other",
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Location
              <input name="location" required defaultValue={edit.location} />
            </label>
            <label>
              Number of guests
              <input
                name="guests"
                type="number"
                min="1"
                max="100000"
                required
                defaultValue={edit.guests}
              />
            </label>
          </div>
          <label>
            Description
            <textarea
              name="description"
              required
              maxLength={1000}
              defaultValue={edit.description}
            />
          </label>
          <PhotoPicker
            connected={connected}
            value={edit}
            onPending={setUploading}
            onChange={(p) =>
              setEdit((old) => (old?.id === edit.id ? { ...old, ...p } : old))
            }
          />
          <div className="row wrap top-space">
            <label className="checkbox">
              <input
                name="active"
                type="checkbox"
                defaultChecked={edit.active}
              />{" "}
              Show on public website
            </label>
            <label className="checkbox">
              <input
                name="illustrative"
                type="checkbox"
                key={String(!edit.image)}
                disabled={!edit.image}
                defaultChecked={!edit.image || edit.illustrative}
              />{" "}
              Illustrative demo event
            </label>
            <button className="primary" disabled={busy || uploading}>
              Save event
            </button>
          </div>
        </form>
      )}
      <div className="showcase-grid">
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            admin
            onEdit={() => {
              setEdit({ ...event });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ))}
      </div>
    </>
  );
}
