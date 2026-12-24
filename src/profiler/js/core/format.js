// How numbers are written, everywhere: the pages, the text report and the dashboard.
const LOCALE = "en-US";
const cache = new Map();
function nf(digits) {
  if (!cache.has(digits)) cache.set(digits, new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits, minimumFractionDigits: digits }));
  return cache.get(digits);
}
export const isNum = (v) => typeof v === "number" && Number.isFinite(v);
export const NONE = "not recorded";

export function num(v, digits = 0) {
  return isNum(v) ? nf(digits).format(v) : NONE;
}

function auto(v) {
  const a = Math.abs(v);
  return a >= 100 || a === 0 ? 0 : a >= 1 ? 1 : 2;
}

/** 0.37 ms, 3.4 ms, 804 ms, 88.0 s */
export function ms(v) {
  if (!isNum(v)) return NONE;
  if (Math.abs(v) >= 2000) return `${nf(1).format(v / 1000)} s`;
  return `${nf(auto(v)).format(v)} ms`;
}

export function bytes(v) {
  if (!isNum(v)) return NONE;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let x = v;
  while (Math.abs(x) >= 1024 && i < units.length - 1) {
    x /= 1024;
    i++;
  }
  return `${nf(i === 0 ? 0 : auto(x)).format(x)} ${units[i]}`;
}
export const mb = (v) => (isNum(v) ? bytes(v * 1048576) : NONE);

export function pct(fraction, digits) {
  if (!isNum(fraction)) return NONE;
  const v = fraction * 100;
  if (v > 0 && v < 0.01 && digits === undefined) return "<0.01%";
  return `${nf(digits ?? (Math.abs(v) >= 10 || v === 0 ? 1 : 2)).format(v)}%`;
}

export function signed(v, f) {
  if (!isNum(v)) return NONE;
  return v > 0 ? `+${f(v)}` : v < 0 ? `-${f(-v)}` : f(0);
}

export function amount(v, unit) {
  return unit === "bytes" ? bytes(v) : unit === "ms" ? ms(v) : `${num(v)} ${unit}`;
}

export function duration(msValue) {
  if (!isNum(msValue)) return NONE;
  const s = Math.max(0, Math.round(msValue / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${m} min`;
  if (m) return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  return `${s} s`;
}

/** Time since the start of the recording, as 4:07 */
export function clock(msValue) {
  const s = Math.max(0, Math.floor(msValue / 1000));
  const h = Math.floor(s / 3600);
  const mm = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${String(mm).padStart(2, "0")}` : mm}:${String(s % 60).padStart(2, "0")}`;
}

export function utc(at) {
  if (!isNum(at) || Math.abs(at) > 8.64e15) return NONE;
  return `${new Date(at).toISOString().slice(0, 19).replace("T", " ")} UTC`;
}
