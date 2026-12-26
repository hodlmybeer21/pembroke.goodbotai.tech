import routes from '../data/streets.json' with {type:'json'};

// Route collection segments describe pickup schedules, not different streets.
export function streetLabel(label) {
  return label.replace(/\s*\(.*/, '').replace(/^Part of /i,'')
    .replace(/\s+(?:from \d|to Route \d).*/i,'').replace(/^Pembroke Hill \d.*/i,'Pembroke Hill Road')
    .replace(/^No\. Pembroke/i,'North Pembroke').replace(/\.$/,'').trim();
}
const tokens = new Map(Object.entries({ROAD:'RD',STREET:'ST',AVENUE:'AVE',LANE:'LN',DRIVE:'DR',COURT:'CT',HIGHWAY:'HWY',CIRCLE:'CIR',TERRACE:'TER',BOULEVARD:'BLVD',PLACE:'PL',EXT:'EXTENSION','3RD':'THIRD','4TH':'FOURTH','5TH':'FIFTH','6TH':'SIXTH','7TH':'SEVENTH'}));
export function streetKey(text) {
  return text.toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim().split(' ').map(w=>tokens.get(w)??w).join(' ')
    .replace(/\b(?:NO|N) PEMBROKE RD\b/g,'NORTH PEMBROKE RD')
    .replace(/\b(?:ROUTE|RT|RTE) 3\b/g,'PEMBROKE ST').replace(/\b(?:ROUTE|RT|RTE) 4\b/g,'DOVER RD')
    .replace(/\b(?:(?:ROUTE|RT|RTE) 28|SUNCOOK VALLEY HWY)\b/g,'PINEWOOD RD');
}
export function streetOptions(rows) {
  const labels = new Map();
  for (const {street} of rows) {
    const label=streetLabel(street), key=streetKey(label);
    if(key && !labels.has(key)) labels.set(key,label);
  }
  return [...labels.values()].sort();
}
// Only normalized alphanumeric names enter this pattern. Consume the longest name first.
export function streetMatcher(extra=[]) {
  const names=[...new Set([...routes.streets.map(r=>r.street),...extra].map(s=>streetKey(streetLabel(s))).filter(Boolean))];
  const pattern=new RegExp(`\\b(?:${names.sort((a,b)=>b.length-a.length).join('|')})\\b`,'g');
  return text=>new Set(streetKey(text).match(pattern)??[]);
}
