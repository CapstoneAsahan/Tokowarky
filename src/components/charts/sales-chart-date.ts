import type { SalesGranularity } from "./sales-area-chart";

export function parseSalesChartBucket(
  value: unknown,
  granularity: SalesGranularity
): Date | null {
  if (typeof value !== "string") return null;

  const expectedFormat =
    granularity === "daily" ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}$/;
  if (!expectedFormat.test(value)) return null;

  const dateValue = granularity === "daily" ? value : `${value}-01`;
  const date = new Date(`${dateValue}T12:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;

  const roundTrip =
    granularity === "daily"
      ? date.toISOString().slice(0, 10)
      : date.toISOString().slice(0, 7);
  return roundTrip === value ? date : null;
}

export function formatSalesChartBucket(
  value: string,
  granularity: SalesGranularity
): string {
  const date = parseSalesChartBucket(value, granularity);
  if (!date) return "Tanggal tidak valid";

  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    ...(granularity === "daily"
      ? { day: "numeric", month: "short", year: "numeric" }
      : { month: "long", year: "numeric" }),
  }).format(date);
}

export function formatSalesChartAxisBucket(
  value: string,
  granularity: SalesGranularity
): string {
  const date = parseSalesChartBucket(value, granularity);
  if (!date) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    ...(granularity === "daily" ? { day: "2-digit" } : { month: "short" }),
  }).format(date);
}
