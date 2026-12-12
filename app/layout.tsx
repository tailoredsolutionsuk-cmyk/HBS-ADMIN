import { PerformanceTracking } from "./performance-tracking";
import type { Metadata } from "next";
import "./globals.css";
import "./admin/admin.css";
import "./admin/dashboard.css";

export const metadata: Metadata = {
  title: "HBS Admin — Website operations",
  description: "Manage websites, clients, deployments, and connected services from one workspace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}<PerformanceTracking /></body>
    </html>
  );
}

