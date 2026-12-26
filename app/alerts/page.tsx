import {streetOptions} from '../../lib/street-identity.mjs';
import { snapshot } from "./snapshot";
import Inbox from "./Inbox";
import streets from "../../data/streets.json";

export const metadata = { title: "Neighborhood alerts | Pembroke, NH" };
export default function Alerts() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const email =
    key && !key.startsWith("pk_test_local") && !key.includes("local_only");
  return (
    <div className="container-page">
      <header className="rounded-3xl bg-teal-950 p-6 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-teal-200">
          Pembroke, NH · On this device
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          Neighborhood alerts
        </h1>
        <p className="mt-3 max-w-xl text-teal-50">
          Check here for a weekly summary and matching records. No background
          checks, push notifications or email from this page.
        </p>
        {email && (
          <a
            className="mt-3 inline-flex items-center font-semibold text-amber-200 underline"
            href="/settings"
          >
            Separate email settings (sign-in required) →
          </a>
        )}
      </header>
      <Inbox rows={snapshot()} options={streetOptions(streets.streets)} />
      <aside className="mt-6 space-y-3 rounded-2xl bg-stone-100 p-5 text-sm leading-relaxed text-stone-700">
        <h2 className="font-bold">What’s covered</h2>
        <p>
          Dates are record or event dates, not publication dates. Hearings and
          road closures must be named in calendar or archive titles. Development
          records reflect their listed status, not necessarily approval. Sales
          are positive transfers flagged Q in parcel history. Important votes
          are nonprocedural motions with a recorded result.
        </p>
        <p>
          Snapshots can lag or miss notices. An empty week doesn’t mean nothing
          happened. Reload for available updates. Check{" "}
          <a className="underline" href="/status">
            data status
          </a>{" "}
          or confirm with the{" "}
          <a className="underline" href="https://www.pembroke-nh.com/">
            Town of Pembroke
          </a>
          . Not an emergency service.
        </p>
      </aside>
    </div>
  );
}
