"use client";

import Link from "next/link";
import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { joinGroupDealAction } from "@/app/actions/group-deals";
import { dealPriceInCents, discountForParticipants, type GroupDealTier } from "@/lib/group-deals";
import { subscribeToGroupDeal } from "@/lib/group-deal-realtime";

type DealCardData = {
  id: string;
  status: "ACTIVE" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "CANCELLED";
  deadline: string;
  tiers: GroupDealTier[];
  participantCount: number;
  finalParticipantCount: number | null;
  finalDiscountPercent: number | null;
  basePrice: number;
  product: { title: string; slug: string; image: string; seller: string };
  joined: boolean;
  paymentUrl: string | null;
  orderStatus: string | null;
};

function countdown(deadline: number, now: number) {
  const remaining = Math.max(0, deadline - now);
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor(remaining % 86400000 / 3600000);
  const minutes = Math.floor(remaining % 3600000 / 60000);
  const seconds = Math.floor(remaining % 60000 / 1000);
  return days ? `${days}d ${hours}h left` : `${hours}h ${minutes}m ${seconds}s left`;
}

export function DealCard({ deal }: { deal: DealCardData }) {
  const [participantCount, setParticipantCount] = useState(deal.participantCount);
  const [dealStatus, setDealStatus] = useState(deal.status);
  const [finalDiscount, setFinalDiscount] = useState(deal.finalDiscountPercent);
  const [hasJoined, setHasJoined] = useState(deal.joined);
  const [now, setNow] = useState(0);
  const router = useRouter();
  const [state, action, pending] = useActionState(joinGroupDealAction.bind(null, deal.id), {});
  const endAt = new Date(deal.deadline).getTime();
  const discount = dealStatus === "SUCCEEDED" ? finalDiscount ?? 0 : discountForParticipants(deal.tiers, participantCount);
  const currentPrice = dealPriceInCents(deal.basePrice, discount) / 100;
  const nextTier = deal.tiers.find((tier) => tier.buyers > participantCount);
  const progressTarget = nextTier?.buyers ?? deal.tiers.at(-1)?.buyers ?? 1;
  const progress = Math.min(100, participantCount / progressTarget * 100);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (state.success) setHasJoined(true);
  }, [state.success]);

  useEffect(() => {
    const onCount = (data: { participantCount?: number }) => {
      if (typeof data.participantCount === "number") setParticipantCount(data.participantCount);
    };
    const onFinalized = (data: { status?: "SUCCEEDED" | "FAILED"; participantCount?: number; discountPercent?: number }) => {
      if (data.status) setDealStatus(data.status);
      if (typeof data.participantCount === "number") setParticipantCount(data.participantCount);
      if (typeof data.discountPercent === "number") setFinalDiscount(data.discountPercent);
      router.refresh();
    };
    return subscribeToGroupDeal(deal.id, onCount, onFinalized);
  }, [deal.id, router]);

  const closed = dealStatus === "SUCCEEDED" || dealStatus === "FAILED" || dealStatus === "CANCELLED" || (now > 0 && now >= endAt);
  return <article className="group-deal-card">
    <Link href={`/group-deals/${deal.id}`} className="group-deal-image" aria-label={`View ${deal.product.title} group deal`}><Image src={deal.product.image || "/file.svg"} alt={deal.product.title} fill sizes="(max-width: 700px) 100vw, 40vw" unoptimized /></Link>
    <div className="group-deal-copy">
      <p className="store-eyebrow">GROUP BUY · {deal.product.seller}</p>
      <h2><Link href={`/group-deals/${deal.id}`}>{deal.product.title}</Link></h2>
      <div className="group-deal-price"><strong>${currentPrice.toFixed(2)}</strong>{discount > 0 && <><del>${deal.basePrice.toFixed(2)}</del><span>{discount}% off</span></>}</div>
      <div className="group-deal-progress-label"><span>{participantCount} {participantCount === 1 ? "buyer" : "buyers"} joined</span><span>{nextTier ? `${nextTier.buyers} unlocks ${nextTier.discountPercent}% off` : `${deal.tiers.at(-1)?.discountPercent ?? 0}% tier unlocked`}</span></div>
      <div className="group-deal-progress" role="progressbar" aria-valuenow={Math.min(participantCount, progressTarget)} aria-valuemin={0} aria-valuemax={progressTarget}><span style={{ width: `${progress}%` }} /></div>
      <div className="group-deal-bottom"><span className="group-deal-countdown">{dealStatus === "SUCCEEDED" ? "Deal closed · payment due" : dealStatus === "FAILED" ? "Deal ended · minimum not reached" : dealStatus === "PROCESSING" ? "Deal closing · preparing checkout" : closed ? "Deal deadline passed" : now ? countdown(endAt, now) : "Calculating time…"}</span>
        {deal.orderStatus === "PAID" ? <span className="group-deal-joined">Paid</span> : deal.paymentUrl ? <a className="store-button" href={deal.paymentUrl}>Pay ${currentPrice.toFixed(2)}</a> : hasJoined && dealStatus === "ACTIVE" ? <span className="group-deal-joined">You’re in</span> : !closed && dealStatus === "ACTIVE" ? <form action={action}><button className="store-button" disabled={pending || hasJoined}>{pending ? "Joining…" : hasJoined ? "Joined" : "Join this deal"}</button></form> : null}
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">{state.success}</p>}
    </div>
  </article>;
}
