"use client";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
export function Progress({ className, value = 0, ...props }: ComponentProps<typeof ProgressPrimitive.Root>) {
  const percent = Math.max(0, Math.min(100, value ?? 0));
  return <ProgressPrimitive.Root className={cn("hbs-progress", className)} value={percent} {...props}><ProgressPrimitive.Indicator className="hbs-progress-indicator" style={{ transform: `translateX(-${100 - percent}%)` }} /></ProgressPrimitive.Root>;
}
