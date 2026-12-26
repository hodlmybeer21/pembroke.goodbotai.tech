import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import type { Item, Topic } from "./feed";

type Notice = { title: string; url: string };
type Development = Notice & { day: string; street: string; status: string };
export function snapshot() {
  const load = (file: string) =>
    JSON.parse(
      readFileSync(join(process.cwd(), "data", file + ".json"), "utf8"),
    );
  const rows = new Map<string, Item>();
  function add(
    topic: Topic,
    day: string,
    title: string,
    url: string,
    street = "",
    ref = "",
  ) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      !title ||
      !/^https?:\/\/|^\/(?!\/)/i.test(url)
    )
      return;
    const id = createHash("sha256")
      .update(JSON.stringify([topic, day, title, url, street, ref]))
      .digest("hex")
      .slice(0, 20);
    rows.set(id, { topic, day, title, url, street, id });
  }
  function notice({ title, url }: Notice, day: string) {
    if (/\bhearings?\b/i.test(title)) add("Hearings", day, title, url);
    if (isClosure(title)) add("Road closures", day, title, url);
  }
  const calendar = load("calendar");
  for (const event of [...calendar.meetings, ...calendar.other])
    notice(event, event.date);
  for (const month of load("archive-index").months)
    for (const doc of month.entries) notice(doc, doc.meeting_date);
  for (const motion of load("governance").motions) {
    if (
      motion.procedural === false &&
      ["passed", "failed"].includes(motion.outcome) &&
      motion.subject
    )
      add(
        "Important votes",
        motion.date,
        `${motion.committee} · ${motion.outcome}: ${motion.subject}`,
        motion.url,
      );
  }
  for (const parcel of load("parcels"))
    for (const sale of parcel.history) {
      if (sale.flag === "Q" && Number.isFinite(sale.amount) && sale.amount > 0)
        add(
          "Qualified sales",
          sale.day,
          `${parcel.address} · $${sale.amount.toLocaleString("en-US")}`,
          "/properties",
          parcel.address,
          parcel.id,
        );
    }
  if (existsSync(join(process.cwd(), "data", "development.json"))) {
    for (const d of load("development") as Development[])
      if (d.title)
        add(
          "Developments",
          d.day,
          [d.title, d.status].filter(Boolean).join(" · "),
          d.url,
          d.street || "",
        );
  }
  return [...rows.values()].sort((a, b) => b.day.localeCompare(a.day));
}

export function isClosure(title: string) {
  return (
    /\b(?:road|street|lane|bridge|route|traffic|rd|st|avenue|ave|highway|drive)\b/i.test(
      title,
    ) && /\b(?:closed|closures?|closing)\b/i.test(title)
  );
}
