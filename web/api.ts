import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type Language = "th" | "en";
export interface Settings { language: Language; autoUpdate: boolean; instructions: string; model: string | null }
export interface Model { id: string; name: string }
export interface Summary { id: string; title: string; changed: number }
export interface Message { role: "user" | "assistant"; content: string; model?: string; cut?: boolean }
export interface Chat extends Summary { messages: Message[] }
export type Problem = "disk" | "busy" | "open";
export type Trouble = { kind: "away" | "noProvider" | "cut" } | { kind: "provider"; text: string };
export type Said = { chat: string } & ({ step: "words"; text: string } | { step: "done" } | { step: "failed"; trouble: Trouble });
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
  say: (id: string | null, text: string, at: number | null, model: string) => invoke<Chat>("say", { id, text, at, model }),
  again: (id: string, model: string) => invoke<Chat>("again", { id, model }),
  stop: (id: string) => invoke<void>("stop", { id }),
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
