import { expect, test } from "vitest";
import { grouped, usable } from "./models";
import { words } from "./i18n";

const models = [
  { id: "openrouter/meta/llama", name: "OpenRouter meta/llama" },
  { id: "claude", name: "Claude Code" },
  { id: "claude/haiku", name: "Claude Code Haiku" },
];

test("models are listed under their provider", () => {
  const own = (name: string) => words("en")("own", { name });
  expect(grouped(models, own)).toEqual([
    { provider: "openrouter", name: "OpenRouter meta/llama", models: [models[0]] },
    { provider: "claude", name: "Claude Code", models: [{ id: "claude", name: "As set in Claude Code" }, { id: "claude/haiku", name: "Haiku" }] },
  ]);
});

test("a model that is gone gives way to the first", () => {
  expect(usable(models, "claude/haiku")).toBe("claude/haiku");
  expect(usable(models, "gone")).toBe("openrouter/meta/llama");
  expect(usable([], "claude")).toBeNull();
});
