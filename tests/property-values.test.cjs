const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const source = path => readFileSync(require.resolve('../' + path), 'utf8');
const table = source('components/PropertyValueTable.tsx');
const map = source('components/PropertyValueMap.tsx');
const page = source('app/property-values/page.tsx');

test('sale comparisons use amounts, including both ends of ±10%, across summary, filters and pins', () => {
  for (const view of [table, map, page]) {
    assert.ok(!/below_assessment|pct_of_assessed|p\.below/.test(view), 'do not classify using exported flags or rounded percentages');
    assert.ok(view.includes('property-comparison'));
  }
  const { bucket } = require('../lib/property-comparison.ts');
  assert.deepEqual([89999, 90000, 95000, 100000, 110000, 110001].map(price => bucket(price, 100000)),
    ['below', 'near', 'near', 'near', 'near', 'above']);
});
test('date ranges follow the actual deed dates in each scope, not years_shown', () => {
  assert.ok(!page.includes('years_shown'));
  const { saleRange } = require('../lib/property-comparison.ts');
  const sales = ['2026-09-25', '2022-01-03', '2024-03-11'].map(sale_date => ({sale_date}));
  assert.equal(saleRange(sales), 'January 3, 2022 – September 25, 2026');
  assert.equal(saleRange([]), 'No recorded sales');
  assert.ok(page.includes('saleRange(data.sales)') && page.includes('saleRange(market)'));
});
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const comparison = require('../lib/property-comparison.ts');
function component(code, imports) {
  const exports = {};
  const {outputText} = ts.transpileModule(code, {compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
  }});
  new Function('exports', 'require', outputText)(exports, id => imports[id] ?? require(id));
  return exports;
}
const imports = {'@/lib/property-comparison': comparison};
const mapModule = component(map, imports);
const { PropertyValueTable } = component(table, {...imports, './PropertyValueMap': mapModule});
function renderSale(sale) {
  return renderToStaticMarkup(React.createElement(PropertyValueTable, {
    sales: [sale], generatedAt: '2026', sourceUrl: '/', taxRate: 21.84,
  }));
}
const sale = {cama: 'test', address: '338 NO PEMBROKE RD', sale_date: '2026-09-25',
  sale_price: 720000, assessed: 488500, market_sale: true};

test('an above-band price cannot display as exactly +10% after rounding', () => {
  const html = renderSale({...sale, sale_price: 485000, assessed: 440900});
  assert.ok(html.includes('+10.002%'));
  assert.ok(html.includes('More than 10% above assessment') && html.includes('text-green-700'));
});
test('mobile sale cards label comparison cells, expose map action and retain desktop rows', () => {
  const html = renderSale(sale);
  const row = html.match(/<tr [^>]*data-sale-card[^>]*>.*?<\/tr>/s)?.[0];
  assert.ok(row && row.includes('grid') && row.includes('md:table-row'));
  for (const text of ['338 NO PEMBROKE RD', 'Sale price', '$720,000', 'Town assessed', '$488,500',
    'Difference', '+$231,500', 'Est. tax bill', 'Est. value today', 'View on map']) assert.ok(row.includes(text), text);
  assert.ok(!html.includes(' min-w-[780px]'));
});
test('selecting 338 NO PEMBROKE RD measures the revealed map and finishes panning before popup layout', () => {
  assert.ok(map.includes('focusSale(') && table.includes('scrollIntoView'), 'reveal and focus the selected sale');
  const {focusSale} = comparison;
  const calls = [];
  const leaflet = {
    stop() {}, invalidateSize() { calls.push('measure'); }, getZoom() { return 13; },
    setView(point, zoom, options) { calls.push([point, zoom, options.animate]); },
  };
  const point = [43.19073, -71.417616];
  focusSale(leaflet, {openPopup() { calls.push('open'); }}, point);
  assert.deepEqual(calls, ['measure', [point, 16, false], 'open']);
  assert.ok(map.includes('autoPanPadding') && map.includes('ResizeObserver'));
});
