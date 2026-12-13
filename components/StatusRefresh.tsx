"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function StatusRefresh() {
  const router = useRouter();
  useEffect(() => {
    function refresh() {
      if (!document.hidden) router.refresh();
    }
    const timer = window.setInterval(refresh, 5 * 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
