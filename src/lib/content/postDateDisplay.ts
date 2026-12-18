import type { BlogPost } from "./blogRepository.ts";

type DateInput = string | Date;

const numericDateFormatters = new Map<string, Intl.DateTimeFormat>();

function parseDate(value: DateInput, field: string): Date {
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`${field} must be a valid date.`);
  }
  return date;
}

function getNumericDateFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = numericDateFormatters.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  });
  numericDateFormatters.set(timeZone, formatter);
  return formatter;
}

function getNumericParts(
  value: DateInput,
  timeZone: string,
): { year: string; month: string; day: string } {
  const date = parseDate(value, "date");
  const parts = getNumericDateFormatter(timeZone).formatToParts(date);
  const values = new Map(parts.map(({ type, value: part }) => [type, part]));
  return {
    year: values.get("year") ?? "",
    month: values.get("month") ?? "",
    day: values.get("day") ?? "",
  };
}

export function formatNumericDate(value: DateInput, timeZone: string): string {
  const { year, month, day } = getNumericParts(value, timeZone);
  return `${year}.${month}.${day}`;
}

export function formatIsoDate(value: DateInput, timeZone: string): string {
  const { year, month, day } = getNumericParts(value, timeZone);
  return `${year}-${month}-${day}`;
}

export function getYearInTimeZone(value: DateInput, timeZone: string): number {
  return Number.parseInt(getNumericParts(value, timeZone).year, 10);
}

export function formatShortDate(value: DateInput, timeZone: string): string {
  const { month, day } = getNumericParts(value, timeZone);
  return `${month}.${day}`;
}

export function getEffectiveDate(post: BlogPost): Date {
  return post.data.modDatetime ?? post.data.pubDatetime;
}

function compareIds(a: BlogPost, b: BlogPost): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function comparePostsByDateDesc(a: BlogPost, b: BlogPost): number {
  return (
    getEffectiveDate(b).getTime() - getEffectiveDate(a).getTime() ||
    compareIds(a, b)
  );
}

export function comparePostsByPubDesc(a: BlogPost, b: BlogPost): number {
  return (
    b.data.pubDatetime.getTime() - a.data.pubDatetime.getTime() ||
    compareIds(a, b)
  );
}

export function comparePostsByPubAsc(a: BlogPost, b: BlogPost): number {
  return (
    a.data.pubDatetime.getTime() - b.data.pubDatetime.getTime() ||
    compareIds(a, b)
  );
}
