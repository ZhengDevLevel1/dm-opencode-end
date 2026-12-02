const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface DateRangeParams {
  start: string;
  end: string;
}

export function isDateValue(value: string | null | undefined): value is string {
  if (!value || !DATE_VALUE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function readDateRange(params: URLSearchParams): DateRangeParams {
  const rawStart = params.get("start");
  const rawEnd = params.get("end");
  const start = isDateValue(rawStart) ? rawStart : "";
  let end = isDateValue(rawEnd) ? rawEnd : "";
  if (start && end && end < start) end = start;
  return { start, end };
}

export function writeDateRange(
  params: URLSearchParams,
  start: string,
  end: string,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (isDateValue(start)) next.set("start", start);
  else next.delete("start");
  if (isDateValue(end)) next.set("end", end);
  else next.delete("end");
  return next;
}
