export type Project = {
  title: string; street: string; day: string; status: string; url: string;
  address?: string; parcel?: string; lat?: number; lon?: number; hearing?: string;
  history: {day: string; note: string}[];
};

export function filterProjects(rows: Project[], query: string, street: string, status: string, hearings: boolean) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return rows.filter(p => {
    if ((street && street !== p.street) || (status && status !== p.status) || (hearings && !p.hearing)) return false;
    const text = [p.title,p.street,p.address,p.parcel,p.status,...p.history.flatMap(h => [h.day,h.note])].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
}
