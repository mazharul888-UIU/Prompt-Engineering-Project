"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="en"><body style={{ margin: 0, background: "#f8f7f2", color: "#292b22", fontFamily: "Arial, sans-serif" }}><main style={{ maxWidth: 560, margin: "15vh auto", padding: 24 }}><p>CRAFTPOOL</p><h1>This page couldn’t load.</h1><p>Please try again in a moment.</p><button type="button" onClick={reset}>Try again</button></main></body></html>;
}
