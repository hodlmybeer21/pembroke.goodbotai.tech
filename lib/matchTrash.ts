import routes from "../data/trash-routes.json" with { type: "json" };

function normalize(text: string) {
  return text.toLowerCase().replace(/\./g, "").trim().replace(/\s+/g, " ")
    .replace(/^(no|n) /, "north ")
    .replace(/\bst\b/g, "street").replace(/\brd\b/g, "road")
    .replace(/\bave\b/g, "avenue").replace(/\bdr\b/g, "drive")
    .replace(/\bln\b/g, "lane").replace(/\bct\b/g, "court").replace(/\bcir\b/g, "circle");
}

function parse(address: string) {
  const [, number, name] = normalize(address.includes("(") ? address : address.split(",")[0]).match(/^(?:(\d+) )?(.*)$/)!;
  return { number: number ? Number(number) : null, name: normalize(name) };
}

function segment(street: string) {
  const [name, start, end] = normalize(street).split(/ (?:from |\()?(\d+) (?:-|to) (\d+)/);
  return { name: name.split(" (")[0], label: normalize(street), start: Number(start ?? 0), end: Number(end ?? 0) };
}

// The PDF repeats the upper Pembroke Hill segment without its suffix.
const labels = [
  ...Object.entries(routes.by_day).flatMap(([day, streets]) =>
    streets.map(street => ({ street, day, ...segment(street) }))),
  ...routes.no_pickup_streets.map(street => ({ street, day: "No pickup", ...segment(street) })),
];
const rows = labels.filter(row => !row.street.includes("/Upper Half"));

export function trashLookup(address: string) {
  const { number, name } = parse(address);
  const selected = labels.filter(row => row.label === name);
  const exact = selected.length ? selected : rows.filter(row => row.name === name);
  const candidates = exact.length ? exact : rows.filter(row =>
    row.name.replace(/ (street|road|avenue|lane|drive|court|circle)$/, "") === name);
  if (!candidates.length) {
    const hits = !name || /^\d+$/.test(name) ? [] : rows.filter(row => row.name.includes(name))
      .sort((a, b) => a.name.indexOf(name) - b.name.indexOf(name)).slice(0, 8);
    return { hits, day: null, outsideRange: false };
  }
  const matches = candidates.filter(row => number === null || !row.start ||
    (number >= row.start && number <= row.end));
  const first = matches[0];
  const certain = first && first.day !== "No pickup" && matches.every(row =>
    row.day === first.day && (!row.start || number !== null || row.label === name));
  return {
    hits: matches.length ? matches : candidates,
    day: certain ? first.day : null,
    outsideRange: !matches.length,
  };
}

export function matchTrash(address: string): string | null {
  return trashLookup(address).day;
}