import { residentWeek } from "@/lib/resident";
import type { CalendarFile } from "@/lib/town-data";
import { formatEt } from "@/lib/dates";
import styles from "./Resident.module.css";

function day(iso: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(iso + "T12:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...options });
}

export function ResidentWeek({ calendar, now }: { calendar: CalendarFile | null; now: Date }) {
  const { items, start, end } = residentWeek(calendar ? [...calendar.meetings, ...calendar.other] : [], now);
  const serviceChange = (item: typeof items[number]) => /clos(ed|ure)|cancel|delay/i.test(item.title);
  const changes = items.filter(serviceChange);
  const regular = items.filter(item => !serviceChange(item));
  const asOf = formatEt(calendar?.generated_at);
  const stale = calendar && now.getTime() - Date.parse(calendar.generated_at) > 72 * 3600000;
  return (
    <section id="this-week" className={styles.week} aria-labelledby="week-heading">
      <div className={styles.kicker}>
        <span>{day(start)} – {day(end)}, {end.slice(0, 4)}</span>
        <a href="#my-pembroke">My Pembroke ↓</a>
      </div>
      <h1 id="week-heading">Pembroke this week</h1>
      <div className={styles.fresh}>
        {asOf ? <>Town calendar as of <time dateTime={calendar?.generated_at}>{asOf}</time></> : "Calendar snapshot unavailable"}
        {" · "}<a href="/status">Sources</a>
      </div>
      {(stale || !asOf || !items.length) && <p className={styles.notice}>
        {stale ? "This calendar may be out of date." : "No events listed in this snapshot for the next seven days."}{" "}
        <a href={calendar?.source || "https://www.pembroke-nh.com/calendar.aspx"}>Check the town calendar ↗</a>
      </p>}
      {[changes, regular].map((group, i) => group.length > 0 && (
        <div key={i}>
          <h2 className={styles.groupTitle}>{i === 0 ? "Service changes" : "On the calendar"}</h2>
          <ul className={styles.events}>
            {group.map(item => {
              const closure = serviceChange(item);
              return <li key={item.date + item.title + item.time}>
                <a href={item.url || "/calendar"} className={closure ? styles.closure : undefined}>
                  <time dateTime={item.date}>{day(item.date, { weekday: "short" })}<b>{item.date.slice(-2)}</b></time>
                  <div>
                    <strong>{item.title.replace(/- /g, " – ")}</strong>
                    <span>{day(item.date)}{item.through !== item.date && ` – ${day(item.through)}`} · {item.all_day ? "All day" : item.time || "Time not listed"}</span>
                  </div>
                  <span aria-hidden="true">↗</span>
                </a>
              </li>;
            })}
          </ul>
        </div>
      ))}
      <div className={styles.links}><a href="/calendar">Full calendar →</a><a href="/agendas">Agendas &amp; minutes →</a></div>
    </section>
  );
}
