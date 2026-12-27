"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

export function InboxLink() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try { const response = await fetch("/api/chat/unread", { cache: "no-store" }); const data = await response.json() as { count: number }; if (alive) setUnread(data.count); }
      catch { /* Keep the inbox link available if the badge cannot refresh. */ }
    };
    void load();
    const interval = window.setInterval(load, 30000);
    return () => { alive = false; window.clearInterval(interval); };
  }, []);
  return <Link href="/inbox" className="inbox-nav-link" aria-label={unread ? `Inbox, ${unread} unread messages` : "Inbox"}><MessageCircle size={18} aria-hidden="true" /><span className="craft-nav-label">Inbox</span>{unread > 0 && <span className="inbox-unread" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}</Link>;
}
