"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Status = "connecting" | "live" | "lost";

const LiveContext = createContext<Status>("connecting");

const REFRESH_EVENTS = [
  "new-order",
  "confirmed-order",
  "order-status-update",
  "order-station-status-update",
  "order-cancelled",
  "food-availability-changed",
  "category-availability-changed",
  "printer-status-changed",
  "general-closure",
  "settings-update",
];

/**
 * One SSE subscription for the whole panel (through /api/events). Any change the cash desks,
 * stations or other managers make refreshes the server data of the page in view.
 */
export function LiveEventsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>("connecting");
  const pathRef = useRef(pathname);
  const wasLost = useRef(false);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 350);
    };

    const es = new EventSource("/api/events");
    es.onopen = () => {
      setStatus("live");
      if (wasLost.current) {
        wasLost.current = false;
        refresh();
      }
    };
    es.onerror = () => {
      // EventSource retries by itself; we only reflect the state
      if (es.readyState !== EventSource.OPEN) {
        wasLost.current = true;
        setStatus("lost");
      }
    };
    for (const name of REFRESH_EVENTS) es.addEventListener(name, refresh);

    return () => {
      clearTimeout(timer);
      es.close();
    };
  }, [router]);

  return <LiveContext.Provider value={status}>{children}</LiveContext.Provider>;
}

export function useLiveStatus() {
  return useContext(LiveContext);
}
