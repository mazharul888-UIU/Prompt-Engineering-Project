"use client";
import { RouteError } from "@/components/ui/route-error";
export default function GroupDealsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <RouteError reset={reset} />; }
