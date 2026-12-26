import { expect, test } from "vitest";
import { begun, hear, preview, stepText } from "./steps";

test("an answer grows by words, steps and questions", () => {
  let live = begun;
  expect(live.waiting).toBe(true);
  live = hear(live, { step: "words", text: "Hi" });
  expect(live).toMatchObject({ text: "Hi", waiting: false });
  live = hear(live, { step: "asks", number: 4, tool: "edit_file", args: { path: "C:\\a.txt" }, eachTime: false });
  expect(live.asks?.number).toBe(4);
  live = hear(live, { step: "did", did: { tool: "edit_file", path: "C:\\a.txt", result: "done" } });
  expect(live).toMatchObject({ asks: null, waiting: true, steps: [{ result: "done" }] });
});

test("what the user is asked about shows all that will happen", () => {
  const args = { pc: "LAPTOP", path: "C:\\p\\a.txt", hash: "abc", old_text: "one", new_text: "two" };
  expect(preview("edit_file", args)).toEqual({ pc: "LAPTOP", path: "C:\\p\\a.txt", to: null, old: "one", text: "two" });
  expect(preview("run_command", { folder: "C:\\p", command: "del x" })).toEqual({ pc: null, path: "C:\\p", to: null, old: null, text: "del x" });
  expect(preview("send_path", { path: "C:\\a", to_pc: "LAPTOP", to: "D:\\a" }).to).toBe("LAPTOP D:\\a");
  // Nothing an AI makes up may be left out of sight.
  expect(preview("edit_file", null)).toEqual({ pc: null, path: "", to: null, old: null, text: null });
});

test("a step is told in words", () => {
  expect(stepText("en", { tool: "read_file", path: "C:\\p\\a.txt", result: "done" })).toBe("Read a.txt");
  expect(stepText("en", { tool: "edit_file", pc: "LAPTOP", path: "C:\\p\\a.txt", result: "refused" })).toBe("Change a.txt on LAPTOP: you said no");
  expect(stepText("en", { tool: "list_pcs", path: "", result: "done" })).toBe("Look at your PCs");
  expect(stepText("en", { tool: "read_file", path: "x", result: "new_code" })).toBe("Read x: did not work");
});
