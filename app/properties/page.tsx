import Directory from './Directory';
export const metadata = {title:'Property directory | Pembroke, NH'};

export default function Properties() {
  return <div className="container-page space-y-5 text-stone-900">
    <header>
      <p className="font-semibold text-teal-800 text-sm">PEMBROKE, NH · DEC 26, 2026 SNAPSHOT</p>
      <h1 className="font-serif text-4xl font-semibold mt-2">Property directory</h1>
      <p className="mt-2">2,580 parcels · 343 historical assessments · 2,237 missing. No current assessments verified.</p>
      <a className="text-teal-800 underline" href="/property-values">Compare recent home sales →</a>
    </header>
    <Directory/>
    <section className="border-t pt-4 text-sm text-stone-600 space-y-2">
      <h2 className="font-semibold">Sources and limits</h2>
      <p><a className="underline" href="https://www.axisgis.com/PembrokeNH/">Pembroke town archive</a> (Dec 10, 2026): reconstructed records, including transfers through Sep 28, 2026. Assessments have no confirmed tax year. This partial inventory is not the official tax roll.</p>
      <p><a className="underline" href="https://nhgeodata.unh.edu/hosting/rest/services/Hosted/CAD_ParcelMosaic/FeatureServer/3">NH GRANIT / NH DRA</a> (checked Dec 26, 2026): state addresses fill gaps only for a unique parcel ID match. Search by ID for the 43 parcels without an address.</p>
    </section>
  </div>;
}
