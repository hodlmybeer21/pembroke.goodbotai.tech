"use client";

import { useRef, useState } from "react";
import {matchTrash} from '@/lib/matchTrash';
import { lookup, neighbors, relevant, taxEstimate, type Home, type Decision } from "@/lib/resident";
import styles from "./Resident.module.css";

type Props = { homes: Home[]; decisions: Decision[]; rates: Record<string, number> };

export function MyPembroke(props: Props) {
  const field = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState("");
  return (
    <section id="my-pembroke" aria-labelledby="my-title" className={styles.dashboard}>
      <svg viewBox="0 0 340 74" aria-hidden="true" className={styles.sky}>
        <circle cx="268" cy="30" r="23" fill="#ffd188" />
        <path fill="#355775" d="M0 39Q44 14 91 36T180 34Q229 12 267 38Q313 22 340 32V65H0Z" />
        <path fill="#648ca4" d="M0 51Q54 34 87 46T170 44Q215 29 252 47Q300 38 340 44V66H0Z" />
        <path fill="#12304a" d="M0 47L16 56L35 48L102 56L178 46L249 56L340 44V70H0Z" />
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
      <p>Check trash day, estimated taxes, nearby sales and town decisions for your street.</p>
      <form autoComplete="off" onSubmit={event => {
        event.preventDefault();
        setAddress(field.current?.value.trim() || "");
      }}>
        <label htmlFor="resident-address">Pembroke street address</label>
        <div className={styles.search}>
          <input ref={field} id="resident-address" required maxLength={120} spellCheck={false}
            placeholder="160 Main St" aria-describedby="local-note" autoComplete="off"
            onChange={() => setAddress("")} />
          <button type="submit">Look up</button>
        </div>
        <small id="local-note">Your search stays on this device. No account needed.</small>
      </form>
      <div aria-live="polite" aria-atomic="true">
        {address && <ResidentResults {...props} address={address} />}
      </div>
      {address && <button className={styles.reset} onClick={() => {
        setAddress("");
        if (field.current) { field.current.value = ""; field.current.focus(); }
      }}>Clear address</button>}
    </section>
  );
}

const dollars = (n: number) => "$" + n.toLocaleString("en-US");

export function ResidentResults({ address, homes, rates, decisions }: Props & { address: string }) {
  const home = lookup(homes, address);
  const day = matchTrash(home?.address ?? address);
  const tax = home && taxEstimate(home.assessed, rates);
  const nearby = home ? neighbors(homes, home) : [];
  const votes = relevant(decisions, home?.address ?? address);
  return (
    <div className={styles.result} id="resident-results">
      {home ? <h3>{home.address}</h3> : <p>No exact assessment found. Only recent sales and matched listings are included. Try the house number and street without a unit.</p>}
      <dl>
        <div><dt>Regular trash day</dt><dd>{day ?? <a href="/trash">Check routes →</a>}</dd></div>
        {tax && <div><dt>Estimated annual tax</dt><dd>{dollars(tax.annual)}</dd></div>}
      </dl>
      {home && !tax && <small>Tax rate unavailable. Assessed value: {dollars(home.assessed)}.</small>}
      {home && tax && <small>{dollars(home.assessed)} assessed × ${tax.rate.toFixed(2)} per $1,000 ({tax.year} rate).
        Before exemptions or credits, not a bill. <a href="/taxes/history">Rate history</a></small>}
      {home && <>
        <h4>Nearby sales</h4>
        {!nearby.length && <small>No qualifying sales within a mile in these records.</small>}
        {nearby.map(sale => <div className={styles.sale} key={sale.address}>
          <div>{sale.address}<small>{sale.date} · ~{sale.miles.toFixed(2)} mi</small></div>
          <strong>{dollars(sale.price)}</strong>
        </div>)}
        <a href="/property-values">Browse all sales →</a>
      </>}
      <h4>Town decisions</h4>
      {!votes.length && <small>No street or household decisions found in this snapshot.</small>}
      {votes.map((vote, i) => <div className={styles.vote} key={i}>
        <small>{vote.streetMatch ? "Mentions your street" : "General interest"} · {vote.date}</small>
        <a href={vote.url ?? "/decisions"}>{vote.issue} · Minutes ↗</a>
      </div>)}
      <a href="/decisions">All decisions →</a>
    </div>
  );
}
