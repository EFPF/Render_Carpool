import { addDays, startOfWeek, format, addWeeks } from "date-fns";
import { it } from "date-fns/locale";

export const DAYS_IT = ["Lun", "Mar", "Mer", "Gio", "Ven"];
export const DAYS_FULL_IT = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"];

/** Returns the Monday of the given week offset from today */
export function getWeekMonday(weekOffset: number): Date {
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
  return addWeeks(monday, weekOffset);
}

/** Returns ISO date string for each work day of the week */
export function getWeekDates(weekOffset: number): string[] {
  const monday = getWeekMonday(weekOffset);
  return Array.from({ length: 5 }, (_, i) =>
    format(addDays(monday, i), "yyyy-MM-dd")
  );
}

export function weekLabel(weekOffset: number): string {
  const monday = getWeekMonday(weekOffset);
  const friday = addDays(monday, 4);
  const m = format(monday, "d MMM", { locale: it });
  const f = format(friday, "d MMM yyyy", { locale: it });
  const n = weekOffset === 0 ? "Sett. 1" : weekOffset === 1 ? "Sett. 2" : "Sett. 3";
  return `${n} — ${m} – ${f}`;
}

export function formatDate(iso: string): string {
  return format(new Date(iso + "T00:00:00"), "d MMM yyyy", { locale: it });
}
