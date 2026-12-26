/** What an AI does with files while it answers. */
import type { Did, Language, Said } from "./api";

export type Asks = Extract<Said, { step: "asks" }>;
/** An answer on its way. */
export interface Live { text: string; steps: Did[]; asks: Omit<Asks, "chat"> | null; waiting: boolean }
export const begun: Live = { text: "", steps: [], asks: null, waiting: true };

type Going = Extract<Said, { step: "words" | "did" | "asks" }> extends infer S ? S extends unknown ? Omit<S, "chat"> : never : never;
export function hear(live: Live, said: Going): Live {
  if (said.step === "words") return { ...live, text: live.text + said.text, waiting: false };
  if (said.step === "asks") return { ...live, asks: said, waiting: false };
  return { ...live, steps: [...live.steps, said.did], asks: null, waiting: true };
}

export interface Preview { pc: string | null; path: string; to: string | null; old: string | null; text: string | null }
export function preview(tool: string, args: unknown): Preview {
  const given = (typeof args === "object" && args !== null ? args : {}) as Record<string, unknown>;
  const text = (name: string) => typeof given[name] === "string" ? given[name] : null;
  const to = text("to");
  return {
    pc: text("pc"),
    path: text("path") ?? text("folder") ?? "",
    to: to === null ? null : [text("to_pc"), to].filter(Boolean).join(" "),
    old: tool === "edit_file" ? text("old_text") : null,
    text: tool === "edit_file" ? text("new_text") : tool === "write_file" ? text("text") : tool === "run_command" ? text("command") : null,
  };
}

type Words = Record<Language, Partial<Record<string, string>>>;
const tools: Words = {
  th: { list_pcs: "ดูว่ามีเครื่องไหนบ้าง", list_files: "ดูรายชื่อไฟล์ใน", search_files: "ค้นใน", read_file: "อ่าน", edit_file: "แก้", write_file: "เขียน", make_folder: "สร้างโฟลเดอร์", copy_path: "คัดลอก", move_path: "ย้าย", delete_path: "ลบ", send_path: "ส่งข้ามเครื่อง", run_command: "รันคำสั่งใน" },
  en: { list_pcs: "Look at your PCs", list_files: "List", search_files: "Search", read_file: "Read", edit_file: "Change", write_file: "Write", make_folder: "Make folder", copy_path: "Copy", move_path: "Move", delete_path: "Delete", send_path: "Send to another PC:", run_command: "Run a command in" },
};
const results: Words = {
  th: { refused: "คุณไม่อนุญาต", off: "ปิดไว้ใน NOAH", outside: "อยู่นอกโฟลเดอร์ที่เลือกไว้ใน NOAH", readOnly: "ให้อ่านอย่างเดียว", needsFull: "ต้องเปิดแบบทั้งเครื่องใน NOAH", noCommands: "NOAH ยังไม่ให้รันคำสั่ง", protected: "เป็นไฟล์รหัสหรือกุญแจ", offline: "ติดต่ออีกเครื่องไม่ได้", lost: "การเชื่อมต่อขาด", notFound: "ไม่มีไฟล์นี้", stale: "ไฟล์เปลี่ยนไปแล้ว" },
  en: { refused: "you said no", off: "switched off in NOAH", outside: "outside the folders chosen in NOAH", readOnly: "reading only", needsFull: "needs the whole PC in NOAH", noCommands: "commands are off in NOAH", protected: "passwords or keys", offline: "the other PC could not be reached", lost: "the connection ended", notFound: "not there", stale: "the file had changed" },
};
export const toolText = (language: Language, tool: string) => tools[language][tool] ?? tool;
const nameOf = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;

export function stepText(language: Language, { tool, pc, path, result }: Did): string {
  const where = pc ? (language === "th" ? ` ใน ${pc}` : ` on ${pc}`) : "";
  const what = `${toolText(language, tool)}${path ? ` ${nameOf(path)}` : ""}${where}`;
  if (result === "done") return what;
  return `${what}: ${results[language][result] ?? (language === "th" ? "ไม่สำเร็จ" : "did not work")}`;
}
