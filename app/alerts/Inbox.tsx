"use client";
import { useEffect, useState } from "react";
import {
  topics,
  digest,
  save,
  restore,
  storageKey,
  type Item,
  type Preferences,
  type Topic,
} from "./feed";

const button =
  "min-h-11 rounded-xl bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 disabled:opacity-50";
const panel =
  "min-w-0 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm";
const textButton = "min-h-11 font-semibold text-teal-800 underline";
const townDay = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/New_York" });

export default function Inbox({
  rows,
  options,
}: {
  rows: Item[];
  options: string[];
}) {
  const [saved, setSaved] = useState<Preferences | null>(null);
  const [selected, setSelected] = useState<Topic[]>([...topics]);
  const [streets, setStreets] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [today, setToday] = useState("");
  const [limit, setLimit] = useState(10);
  const [view, setView] = useState<"matches" | "week" | "unread">("matches");
  function reset(p: Preferences | null) {
    setSaved(p);
    setStreets(p?.streets ?? []);
    setSelected(p?.topics ?? [...topics]);
    setConsent(!!p);
    setError("");
    setMessage("");
    setLimit(10);
    setView("matches");
  }
  useEffect(() => {
    function load() {
      setToday(townDay());
      try {
        reset(restore(window.localStorage));
      } catch {
        reset(null);
        setError(
          "Could not read saved alerts. Check browser storage permissions or delete local alert data.",
        );
      }
    }
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) load();
    }
    load();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function persist(p: Preferences | null, status: string, editing = false) {
    try {
      save(window.localStorage, p, editing ? consent : !!saved);
      if (editing || !p) reset(p);
      else setSaved(p);
      setToday(townDay());
      setError("");
      setMessage(status);
    } catch {
      setMessage("");
      setError(
        `Could not ${p ? "save" : "delete"} alerts. Check browser storage permissions and free space, then retry.`,
      );
    }
  }
  const feed = saved && today ? digest(rows, saved, today) : null;
  const read = new Set(saved?.read);
  return (
    <div className="mt-6 grid items-start gap-5 md:grid-cols-[20rem_1fr]">
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          if (!selected.length || !consent) return;
          persist(
            {
              topics: selected,
              streets,
              checked: saved?.checked ?? "",
              read: saved?.read ?? [],
            },
            "Alerts saved on this browser.",
            true,
          );
        }}
      >
        <fieldset>
          <legend className="mb-2 text-xl font-bold text-teal-950">
            Follow topics
          </legend>
          {topics.map((t) => (
            <label
              key={t}
              className="flex min-h-11 items-center gap-3 border-b border-stone-100"
            >
              <input
                className="h-5 w-5 accent-teal-800"
                type="checkbox"
                checked={selected.includes(t)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, t]
                      : selected.filter((x) => x !== t),
                  )
                }
              />
              {t}
            </label>
          ))}
        </fieldset>
        {!selected.length && <p>Choose at least one topic.</p>}
        <label className="mt-5 block font-semibold" htmlFor="street">
          Streets · optional
        </label>
        <select
          id="street"
          value=""
          className="mt-2 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-2"
          onChange={(e) => {
            if (e.target.value) setStreets([...streets, e.target.value]);
          }}
        >
          <option value="">
            {streets.length ? "Add another street" : "All of Pembroke"}
          </option>
          {options
            .filter((s) => !streets.includes(s))
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </select>
        {streets.map((s) => (
          <button
            type="button"
            className="mr-2 mt-2 min-h-11 rounded-xl bg-teal-50 px-3 text-sm text-teal-900"
            key={s}
            aria-label={`Remove ${s}`}
            onClick={() => setStreets(streets.filter((x) => x !== s))}
          >
            {s} ×
          </button>
        ))}
        <p className="mt-2 text-sm text-stone-600">
          Choose streets to show only records naming one of them. This hides
          townwide items and can miss alternate spellings.
        </p>
        <label className="my-5 flex items-start gap-3 text-sm leading-relaxed">
          <input
            name="consent"
            type="checkbox"
            required
            className="mt-1 h-5 w-5 shrink-0 accent-teal-800"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          I agree to save topics, streets, read IDs and last check in this
          browser’s local storage until deleted. Others using it can see my
          choices.
        </label>
        <button
          className={button + " w-full"}
          disabled={!today || !consent || !selected.length}
        >
          {saved ? "Save changes" : "Turn on local alerts"}
        </button>
        {(saved || error) && (
          <button
            type="button"
            className="mt-2 min-h-11 w-full text-sm font-semibold text-red-800 underline"
            onClick={() =>
              persist(null, "Local alerts turned off and deleted.")
            }
          >
            Turn off &amp; delete local alerts
          </button>
        )}
        {saved && !consent && (
          <p className="text-sm">
            Use delete to withdraw consent and clear existing data.
          </p>
        )}
      </form>
      <section className={panel}>
        <p role="status" className="text-sm text-teal-800">
          {message}
        </p>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-red-50 p-3 text-red-900"
          >
            {error}
          </p>
        )}
        {!saved || !feed ? (
          <>
            <h2 className="font-serif text-2xl text-teal-950">
              Your weekly summary
            </h2>
            <p className="my-3">
              Turn on local alerts to see matching records. No account needed.
            </p>
            <h3 className="mt-6 font-semibold">
              Latest record dates · townwide
            </h3>
            {topics.map((t) => (
              <p
                className="flex flex-wrap justify-between gap-2 border-b py-3 text-sm"
                key={t}
              >
                {t}
                <span>
                  {rows.find((x) => x.topic === t)?.day ?? "No dated records"}
                </span>
              </p>
            ))}
          </>
        ) : (
          <>
            <h2 className="mt-2 font-serif text-3xl text-teal-950">
              Weekly summary
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {feed.start} – {today} · Eastern time
            </p>
            <p className="mt-2 font-medium">
              {saved.streets.join(", ") || "All of Pembroke"}
            </p>
            <dl className="my-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
              {saved.topics.map((t) => (
                <div
                  key={t}
                  className="rounded-xl bg-teal-50 p-3 text-teal-950"
                >
                  <dt className="text-sm">{t}</dt>
                  <dd className="text-2xl font-bold">
                    {feed.week.filter((x) => x.topic === t).length}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-stone-600">
              {saved.checked
                ? `Last check: ${new Date(saved.checked).toLocaleString("en-US", { timeZone: "America/New_York" })} ET.`
                : "First check: all matches start unread."}{" "}
              Mark all read to set your checkpoint, including older and upcoming
              records. New matches can include backfilled records or changed
              filters.
            </p>
            <button
              className={textButton}
              onClick={() =>
                persist(
                  {
                    ...saved,
                    checked: new Date().toISOString(),
                    read: [
                      ...new Set([
                        ...saved.read,
                        ...feed.matches.map((x) => x.id),
                      ]),
                    ],
                  },
                  "All matches marked read.",
                )
              }
            >
              Mark all read
            </button>
            <div className="my-3 flex flex-wrap gap-2">
              {(["matches", "week", "unread"] as const).map((v) => (
                <button
                  key={v}
                  aria-pressed={v === view}
                  className={
                    v === view ? button : "min-h-11 rounded-xl border px-3"
                  }
                  onClick={() => {
                    setView(v);
                    setLimit(10);
                  }}
                >
                  {v === "matches"
                    ? "All"
                    : v === "week"
                      ? "Past 7 days"
                      : saved.checked
                        ? "New since last check"
                        : "Unread"}{" "}
                  · {feed[v].length}
                </button>
              ))}
            </div>
            {!feed[view].length && (
              <p className="py-4">No matching records in this view.</p>
            )}
            {feed[view].slice(0, limit).map((x) => (
              <article key={x.id} className="border-t py-4">
                <p className="text-sm font-semibold text-teal-800">
                  {x.topic} · <time>{x.day}</time>{" "}
                  {x.day > today ? "· Upcoming" : ""}{" "}
                  {!read.has(x.id) ? "· Unread" : ""}
                </p>
                <h3 className="my-1 break-words text-lg font-medium">
                  {x.title}
                </h3>
                {x.street && x.topic === "Developments" && <p>{x.street}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <a
                    className={textButton + " inline-flex items-center"}
                    href={x.url}
                  >
                    {x.topic === "Qualified sales"
                      ? "Property directory"
                      : "View source"}{" "}
                    →
                  </a>
                  {!read.has(x.id) && (
                    <button
                      className={textButton}
                      onClick={() =>
                        persist(
                          { ...saved, read: [...saved.read, x.id] },
                          "Marked read.",
                        )
                      }
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </article>
            ))}
            {feed[view].length > limit && (
              <button className={button} onClick={() => setLimit(limit + 10)}>
                Show more
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
