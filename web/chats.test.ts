import { expect, test } from "vitest";
import { byAge } from "./chats";

test("chats are put under the day they were last used, and a day without any is left out", () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const chats = [at(30, 0), at(29, 23), at(29, 1), at(24, 0), at(23, 23)].map((changed, i) => ({ id: String(i), title: "", changed }));
  const groups = (now: number) => byAge(chats, now).map(({ age, chats }) => [age, chats.map(({ id }) => id).join("")]);
  expect(groups(at(30, 9))).toEqual([["today", "0"], ["yesterday", "12"], ["week", "3"], ["older", "4"]]);
  expect(groups(at(31, 0))).toEqual([["yesterday", "0"], ["week", "12"], ["older", "34"]]);
  expect(byAge([], at(30, 9))).toEqual([]);
});
