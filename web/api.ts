import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type Language = "th" | "en";
export interface Settings { language: Language; autoUpdate: boolean; instructions: string; model: string | null; files: boolean }
/** `tools` is missing when NOAH is too old to say whether files can be used through it. */
export interface Model { id: string; name: string; tools?: boolean }
export interface Summary { id: string; title: string; changed: number }
export interface Message { role: "user" | "assistant"; content: string; model?: string; cut?: boolean; steps?: Did[] }
/** Something done with a file: `done`, `refused` by the user, or the code NOAH refused it with. */
export interface Did { tool: string; pc?: string; path: string; to?: string; result: string }
export interface Chat extends Summary { messages: Message[] }
export type Problem = "disk" | "busy" | "open";
export type Trouble = { kind: "away" | "noProvider" | "cut" | "noTools" | "rounds" } | { kind: "provider"; text: string };
export type Said = { chat: string } & ({ step: "words"; text: string } | { step: "did"; did: Did } | { step: "asks"; number: number; tool: string; args: unknown; eachTime: boolean } | { step: "done" } | { step: "failed"; trouble: Trouble });
export type SelfUpdate =
  | { step: "idle" | "checking" | "upToDate" }
  | { step: "available" | "ready"; version: string; notes: string }
  | { step: "downloading"; version: string; percent: number }
  | { step: "failed"; reason: "offline" | "signature" | "install" };

export const api = {
  overview: () => invoke<{ settings: Settings; version: string }>("overview"),
  saveSettings: (settings: Settings) => invoke<void>("save_settings", { settings }),
  models: () => invoke<Model[]>("models"),
  list: (search: string) => invoke<Summary[]>("list_chats", { search }),
  read: (id: string) => invoke<Chat | null>("read_chat", { id }),
  say: (id: string | null, text: string, at: number | null, model: string, files: boolean) => invoke<Chat>("say", { id, text, at, model, files }),
  again: (id: string, model: string, files: boolean) => invoke<Chat>("again", { id, model, files }),
  stop: (id: string) => invoke<void>("stop", { id }),
  decide: (id: string, number: number, reply: "once" | "all" | "no") => invoke<void>("decide", { id, number, reply }),
  filesOpen: () => invoke<boolean>("files_open"),
  rename: (id: string, title: string) => invoke<Chat>("rename_chat", { id, title }),
  remove: (id: string) => invoke<void>("remove_chat", { id }),
  openNoah: () => invoke<void>("open_noah"),
  openLink: (url: string) => invoke<void>("open_link", { url }),
  selfUpdate: () => invoke<SelfUpdate>("self_update_state"),
  checkUpdate: () => invoke<void>("self_update_check"),
  installUpdate: () => invoke<void>("self_update_install"),
};
export const onSaid = (run: (said: Said) => void) => listen<Said>("chat://answer", (event) => run(event.payload));
export const onSelfUpdate = (run: (state: SelfUpdate) => void) => listen<SelfUpdate>("noah://self-update", (event) => run(event.payload));
