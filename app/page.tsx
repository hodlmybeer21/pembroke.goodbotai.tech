import { MyPembroke } from "@/components/MyPembroke";
import { ResidentWeek } from "@/components/ResidentWeek";
import { householdDecisions, publicHomes } from "@/lib/resident";
import routes from "@/data/trash-routes.json";
import streets from "@/data/streets.json";
import styles from "@/components/Resident.module.css";
import { fetchAgendaCenter, loadOcrExport, findSummary } from "@/lib/agenda-center";
import { buildBrief } from "@/lib/brief";
import { Brief } from "@/components/Brief";
import { PersonaOnboardingGate } from "@/components/PersonaOnboardingGate";
import Link from "next/link";
import { type ImpactTag } from "@/lib/impact";
import { auth, currentUser } from "@clerk/nextjs/server";
import { findPersona } from "@/lib/categories";
import { getProfile } from "@/lib/db";
import {
  loadCalendarEvents,
  dedupeByDateTitle,
  filterHorizon,
  loadCalendar,
  type LegacyCalendarEvent,
} from "@/lib/town-data";
import { formatEt } from "@/lib/dates";
import { loadGovernanceSummary } from "@/lib/governance";
import { NhTaxHeatMap } from "@/components/NhTaxHeatMap";
import { loadPropertyValues, loadPropertyListings } from "@/lib/property-values";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

export const revalidate = 3600;

export const metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "Pembroke, NH — town brief",
    description:
      "Pembroke's town government, in plain English. Meetings, agendas, trash day, who to call. Check the dates on each source.",
    url: "/",
    siteName: "Pembroke, NH — town brief",
    type: "website",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "Pembroke, NH" }],
  },
};

function readJson<T>(file: string): T | null {
  try {
    const path = join(process.cwd(), "data", file);
    if (!existsSync(path)) return null;
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const events = loadCalendarEvents();
  const [docs, governance, values, trends] = await Promise.all([
    fetchAgendaCenter().catch(() => []),
    Promise.resolve(loadGovernanceSummary()),
    Promise.resolve(loadPropertyValues()),
    Promise.resolve(
      readJson<{ tax_rate_history: Record<string, number>; tax_bill: { median: number | null } }>(
        "property-trends.json"
      )
    ),
  ]);

  const now = new Date();
  const horizonEnd = new Date(now.getTime() + 90 * 24 * 3600 * 1000);
  const dedupedEvents = collapseDayRuns(
    dedupeByDateTitle(filterHorizon(events, now, horizonEnd)),
  );

  const brief = buildBrief(dedupedEvents, docs, { now });

  const items = [...brief.thisWeek, ...brief.later].filter(it => it.when >= now).map((it) => ({
    kind: it.kind,
    committee: it.committee,
    title: it.title,
    when: it.when,
    tags: it.tags,
    url: it.url,
  }));

  const calendar = loadCalendar();
  const ocr = loadOcrExport();
  const listings = loadPropertyListings();
  const homes = publicHomes(values?.sales ?? [], listings?.listings ?? []);
  const decisions = householdDecisions(governance?.motions ?? [], streets.streets);
  const snapshot = (date?: string | null) => formatEt(date, { dateOnly: true }) || "unavailable";
  const median = trends?.tax_bill?.median;

  // Read the user's persona (signed in only) so the impact sections
  // surface in the order that matters most to them.
  //
  // auth() THROWS when Clerk isn't configured or the middleware didn't
  // run, so it has to be guarded - otherwise the whole home page 500s
  // rather than just skipping the signed-in extras.
  let userId: string | null = null;
  try {
    userId = (await auth()).userId;
  } catch {
    userId = null;
  }
  let persona = null;
  let hasPersona = false;
  if (userId) {
    try {
      const user = await currentUser();
      if (user) {
        const profile = await getProfile(userId).catch(() => null);
        if (profile?.persona) {
          const found = findPersona(profile.persona);
          if (found) {
            persona = found;
            hasPersona = true;
          }
        }
      }
    } catch {
      persona = null;
    }
  }
  const tagOrder: ImpactTag[] | undefined = persona?.primaryTags as ImpactTag[] | undefined;

  return (
    <div className={styles.home}>
      <div className={styles.lead}>
        <ResidentWeek calendar={calendar} now={now} />
        <div className={styles.local}>
          <MyPembroke homes={homes} decisions={decisions} rates={{...trends?.tax_rate_history, '2026':22.74}} />
          <details className={styles.sources}>
            <summary>Data coverage &amp; dates</summary>
            <p>Parcel directory: Dec 26, 2026. A parcel can have a street address without a recorded sale or verified assessment. Regular routes can change for holidays.</p>
            <ul>
              <li>AxisGIS sales snapshot: {snapshot(values?.generated_at)}</li>
              <li>Matched listings: {snapshot(listings?.generated_at)}</li>
              <li>Trash routes: {snapshot(routes.generated_at)}</li>
              <li>Minutes through: {governance?.source_span.end || "unavailable"}</li>
            </ul>
            <Link href="/status">View source status →</Link>
          </details>
        </div>
      </div>

      <nav aria-label="Explore Pembroke" className="my-5 grid gap-3 sm:grid-cols-3">
        {[
          ["/development", "Local development", "Explore planning records and hearings"],
          ["/money", "Your tax dollars", "See the breakdown and trace spending votes"],
          ["/alerts", "Neighborhood alerts", "Choose what to follow on this device"]
        ].map(([href,title,description])=><Link prefetch={false} key={href} href={href} className="rounded-xl bg-teal-950 p-4 text-white hover:bg-teal-900 focus-visible:ring-4 focus-visible:ring-amber-400">
          <strong className="block font-serif text-xl text-white">{title} →</strong><span className="text-sm text-teal-100">{description}</span>
        </Link>)}
      </nav>
      <details className="mb-5 rounded-lg border border-stone-200 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Add My Pembroke to your home screen</summary>
        <p className="mt-2">On iPhone, open in Safari and choose Share → Add to Home Screen. On Android, open in Chrome and choose Menu → Add to Home screen or Install app. Internet access is required.</p>
      </details>
      <nav className={styles.services} aria-label="Resident services">
        {[
          ["/trash", "Trash day"], ["/report", "Report an issue"], ["/officials", "Find an official"],
          ["/participate", "Speak at a meeting"], ["/welcome", "Moving here"], ["/schools", "Schools"],
        ].map(([href, title]) => <Link key={href} href={href}>{title}<span aria-hidden="true">→</span></Link>)}
      </nav>

      <section className={styles.records} aria-labelledby="records-heading">
        <h2 id="records-heading">From the town records</h2>
        <div>
          <Link href="/decisions">
            <strong>How the town decides →</strong>
            <p>Trace votes, spending and dissent back to the minutes.</p>
            <small>{governance ? `${governance.totals.motions} motions · ${governance.totals.issues} issues · ${governance.totals.contested} contested votes` : "Decisions unavailable"}</small>
          </Link>
          <Link href="/properties">
            <strong>Property directory →</strong>
            <p>Find a parcel by address or ID and explore its transfer history.</p>
            <small>Interactive map · 2,580 parcels</small>
          </Link>
          <Link href="/property-values">
            <strong>Home sales &amp; assessments →</strong>
            <p>Compare sale prices with town assessments on a map.</p>
            <small>{values ? `${values.sales.length} sales` : "Sales unavailable"}{median ? ` · $${Math.round(median).toLocaleString("en-US")} median estimated tax` : ""}</small>
          </Link>
        </div>
      </section>

      {items.length > 0 && <details className={styles.topics} open={hasPersona}>
        <summary>Upcoming events by topic</summary>
        <Brief items={items} weekEnd={brief.weekEnd} laterCap={brief.laterCap}
          generatedAt={brief.generatedAt} tagOrder={tagOrder} />
      </details>}
      {userId && <PersonaOnboardingGate hasPersona={hasPersona} />}

      {/* ---------------------------------------------------- newest postings */}
      {brief.newDocs.length > 0 && (
        <section className="mt-12 border-t border-stone-200 pt-8">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-sm uppercase tracking-wider text-stone-500">
              Agenda Center documents
            </h2>
            <Link href="/agendas" className="text-xs text-stone-500 underline">
              Every agenda and minute →
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {brief.newDocs.slice(0, 6).map((d, idx) => {
              const summary = findSummary(
                { ...d, docType: d.docType as "Agenda" | "Minutes" } as never,
                ocr,
              );
              return (
                <li key={idx} className="surface p-4">
                  <div className="flex items-baseline gap-2 text-xs text-stone-500">
                    <time>
                      {d.when.toLocaleDateString("en-US", {
                        timeZone: "UTC", year: "numeric", month: "short",
                        day: "numeric",
                      })}
                    </time>
                    <span className="font-medium text-stone-700">{d.committee}</span>
                    <span className="tag-pill ml-auto">{d.docType}</span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-stone-900">
                    {d.title}
                  </div>
                  {summary && (
                    <p className="mt-2 text-xs leading-relaxed text-stone-600">
                      {summary.length > 220
                        ? summary.slice(0, 219).trimEnd() + "…"
                        : summary}
                    </p>
                  )}
                  {d.url && (
                    <a
                      className="mt-2 inline-block text-xs text-brand-700 underline"
                      href={d.url}
                    >
                      Read full document →
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10 border-t border-stone-200 pt-8">
        <h2 className="font-serif text-2xl font-semibold">How Pembroke’s tax rate compares</h2>
        <p className="mb-5 mt-2 text-stone-700">Explore rates per $1,000 of assessed value across New Hampshire, or read{" "}
          <Link className="underline" href="/taxes/history">Pembroke’s tax history</Link>.</p>
        <NhTaxHeatMap />
      </section>
    </div>
  );
}

/**
 * Collapse runs of the same all-day notice on consecutive days (e.g.
 * five "Water Works- Thanksgiving Week- Office Closed" rows, Nov 23-27)
 * into one row titled with the date range.
 */
function collapseDayRuns(events: LegacyCalendarEvent[]): LegacyCalendarEvent[] {
  const DAY = 24 * 3600 * 1000;
  const out: LegacyCalendarEvent[] = [];
  const bySummary = new Map<string, LegacyCalendarEvent[]>();
  for (const e of events) {
    if (!e.isHoliday) {
      out.push(e);
      continue;
    }
    const list = bySummary.get(e.summary) ?? [];
    list.push(e);
    bySummary.set(e.summary, list);
  }
  const fmt = (d: Date, withMonth: boolean) =>
    d.toLocaleDateString("en-US", {
      timeZone: "UTC", // calendar days are anchored at 12:00 UTC
      ...(withMonth ? { month: "short" } : {}),
      day: "numeric",
    });
  for (const list of bySummary.values()) {
    list.sort((a, b) => a.start.getTime() - b.start.getTime());
    let run: LegacyCalendarEvent[] = [];
    const flush = () => {
      if (!run.length) return;
      const first = run[0];
      const last = run[run.length - 1];
      if (run.length === 1) {
        out.push(first);
      } else {
        const sameMonth = first.start.getUTCMonth() === last.start.getUTCMonth();
        const range = `${fmt(first.start, true)}–${fmt(last.start, !sameMonth)}`;
        out.push({ ...first, summary: `${first.summary} (${range})`, end: last.end });
      }
      run = [];
    };
    for (const e of list) {
      const prev = run[run.length - 1];
      if (prev && Math.round((e.start.getTime() - prev.start.getTime()) / DAY) !== 1) flush();
      run.push(e);
    }
    flush();
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}
