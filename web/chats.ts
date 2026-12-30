import type { Summary } from "./api";

export const AGES = ["today", "yesterday", "week", "older"] as const;
export type Age = (typeof AGES)[number];

/** The chats under how long ago something was last said in them, in the order they came. */
export function byAge(chats: readonly Summary[], now: number): Array<{ age: Age; chats: Summary[] }> {
  const before = (days: number) => { const day = new Date(now); day.setHours(0, 0, 0, 0); return day.setDate(day.getDate() - days); };
  const ageOf = ({ changed }: Summary): Age => (changed >= before(0) ? "today" : changed >= before(1) ? "yesterday" : changed >= before(6) ? "week" : "older");
  return AGES.map((age) => ({ age, chats: chats.filter((chat) => ageOf(chat) === age) })).filter((group) => group.chats.length > 0);
}
