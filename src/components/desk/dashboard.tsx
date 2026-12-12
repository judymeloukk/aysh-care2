"use client";
// Dashboard with aggregated metrics (web capstone: "interactive dashboard displaying aggregated metrics"; FR-072).
// The numbers are aggregated in PostgreSQL (DashboardService); the browser only draws them.
// Chart rules: one measure per chart (no dual axis), one hue per chart, hover tooltips, and a table view.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { date, egp, STATUS_LABEL } from "@/lib/format";
import type { Dashboard as Data, OrderStatus } from "@/lib/types";
import { Loading, StatusBadge } from "@/components/ui/kit";
import { DeskTitle, useDeskBase } from "./shell";

const INK = "#13284a";
const SKY = "#5f8fe0";
const AXIS = { fontSize: 12, fill: "rgba(11,27,51,0.62)" };
const STATUSES: OrderStatus[] = ["PENDING", "AWAITING_RX", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function Dashboard() {
  const base = useDeskBase();
  const [days, setDays] = useState(30);
  const q = useQuery({ queryKey: ["dashboard", days], queryFn: () => api<Data>(`/staff/dashboard?days=${days}`) });
  if (q.isLoading || !q.data) return <Loading />;
  const d = q.data;
  const statusData = STATUSES.map((s) => ({ status: STATUS_LABEL[s], orders: d.counts[s] ?? 0 }));

  return (
    <>
      <DeskTitle title="Dashboard">
        <label className="inline-input">
          <span className="visually-hidden">Time range</span>
          <select className="field__control" value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: "auto" }}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </DeskTitle>

      <div className="stat-grid">
        <Link href={`${base}/orders`} className="stat">
          <span className="stat__label">Orders (all time)</span>
          <span className="stat__value">{d.totals.orders}</span>
        </Link>
        <div className="stat">
          <span className="stat__label">Revenue, last {days} days</span>
          <span className="stat__value">{egp(d.totals.revenue)}</span>
        </div>
        <Link href={`${base}/prescriptions`} className={`stat${d.totals.pendingRx ? " stat--alert" : ""}`}>
          <span className="stat__label">Prescriptions to review</span>
          <span className="stat__value">{d.totals.pendingRx}</span>
        </Link>
        <Link href={`${base}/inventory?low=1`} className={`stat${d.totals.lowStock ? " stat--alert" : ""}`}>
          <span className="stat__label">Low-stock products</span>
          <span className="stat__value">{d.totals.lowStock}</span>
        </Link>
        <div className="stat">
          <span className="stat__label">Customers</span>
          <span className="stat__value">{d.totals.customers}</span>
        </div>
        <div className={`stat${d.totals.expired ? " stat--alert" : ""}`}>
          <span className="stat__label">Expired batches</span>
          <span className="stat__value">{d.totals.expired}</span>
        </div>
      </div>

      <div className="chart-grid">
        <section className="panel chart-card" aria-labelledby="c-orders">
          <h2 id="c-orders">Orders per day</h2>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={d.series} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid vertical={false} stroke="rgba(11,27,51,0.08)" />
                <XAxis dataKey="day" tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "rgba(169,200,255,0.25)" }} labelFormatter={(l) => date(`${l}T12:00:00`)} formatter={(v) => [v, "Orders"]} />
                <Bar dataKey="orders" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details>
            <summary className="t-caption">Show as table</summary>
            <table className="table-plain">
              <thead>
                <tr>
                  <th>Day</th>
                  <th className="num">Orders</th>
                  <th className="num">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {d.series.filter((r) => r.orders).map((r) => (
                  <tr key={r.day}>
                    <td>{date(`${r.day}T12:00:00`)}</td>
                    <td className="num">{r.orders}</td>
                    <td className="num">{egp(r.revenue.toFixed(2))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>

        <section className="panel chart-card" aria-labelledby="c-status">
          <h2 id="c-status">Orders by status</h2>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={statusData} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }}>
                <XAxis type="number" allowDecimals={false} hide />
                <YAxis type="category" dataKey="status" width={150} tick={AXIS} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "rgba(169,200,255,0.25)" }} formatter={(v) => [v, "Orders"]} />
                <Bar dataKey="orders" fill={SKY} radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: "right", fontSize: 12, fill: "#0b1b33" }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel chart-card" aria-labelledby="c-rev">
          <h2 id="c-rev">Revenue per day (EGP, excluding cancelled)</h2>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={d.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="rgba(11,27,51,0.08)" />
                <XAxis dataKey="day" tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} width={56} />
                <Tooltip cursor={{ fill: "rgba(169,200,255,0.25)" }} labelFormatter={(l) => date(`${l}T12:00:00`)} formatter={(v) => [egp(Number(v).toFixed(2)), "Revenue"]} />
                <Bar dataKey="revenue" fill={SKY} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel chart-card" aria-labelledby="c-top">
          <h2 id="c-top">Top products by units, last {days} days</h2>
          {d.topProducts.length ? (
            <ol className="mini-lines">
              {d.topProducts.map((p) => (
                <li key={p.name}>
                  <span>{p.name}</span>
                  <span>
                    {p.units} units · {egp(p.revenue.toFixed(2))}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p>No sales in this period.</p>
          )}
        </section>
      </div>

      <div className="chart-grid">
        <section className="panel" aria-labelledby="recent-h">
          <h2 id="recent-h" className="t-card">
            Latest orders
          </h2>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {d.recent.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`${base}/orders/${o.id}`}>{o.orderNumber}</Link>
                    </td>
                    <td>{o.customer}</td>
                    <td>{date(o.date, true)}</td>
                    <td className="num">{egp(o.total)}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel" aria-labelledby="alerts-h">
          <h2 id="alerts-h" className="t-card">
            Low-stock alerts
          </h2>
          {d.alerts.length ? (
            <ul className="mini-lines">
              {d.alerts.map((a) => (
                <li key={a.id}>
                  <span>{a.name}</span>
                  <span className="avail avail--low">
                    {a.qty} left (reorder at {a.level})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>All products are above their reorder level.</p>
          )}
          <Link href={`${base}/inventory?low=1`} className="link-quiet">
            Open inventory
          </Link>
        </section>
      </div>
    </>
  );
}
