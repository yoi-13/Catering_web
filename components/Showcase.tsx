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
async function preparePhoto(
  file: File,
  connected: boolean,
): Promise<Attachment> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    throw Error("Choose a JPG, PNG or WebP image.");
  if (!file.size || file.size > 15 * 1024 * 1024)
    throw Error("Choose a photo up to 15 MB.");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const scale = Math.min(
      1,
      (connected ? 1600 : 900) / Math.max(bitmap.width, bitmap.height),
    );
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Unable to prepare this photo.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  const name = file.name.slice(0, 200);
  if (!connected) {
    const path = canvas.toDataURL("image/webp", 0.8);
    if (!path.startsWith("data:image/webp;") || path.length > 550000)
      throw Error("Use a smaller photo or a browser with WebP support.");
    return { path, name };
  }
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/webp", 0.89),
  );
  if (!blob || blob.size > 3 * 1024 * 1024)
    throw Error("Choose a smaller image and retry.");
  const body = new FormData();
  body.append("file", blob, name);
  body.append("kind", "gallery");
  const res = await fetch("/api/files", { method: "POST", body });
  const data = await res.json();
  if (!res.ok || !data.path) throw Error(data.error || "Upload failed.");
  const preview = new Image();
  preview.src = photoUrl({ image: data }, true);
  try {
    await preview.decode();
  } catch {
    throw Error(
      "Could not load your uploaded photo from storage. Please retry.",
    );
  }
  return data;
}
export function PhotoPicker({
  value,
  onChange,
  connected,
  onPending,
  onFailed,
}: {
  value: { photo?: string; image?: Attachment; id?: string };
  onChange: (value: { photo: string; image?: Attachment }) => void;
  connected: boolean;
  onPending?: (x: boolean) => void;
  onFailed?: (x: boolean) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const selected = value.photo || "celebration";
  const reset = () => {
    setError("");
    onFailed?.(false);
  };
  return (
    <div className="photo-picker">
      <div className="photo-current">
        <img
          key={photoUrl(value, true)}
          src={photoUrl(value, true)}
          alt="Selected image preview"
        />
        <small>
          {busy
            ? "Preparing photo…"
            : error
              ? "Previous selection"
              : value.image
                ? "Your photo · " + value.image.name
                : "Demo · " + photoNames[selected]}
        </small>
      </div>
      <div>
        <label className="photo-upload">
          <span>
            <UploadCloud size={16} />
            {value.image ? "Replace your photo" : "Upload your own photo"}
          </span>
          <input
            type="file"
            aria-label="Upload your own photo"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              if (!file) return;
              input.value = "";
              setBusy(true);
              onPending?.(true);
              reset();
              try {
                const image = await preparePhoto(file, connected);
                onChange({ photo: selected, image });
              } catch (err) {
                onFailed?.(true);
                setError(
                  err instanceof Error ? err.message : "Photo upload failed.",
                );
              } finally {
                setBusy(false);
                onPending?.(false);
              }
            }}
          />
        </label>
        <small className="muted" role="status">
          {busy
            ? "Uploading and checking your photo…"
            : connected
              ? "JPG, PNG or WebP · up to 15 MB. Save to apply."
              : "Stored in this browser only. Save to apply."}
        </small>
        {error && (
          <div role="alert">
            <p className="form-error">
              {error} Retry or keep the previous selection.
            </p>
            <button type="button" className="secondary" onClick={reset}>
              Keep previous selection
            </button>
          </div>
        )}
        {value.image ? (
          <button
            className="text-button"
            disabled={busy}
            type="button"
            onClick={() => {
              reset();
              onChange({ photo: selected, image: undefined });
            }}
          >
            Use a demo photo instead
          </button>
        ) : (
          <label className="demo-choice">
            Or select a demo photo
            <select
              value={selected}
              disabled={busy}
              onChange={(e) => {
                reset();
                onChange({ photo: e.target.value, image: undefined });
              }}
            >
              {demoPhotos.map((p) => (
                <option value={p} key={p}>
                  {photoNames[p]}
                </option>
              ))}
            </select>
          </label>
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
