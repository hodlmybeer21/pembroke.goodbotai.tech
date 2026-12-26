const test = require('node:test');
const assert = require('node:assert/strict');
const records = () => require('../../data/development.json');
test('only exact parcel and address matches from the May notice get pins', () => {
  const parcels = require('../../data/parcels.json');
  const pins = records().filter(x => x.lat != null || x.lon != null);
  assert.equal(pins.length, 2);
  for (const x of pins) {
    const matches = parcels.filter(p => p.address === x.address.toUpperCase());
    assert.equal(matches.length, 1);
    const [p] = matches;
    assert.deepEqual([x.parcel,x.lat,x.lon], [p.id,p.lat,p.lon]);
    assert.match(x.hearing, /Agenda\/_05262026-324$/);
  }
  for (const x of records()) {
    assert.match(x.url, /^https:\/\/www\.pembroke-nh\.com\/AgendaCenter\/ViewFile\//);
    assert.equal(x.day, x.history[0].day);
    assert.equal(typeof x.street,'string');
  }
});
test('combines history search, street, status and hearing filters', () => {
  const {filterProjects} = require('./filter.ts');
  const filter = (...args) => filterProjects(records(), ...args);
  assert.equal(filter(' 16 UNITS ', 'High Street', 'Extension requested', true).length,1);
  assert.equal(filter('16 units','Smith Ave.', '',false).length,0);
  assert.equal(filter('', '', 'Motion recorded',true).length,0);
  assert.equal(filter('', '', '',true).length,2);
  assert.equal(filter('25-309', '', '',false).length,1);
});
test('renders project history, source links, map and search before hydration', () => {
  const ts = require('typescript');
  const React = require('react');
  require.extensions['.ts'] = require.extensions['.tsx'] = (mod,file) => mod._compile(ts.transpileModule(
    require('node:fs').readFileSync(file,'utf8'), {compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}
  ).outputText,file);
  const html = require('react-dom/server').renderToStaticMarkup(React.createElement(require('./page.tsx').default));
  assert.ok(html.includes('type="search"') && html.includes('Project map'));
  for (const row of records()) {
    assert.ok(html.includes(row.url) && html.includes(row.title));
    if(row.hearing) assert.ok(html.includes(row.hearing));
    for(const event of row.history) assert.ok(html.includes(event.note));
  }
});
