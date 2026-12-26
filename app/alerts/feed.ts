export const topics = [
  "Hearings",
  "Road closures",
  "Developments",
  "Qualified sales",
  "Important votes",
] as const;
export type Topic = (typeof topics)[number];
export type Item = {
  topic: Topic;
  day: string;
  title: string;
  url: string;
  street: string;
  id: string;
};
export type Preferences = {
  topics: Topic[];
  streets: string[];
  read: string[];
  checked: string;
};
import {streetKey,streetLabel,streetMatcher} from '../../lib/street-identity.mjs';
const mentions=streetMatcher();
export function digest(rows: Item[], prefs: Preferences, today: string) {
  const start = new Date(Date.parse(today) - 6 * 86400000)
    .toISOString()
    .slice(0, 10);
  const streets = prefs.streets.map(s=>streetKey(streetLabel(s)));
  const read = new Set(prefs.read);
  const matches = rows.filter(
    (x) =>
      prefs.topics.includes(x.topic) &&
      (!streets.length ||
        streets.some((s) => mentions(x.street || x.title).has(s))),
  );
  return {
    start,
    matches,
    week: matches.filter((x) => x.day >= start && x.day <= today),
    unread: matches.filter((x) => !read.has(x.id)),
  };
}

export const storageKey = "pembroke.alerts.v1";
export function save(
  store: Storage,
  prefs: Preferences | null,
  consent: boolean,
) {
  if (!prefs) return store.removeItem(storageKey);
  if (!consent) throw Error("Consent required");
  store.setItem(storageKey, JSON.stringify(prefs));
}
export function restore(store: Storage): Preferences | null {
  const raw = store.getItem(storageKey);
  if (raw === null) return null;
  const p = JSON.parse(raw);
  if (
    !p ||
    ![p.streets, p.read, p.topics].every(
      (a) => Array.isArray(a) && a.every((x) => typeof x === "string"),
    ) ||
    !p.topics.length ||
    !p.topics.every((t: Topic) => topics.includes(t)) ||
    typeof p.checked !== "string" ||
    (p.checked && !Number.isFinite(Date.parse(p.checked)))
  )
    throw Error("Invalid saved alerts");
  return p;
}
