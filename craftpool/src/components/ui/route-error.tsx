"use client";

export function RouteError({ reset }: { reset: () => void }) {
  return <main className="route-state"><p className="store-eyebrow">A LITTLE HICCUP</p><h1>This page couldn’t load.</h1><p>Please try again. Your saved account and order data are unchanged.</p><button className="store-button" type="button" onClick={reset}>Try again</button></main>;
}
