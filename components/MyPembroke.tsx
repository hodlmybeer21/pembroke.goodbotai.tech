"use client";

import { useEffect, useRef, useState } from "react";
import {matchTrash} from '@/lib/matchTrash';
import { matches, parcelHomes, neighborhoodWeek, salesStart, neighbors, relevant, taxEstimate, type Home, type Decision } from "@/lib/resident";
import { parcelPreference } from "@/lib/resident-preference";
import parcels from "../data/parcels.json" with { type: "json" };
import calendar from "../data/calendar.json" with { type: "json" };
import styles from "./Resident.module.css";

type Props = { homes: Home[]; decisions: Decision[]; rates: Record<string, number> };

// The reviewed snapshot includes the archived financials already joined by parcel ID.
// The legacy homes prop is a sales subset, never an identity or valuation fallback.
const inventory = parcelHomes(parcels);
const preference = parcelPreference(inventory);
const archiveEnd = parcels.flatMap(p => p.history.map(t => t.day)).sort().pop();

export function MyPembroke(props: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  function choose(id: string) {
    if (field.current) field.current.value = id;
    setAddress(id);
  }
  useEffect(() => {
    const id = preference.read();
    setSaved(id);
    if (id && !field.current?.value) choose(id);
  }, []);
  function remember(id: string) {
    if (!preference.save(id)) return setMessage("This browser couldn’t save the parcel.");
    setSaved(id);
    setMessage("Parcel remembered in this browser.");
  }
  function forget() {
    if (!preference.forget()) return setMessage("Couldn’t remove the parcel. Check browser storage settings.");
    setSaved(null);
    setMessage("Saved parcel removed.");
    setAddress("");
    if (field.current) field.current.value = "";
  }
  return (
    <section id="my-pembroke" aria-labelledby="my-title" className={styles.dashboard}>
      <svg viewBox="0 0 340 74" aria-hidden="true" className={styles.sky}>
        <circle cx="268" cy="30" r="23" fill="#ffd188" />
        <path fill="#367978" d="M0 39Q44 14 91 36T180 34Q229 12 267 38Q313 22 340 32V65H0Z" />
        <path fill="#62a69b" d="M0 51Q54 34 87 46T170 44Q215 29 252 47Q300 38 340 44V66H0Z" />
        <path fill="#073f41" d="M0 47L16 56L35 48L102 56L178 46L249 56L340 44V70H0Z" />
        <g fill="none" stroke="#e5f1f8" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M2 62H338M91 62V43L104 33L117 43V62M117 43H148L138 33H104M148 43V62M99 62V51H107V62M124 50V55M133 50V55M141 50V55" />
          <path d="M169 62V38L184 25L200 38V62M184 25H213L228 38H200M228 38V62M179 29V18L184 4L189 18V25M179 18H189M180 62V49H188V62M208 46V54M217 46V54" />
          <path d="M252 62V50L263 42L274 50V62M263 42H282L293 50H274M293 50V62M261 62V55H265V62M60 69H130M146 69H181M216 69H320" />
          {[24, 44, 65, 157, 239, 309, 325].map((x,i) => <path key={x} transform={`translate(${x} 62) scale(${i % 2 ? 1.1 : .72})`}
            d="M0 0V-36M-6-22L0-36L6-22M-9-13L0-26L9-13M-10-5L0-17L10-5" />)}
        </g>
        <circle cx="184" cy="38" r="3" fill="#ffd188" />
      </svg>
      <h2 id="my-title">My Pembroke</h2>
      <p>Find your parcel, regular pickup day and decisions that mention your street.</p>
      <form autoComplete="off" onSubmit={event => {
        event.preventDefault();
        setAddress(field.current?.value.trim() || "");
      }}>
        <label htmlFor="resident-address">Pembroke street address or parcel ID</label>
        <div className={styles.search}>
          <input ref={field} id="resident-address" required maxLength={120} spellCheck={false}
            placeholder="160 Main St" aria-describedby="local-note" autoComplete="off"
            onChange={() => { setAddress(""); setMessage(""); }} />
          <button type="submit">Look up</button>
        </div>
        <small id="local-note">Your search stays on this device. Nothing is saved unless you choose Remember.</small>
      </form>
      {saved && <div className={styles.saved}>Saved: {saved} <button className={styles.reset} onClick={forget}>Forget parcel</button></div>}
      <span role="status">{message}</span>
      <div aria-live="polite" aria-atomic="true">
        {address && <ResidentResults {...props} address={address} saved={saved} choose={choose} remember={remember} />}
      </div>
      {address && <button className={styles.reset} onClick={() => {
        setAddress(""); setMessage("");
        if (field.current) { field.current.value = ""; field.current.focus(); }
      }}>Clear address</button>}
    </section>
  );
}

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

const shortDate = (iso: string) => new Date(iso + "T12:00Z").toLocaleDateString("en-US", {
  month: "short", day: "numeric", timeZone: "UTC",
});

type ResultProps = Props & {
  address: string; now?: Date; saved?: string | null;
  choose?: (id: string) => void; remember?: (id: string) => void;
};

export function ResidentResults({ address, rates, decisions, now = new Date(), saved, choose, remember }: ResultProps) {
  const candidates = matches(inventory, address);
  const home = candidates.length === 1 ? candidates[0] : null;
  const location = home?.address ?? address;
  const day = matchTrash(location);
  const week = neighborhoodWeek(now, day, calendar);
  const tax = home && taxEstimate(home.assessed, rates);
  const nearby = home ? neighbors(inventory, home) : [];
  const votes = relevant(decisions, location);
  return (
    <div className={styles.result} id="resident-results">
      {home ? <>
        <h3>{home.address || "Location unavailable"}</h3>
        <p>Parcel {home.id} · {home.source === "State" ? "State record" : home.source === "Archive" ? "Town archive" : "Parcel directory"}</p>
        <small>Land use: {home.landUse || "Unavailable"} · Not a zoning designation</small>
        {home.id && saved !== home.id && <div className={styles.consent}>
          <small id="remember-note">Save only the parcel ID in this browser. Anyone using it can see this property on return. {saved && "This replaces your saved parcel."}</small>
          <button aria-describedby="remember-note" onClick={() => remember?.(home.id!)}>Remember this parcel</button>
        </div>}
      </> : candidates.length > 1 ? <>
        <h3>Choose a parcel</h3>
        <p>Multiple records share this location. Check the ID before selecting.</p>
        {candidates.map(h => <button className={styles.choice} key={h.id} onClick={() => choose?.(h.id!)}>{h.address} · {h.id}</button>)}
      </> : <p>No exact assessment or parcel match. Check the full address or padded parcel ID. Street services may still be listed.</p>}

      <div className={styles.brief}>
        <h4>Neighborhood brief · {shortDate(week.start)} – {shortDate(week.end)}</h4>
        <dl><div><dt>Regular trash day</dt><dd>{day ?? <a href="/trash">Check routes →</a>}</dd></div></dl>
        {week.pickup && <small>{shortDate(week.pickup)} on the regular schedule. <a href="/trash">Check holiday changes</a></small>}
        <small>Townwide · Calendar snapshot {calendar.generated_at.slice(0,10)}</small>
        {week.stale ? <p>Calendar may be out of date.</p> : week.items.length ? week.items.map(item =>
          <p key={item.url + item.date}>{shortDate(item.date)}{item.through !== item.date && ` – ${shortDate(item.through)}`} · <a href={item.url}>{item.title}</a></p>
        ) : <p>No service notices listed for these dates.</p>}
        <a href="/alerts">Town alerts →</a>
      </div>

      <h4>Town decisions</h4>
      {!votes.some(v => v.streetMatch) && <small>No matching street mentions in these decisions.</small>}
      {votes.map((vote, i) => <div className={styles.vote} key={i}>
        <small>{vote.streetMatch ? "Mentions your street" : "General interest"} · {vote.date}</small>
        <a href={vote.url ?? "/decisions"}>{vote.issue} · Minutes ↗</a>
      </div>)}
      <a href="/development">Development &amp; planning →</a>
      {home && <>
        <h4>Property taxes</h4>
        {home.assessed ? <>
          <p>{dollars(home.assessed)} archived assessment · Tax year unknown</p>
          {tax ? <>
            <dl><div><dt>Estimated annual tax · hypothetical only</dt><dd>{dollars(tax.annual)}</dd></div></dl>
            <small>Archived value × ${tax.rate.toFixed(2)} per $1,000 ({tax.year} rate). Before exemptions or credits. Not a bill or current estimate. <a href="/taxes/history">Rate history</a></small>
          </> : <small>Tax rate unavailable.</small>}
        </> : <p>Assessment unavailable. We can’t calculate a tax illustration for this parcel.</p>}
        <a href="/money">Town finances →</a>
        <h4>Nearby sales</h4>
        <small>Up to three nearest parcels within one mile. Latest positive qualified sale per parcel, {salesStart} through {archiveEnd}. Approximate straight-line distances, not valuations.</small>
        {!nearby.length && <p>No qualifying sales within a mile in these records.</p>}
        {nearby.map(sale => <div className={styles.sale} key={sale.id}>
          <div>{sale.address || sale.id}<small>{sale.date} · ~{sale.miles.toFixed(2)} mi</small></div>
          <strong>{dollars(sale.price)}</strong>
        </div>)}
        <a href="/properties">Explore properties →</a>
      </>}
    </div>
  );
}
