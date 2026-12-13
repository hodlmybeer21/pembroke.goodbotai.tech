function body(title: string) {
  return title.trim().toLowerCase().replace(/\s+meetings?$/, "")
    .replace(/^select board$/, "board of selectmen")
    .replace(/^planning board (workshop|public hearing)$/, "planning board");
}

export function previousRecord<T extends { committee: string; date: string; url: string | null }>(
  title: string, before: string, records: T[],
): T | null {
  const committee = body(title);
  return records.filter(r => r.url && r.date && r.date < before && body(r.committee) === committee)
    .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}
interface RecordLink {
  committee: string;
  date: string;
  url: string | null;
  doc_type: string;
  summary: string;
}

export function meetingHistory(title: string, before: string, records: RecordLink[]) {
  const latest = (type: string) => previousRecord(title, before, records.filter(r => r.doc_type === type));
  const minutes = latest("Minutes");
  const record = minutes ?? latest("Agenda");
  if (!record?.url) return null;
  return {
    label: minutes ? "Earlier minutes" : "Earlier agenda (not decisions)",
    date: record.date, url: record.url, summary: record.summary,
  };
}
