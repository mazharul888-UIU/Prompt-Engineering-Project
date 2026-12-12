"use client";
import { RouteError } from "@/components/ui/route-error";
export default function ProductsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <RouteError reset={reset} />; }
