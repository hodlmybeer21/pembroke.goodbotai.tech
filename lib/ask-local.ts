import {streetKey,streetLabel,streetMatcher,streetOptions} from './street-identity.mjs';
import type { TaxHistoryFile } from "./tax-history-types";

export type Source = { label: string; url: string };
type Answer = { content: string; sources: Source[] };
const gap = (content: string): Answer => ({ content, sources: [] });

export type Discussion = { street: string; day: string; url: string; kind?: string };
const aliases: Record<string, string> = { st: "street", rd: "road", ave: "avenue", ln: "lane", dr: "drive", ct: "court", hwy: "highway" };
export function normalizeStreet(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(word => aliases[word] ?? word).join(" ");
}

export function discussionIndex(
  projects: (Discussion & { title: string; status: string })[],
  meetings: { meeting_date: string; summary: string; url: string }[],
  streets: { street: string }[],
): Discussion[] {
  const records: Discussion[] = projects.map(({ street, day, url, title, status }) => {
    const topic = title.match(/^(Block C replacement|Wetland buffer work|Subdivision|Special use permit|Driveway construction|Major site plan)\b/)?.[0];
    return { street, day, url, kind: topic ? `${topic} · ${status}` : status };
  });
  const options=streetOptions(streets);
  const mentions=streetMatcher(options);
  for (const meeting of meetings) {
    const summary=mentions(meeting.summary);
    for (const street of options) {
      if (!summary.has(streetKey(street))) continue;
      if (records.some(r => r.url === meeting.url && r.street === street)) continue;
      records.push({ street, day: meeting.meeting_date, url: meeting.url, kind: "Meeting mention" });
    }
  }
  return records.filter(r => /^https:\/\/(www\.)?pembroke-nh\.com\//i.test(r.url));
}

export function answerLocal(question: string, history: TaxHistoryFile, records: Discussion[] = []): Answer | null {
  const q = question.toLowerCase();
  const year = Number(q.match(/\b(?:fy\s*)?(20\d\d)\b/)?.[1]);
  const years = [...history.years].sort((a, b) => b.tax_year - a.tax_year);
  if (/\b(tax|taxes|taxation)\b/.test(q) && !/\b(hours|collector|due|pay|exemption|abatement)\b/.test(q)) {
    const published = {tax_year:2026, total_rate:22.74,
      components:{municipal:5.73,county:1.74,local_education:14.23,state_education:1.04},
      rate_source:{url:'https://www.pembroke-nh.com/DocumentCenter/View/4232/2026-Tax-Rate-Breakdown'}};
    const rates = [...years, published].sort((a,b)=>b.tax_year-a.tax_year);
    const row = year ? rates.find(y => y.tax_year === year) : rates[0];
    if (!row?.rate_source.url) return gap("That tax rate is not available in the local reports.");
    const c = row.components;
    const prev = rates.find(y => y.tax_year === row.tax_year - 1);
    const sources = [{ label: `${row.tax_year} rate table`, url: row.rate_source.url }];
    let comparison = "";
    if (prev?.rate_source.url) {
      comparison = ` It was $${prev.total_rate.toFixed(2)} in ${prev.tax_year}.`;
      sources.push({ label: `${prev.tax_year} rate table`, url: prev.rate_source.url });
    }
    return {
      content: `${row.tax_year}: $${row.total_rate.toFixed(2)} per $1,000 of assessed value.${comparison}\n\nTown $${c.municipal.toFixed(2)} · County $${c.county.toFixed(2)} · Local education $${c.local_education.toFixed(2)} · State education $${c.state_education.toFixed(2)}.\n\nA rate change alone cannot explain your bill. Check your assessment and exemptions too. Pembroke revalued property in 2024.`,
      sources,
    };
  }
  if (/\b(budgets?|spend|spends|spending|spent|expenditures|funding|money)\b/.test(q)) {
    const school = /\b(schools?|education|district)\b/.test(q);
    const extra = history.school_budget_extra;
    const rows = school ? [extra.meeting_2026, ...years.map(y => y.school_budget)]
      : [extra.town_2026, ...years.map(y => y.town_budget)];
    const budgets = rows.flatMap(row => {
      if (!row?.url || row.approved_operating_budget_usd == null) return [];
      const label = "fiscal_year" in row ? row.fiscal_year : String(row.year);
      return [{ label, url: row.url, amount: row.approved_operating_budget_usd, year: Number(label.replace("FY", "")) }];
    });
    const current = year ? budgets.find(b => b.year === year) : budgets[0];
    if (!current) return gap("That approved operating budget is not available here. A recommendation is not a vote.");
    const previous = budgets.find(b => b.year === current.year - 1);
    const dollars = (n: number) => "$" + n.toLocaleString("en-US");
    const sources = [{ label: `${current.label} budget record`, url: current.url }];
    let content = `${current.label} ${school ? "school" : "town"} operating budget: ${dollars(current.amount)}.`;
    if (previous) {
      const change = current.amount - previous.amount;
      content += ` ${change >= 0 ? "Up" : "Down"} ${dollars(Math.abs(change))} (${Math.abs(change / previous.amount * 100).toFixed(2)}%) from ${dollars(previous.amount)} in ${previous.label}.`;
      sources.push({ label: `${previous.label} budget record`, url: previous.url });
    } else content += " No prior-year comparison available.";
    content += "\n\nThese are operating budgets, not actual spending. Separate warrant articles are excluded.";
    if (school && sources.some(s => s.label.startsWith("FY2025"))) content += " FY2025 is inferred from the following budget summary.";
    if (school && sources.some(s => s.label.startsWith("FY2026"))) content += " FY2026 uses the meeting minutes because a later packet lists a conflicting figure.";
    if (!school && !year) content += " The 2026 town vote is not verified here.";
    return { content, sources };
  }
  if (/\b(trash|pickup|recycling|plowing|collection|hours)\b/.test(q)) return null;
  const words = ` ${normalizeStreet(q)} `;
  const requested=streetMatcher(records.map(r=>r.street))(q);
  const street = requested.size>0 || /\b(street|road|avenue|lane|drive|court|way|highway|ridge|circle|terrace)\b/.test(words);
  const development = /\b(developments?|construction|subdivisions?|housing|zoning|site plans?|projects?|being built|planning board applications?)\b/.test(q);
  if (street || development) {
    const matches = records.filter(r => (street || r.kind !== "Meeting mention") && (!year || r.day.startsWith(String(year))) &&
      (!street || (r.street && requested.has(streetKey(streetLabel(r.street))))))
      .sort((a, b) => b.day.localeCompare(a.day));
    if (!matches.length) return gap("No matching records in this partial index. Try the full street name or check the meeting archive. Missing records do not rule out a discussion.");
    const sources = matches.slice(0, 5).map(r => ({ label: `${r.day} · ${r.street || "Street not indexed"} · ${r.kind || "Planning record"}`, url: r.url }));
    return { content: `Found ${matches.length} matching entries in the local index. Showing ${sources.length}, newest first. A mention is not proof of approval or construction. Check the linked records for decisions.`, sources };
  }
  return null;
}
