import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function money(value: number | string | { toString(): string }) {
  const n = typeof value === "number" ? value : Number(value.toString());
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
}

export function todayDate(d = new Date()) {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

export function parseHHMM(hhmm: string, on = new Date()) {
  const [h, m] = hhmm.split(":").map((x) => Number(x));
  const dt = new Date(on);
  dt.setHours(h || 0, m || 0, 0, 0);
  return dt;
}

export function firstName(name: string) {
  return name.split(" ")[0] ?? name;
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export async function sha256(input: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(input).digest("hex");
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}
