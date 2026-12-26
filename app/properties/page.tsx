import Directory from './Directory';
import s from './Atlas.module.css';
export const metadata = {title:'Property directory | Pembroke, NH'};

export default function Properties() {
  return <div className={`container-page ${s.atlas}`}>
    <header className={s.hero}>
      <svg aria-hidden="true" viewBox="0 0 370 220" fill="none" stroke="currentColor">
        {Array.from({length:20},(_,i)=><path key={i} transform={`translate(${i*9} ${i*3})`} d="M30 -80 C185 0 -70 65 85 112 S95 220 53 250"/>)}
        <g transform="translate(290 96)" stroke="#f7d399">
          <circle r="34"/><circle r="39" strokeDasharray="1 4"/><path d="M0 -50V50M-50 0H50M-24 -24L24 24M24 -24L-24 24"/>
          <path fill="#f7d399" d="M0 -44L8 0L0 -6L-8 0Z"/><text y="-56" textAnchor="middle" stroke="none" fill="#f7d399">N</text>
        </g>
      </svg>
      <p>Pembroke, NH · Dec 26, 2026 snapshot</p>
      <h1>Property directory</h1>
      <div className={s.stats}><span><b>2,580</b> parcels</span><span><b>2,547</b> addresses or location labels</span><span><b>343</b> historical assessments</span></div>
    </header>
    <div className={s.notice}>No current assessments verified. <a href="/property-values">Compare recent home sales →</a></div>
    <Directory/>
    <section className={s.sources}>
      <h2 className="font-semibold">Sources and limits</h2>
      <p><a className="underline" href="https://www.axisgis.com/PembrokeNH/">Pembroke town archive</a> (Dec 10, 2026): reconstructed records, including transfers through Sep 28, 2026. Assessments have no confirmed tax year. This partial inventory is not the official tax roll.</p>
      <p><a className="underline" href="https://nhgeodata.unh.edu/hosting/rest/services/Hosted/CAD_ParcelMosaic/FeatureServer/3">NH GRANIT / NH DRA</a> (checked Dec 26, 2026): state records supply land use and fill address gaps by exact parcel ID. For repeated IDs we show a field only when all entries agree. Some locations are road or landmark labels, not numbered homes. The 33 parcels without addresses appear last and are searchable by ID.</p>
    </section>
  </div>;
}