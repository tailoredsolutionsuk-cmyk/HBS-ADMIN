"use client";

import { useEffect, useState } from "react";

type Booking = { id: string; date: string; time: string; services: string[]; booking_status: string | null; owner_status: string | null; job_status: string | null };
type Result = { bookings: Booking[]; truncated: boolean };

export default function AutoTekBookings() {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/admin/crm/auto-tek-bookings", { cache: "no-store", signal: controller.signal });
        if (response.status === 401 || response.status === 403) return;
        if (!response.ok) throw new Error("Bookings unavailable");
        const data = await response.json() as Result;
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  if (!result && !error) return null;
  return <section className="admin-panel" aria-labelledby="auto-tek-bookings-heading">
    <div className="admin-panel-heading">
      <div><span className="admin-section-kicker">Website booking history · snapshot</span><h3 id="auto-tek-bookings-heading">Auto-Tek bookings</h3></div>
      {result && <span className="admin-client-analytics-count">{result.bookings.length}{result.truncated ? "+" : ""} records</span>}
    </div>
    {error && <p role="status">Booking history is currently unavailable.</p>}
    {result?.bookings.length === 0 && <p>No imported bookings.</p>}
    {result && result.bookings.length > 0 && <details>
      <summary>View booking history</summary>
      <div className="admin-crm-table" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th scope="col">Date</th><th scope="col">UK time</th><th scope="col">Services</th><th scope="col">Website status</th><th scope="col">Owner booking status</th><th scope="col">Job status</th></tr></thead>
          <tbody>{result.bookings.map((b) => {
            const conflict = b.owner_status && b.job_status && b.owner_status !== b.job_status;
            return <tr key={b.id}>
              <td><time dateTime={b.date}>{b.date}</time></td><td>{b.time}</td>
              <td>{b.services.join(", ") || "Not recorded"}</td><td>{b.booking_status || "Not recorded"}</td>
              <td>{b.owner_status || "Not recorded"}</td>
              <td>{b.job_status || "Not recorded"}{conflict && <><br /><strong>Check status</strong></>}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </details>}
  </section>;
}
