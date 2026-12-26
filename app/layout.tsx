// app/layout.tsx — Root layout. Dark navy header with serif wordmark + amber
// accent underline on the active nav link. Body is the warm-stone background
// from the design system.

import type { Metadata } from "next";
import Link from "next/link";
import { ClerkProviderWrapper } from "@/components/ClerkProviderWrapper";
import { NavLink } from "@/components/NavLink";
import { MoreMenu } from "@/components/MoreMenu";
import { NavAuth } from "@/components/NavAuth";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { SnowBanner } from "@/components/SnowBanner";
import { SnowTestMode } from "@/components/SnowTestMode";
import { Wordmark } from "@/components/Wordmark";
import { getActiveSnowNotice } from "@/lib/snow";
import "./globals.css";

export const metadata: Metadata = {
  manifest: '/resident.webmanifest',
  icons: {apple:'/resident-192.png'},
  appleWebApp: {capable:true,title:'My Pembroke'},
  metadataBase: new URL("https://pembroke.goodbotai.tech"),
  title: "Pembroke, NH — town brief",
  description:
    "What Pembroke NH town government is doing — meetings, agendas, decisions. Daily brief for residents.",
  openGraph: {
    title: "Pembroke, NH — town brief",
    description:
      "Pembroke's town government, in plain English. Meetings, agendas, trash day, who to call. Refreshed every hour.",
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "Pembroke, NH" }],
    type: "website",
    siteName: "Pembroke, NH — town brief",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pembroke, NH — town brief",
    description: "Pembroke's town government, in plain English.",
    images: ["/og-default.png"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Snow emergency banner sits above the navy header. The fetch is
  // best-effort — if the iCal feed is slow or down, we render nothing
  // rather than blocking the whole page.
  const snow = await getActiveSnowNotice().catch(() => null);
  return (
    <ClerkProviderWrapper>
      <html lang="en">
        <body className="min-h-screen flex flex-col">
          {snow && <SnowBanner notice={snow} />}
          <SnowTestMode />
          {/* Sitewide disclaimer: this is an independent resident site,
              not the town's. Points at the official site. */}
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 text-xs">
            <div className="max-w-site mx-auto px-4 sm:px-6 py-1.5">
              <strong className="font-semibold">Unofficial:</strong> not
              affiliated with the Town of Pembroke. For official notices, forms
              and payments, use the town&rsquo;s site at{" "}
              <a href="https://www.pembroke-nh.com" className="underline font-medium">
                pembroke-nh.com
              </a>
              .
            </div>
          </div>
          <header className="surface-header sticky top-0 z-10 shadow-[0_1px_0_rgba(0,0,0,0.06)]">
            <div className="max-w-site mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              <Link
                href="/"
                className="font-serif text-xl font-semibold tracking-tight text-white shrink-0 flex items-center gap-2"
              >
                <Wordmark className="w-6 h-6" />
                <span>Pembroke, NH</span>
              </Link>
              <nav className="hidden lg:flex gap-5 text-white items-center text-sm">
                <NavLink href="/decisions">How the town decides</NavLink>
                <NavLink href="/property-values">Sale values</NavLink>
                <NavLink href="/taxes/history">Tax history</NavLink>
                <NavLink href="/calendar">Calendar</NavLink>
                <NavLink href="/agendas">Agendas</NavLink>
                <NavLink href="/search">Search</NavLink>
                <NavLink href="/ask">Ask</NavLink>
                <MoreMenu />
                <span className="border-l border-white/20 pl-3 ml-1">
                  <NavAuth />
                </span>
              </nav>
              {/* Medium screens (sm-lg) — show a trimmed inline nav of
                  the four highest-traffic pages plus a hamburger for the rest. */}
              <nav className="hidden sm:flex lg:hidden gap-4 text-white text-sm items-center">
                <NavLink href="/decisions">Decisions</NavLink>
                <NavLink href="/calendar">Calendar</NavLink>
                <NavLink href="/ask">Ask</NavLink>
                <NavLink href="/trash">Trash</NavLink>
                <MoreMenu />
              </nav>
              {/* Small screens — just the wordmark + account icon.
                  Navigation lives in the sticky bottom nav below. */}
              <div className="flex sm:hidden items-center gap-3 text-white">
                <NavAuth />
              </div>
            </div>
          </header>
          {/* pb-16 on mobile so the sticky bottom nav doesn't cover
              the last paragraph of page content. md:pb-0 because the
              bottom nav is hidden on larger screens. */}
          <main className="flex-1 pb-16 md:pb-0">{children}</main>
          <footer className="border-t border-stone-200 bg-white">
            <div className="max-w-site mx-auto px-4 sm:px-6 py-5 text-xs text-stone-500 flex flex-col sm:flex-row sm:justify-between gap-2">
              <div>
                Built for Pembroke, NH residents · data from{" "}
                <a href="https://www.pembroke-nh.com" className="underline">
                  pembroke-nh.com
                </a>
                {" "}· Unofficial — not affiliated with the Town of Pembroke
              </div>
              <div className="flex items-center gap-4">
                <span>Refreshes hourly</span>
                <Link href="/status" className="underline">Data status</Link>
                <Link href="/privacy" className="underline">Privacy</Link>
              </div>
            </div>
          </footer>
          {/* Sticky mobile bottom nav — hidden on sm+ where the
              desktop nav in the header takes over. */}
          <MobileBottomNav />
        </body>
      </html>
    </ClerkProviderWrapper>
  );
}