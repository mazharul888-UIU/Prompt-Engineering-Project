"use client";

import Pusher from "pusher-js";

let client: Pusher | undefined;
let subscriptions = 0;

export function subscribeToGroupDeal(dealId: string, onCount: (data: { participantCount?: number }) => void, onFinalized: (data: { status?: "SUCCEEDED" | "FAILED"; participantCount?: number; discountPercent?: number }) => void) {
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  if (!key || !cluster) return () => {};
  client ??= new Pusher(key, { cluster });
  const pusher = client;
  const channelName = `group-deal-${dealId}`;
  const channel = pusher.subscribe(channelName);
  channel.bind("deal-count", onCount);
  channel.bind("deal-finalized", onFinalized);
  const onLinksReady = () => onFinalized({});
  channel.bind("deal-links-progress", onLinksReady);
  subscriptions++;
  return () => {
    channel.unbind("deal-count", onCount);
    channel.unbind("deal-finalized", onFinalized);
    channel.unbind("deal-links-progress", onLinksReady);
    pusher.unsubscribe(channelName);
    subscriptions--;
    if (subscriptions === 0) { pusher.disconnect(); client = undefined; }
  };
}
