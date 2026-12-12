"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function TaskThroughput({ data }: { data: { label: string; opened: number; completed: number }[] }) {
  const gradient = useId().replaceAll(":", "");
  return <div className="hbs-chart-canvas" role="img" aria-label="Tasks created and completed per week. Exact figures are available in the data table below.">
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={data} accessibilityLayer margin={{ top: 14, right: 10, left: -24, bottom: 4 }}>
        <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#e3e8e4" stopOpacity={0.18} /><stop offset="100%" stopColor="#e3e8e4" stopOpacity={0.01} /></linearGradient></defs>
        <CartesianGrid vertical={false} stroke="var(--hbs-border)" strokeDasharray="3 5" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--hbs-muted)", fontSize: 11 }} tickMargin={12} minTickGap={20} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--hbs-muted)", fontSize: 11 }} domain={[0, (max: number) => Math.max(4, max)]} />
        <Tooltip contentStyle={{ background: "var(--hbs-paper)", border: "1px solid var(--hbs-border-strong)", borderRadius: 8, color: "var(--hbs-ink)", fontSize: 12 }} labelFormatter={(label) => `Week of ${label}`} />
        <Area type="monotone" name="Created" dataKey="opened" fill="transparent" stroke="#8e9a92" strokeWidth={1.8} strokeDasharray="4 4" isAnimationActive={false} />
        <Area type="monotone" name="Completed" dataKey="completed" fill={`url(#${gradient})`} stroke="#e3e8e4" strokeWidth={2} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  </div>;
}
