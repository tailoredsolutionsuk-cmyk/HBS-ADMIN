import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"section">) { return <section data-slot="card" className={cn("hbs-card", className)} {...props} />; }
export function CardHeader({ className, ...props }: ComponentProps<"div">) { return <div data-slot="card-header" className={cn("hbs-card-header", className)} {...props} />; }
export function CardTitle({ className, ...props }: ComponentProps<"h3">) { return <h3 className={cn("hbs-card-title", className)} {...props} />; }
export function CardDescription({ className, ...props }: ComponentProps<"p">) { return <p className={cn("hbs-card-description", className)} {...props} />; }
export function CardContent({ className, ...props }: ComponentProps<"div">) { return <div className={cn("hbs-card-content", className)} {...props} />; }
