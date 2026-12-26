import type { Language, Problem, Trouble } from "./api";

const th = {
  new: "แชตใหม่", search: "ค้นในแชต", none: "ไม่เจอแชตที่มีคำนี้", empty: "แชตที่คุยไว้จะอยู่ตรงนี้", settings: "ตั้งค่า",
  ask: "อยากถามอะไร", askHint: "ถาม AI ตัวไหนก็ได้ที่เชื่อมไว้ใน NOAH เปลี่ยนโมเดลระหว่างคุยได้", "start.short": "ช่วยสรุปข้อความนี้ให้สั้นลง:", "start.mail": "ช่วยเขียนอีเมลสุภาพเรื่อง", "start.plain": "ช่วยอธิบายแบบเข้าใจง่ายว่า", write: "พิมพ์ข้อความ", writeHint: "Enter ส่ง Shift+Enter ขึ้นบรรทัดใหม่",
  send: "ส่ง", stop: "หยุดตอบ", model: "โมเดล", own: "ตามที่ตั้งไว้ใน {name}", thinking: "กำลังคิด",
  copy: "คัดลอก", copied: "คัดลอกแล้ว", again: "ตอบใหม่", edit: "แก้ข้อความ", editing: "กำลังแก้ข้อความเดิม ข้อความหลังจากนั้นจะหายไปเมื่อส่ง", cancel: "ยกเลิก", dismiss: "ปิดคำเตือนนี้", cut: "คำตอบไม่จบ", unanswered: "ยังไม่มีคำตอบ",
  files: "ใช้ไฟล์", filesOn: "{name} อ่านไฟล์ที่ NOAH เปิดให้ได้ เนื้อหาจะถูกส่งไปหาผู้ให้บริการนั้น ก่อนแก้อะไรจะถามคุณ",
  filesShut: "NOAH ยังไม่ให้ AI ใช้ไฟล์ เปิดในหน้า ให้ AI ใช้ไฟล์", filesOld: "ต้องอัปเดต NOAH เป็น 0.9 ก่อน จึงจะใช้ไฟล์ได้", filesCli: "{name} ใช้ไฟล์จากในแชตนี้ไม่ได้ เปิดหน้าต่าง CLI ของมันแล้วใช้ในนั้น หรือเลือก AI แบบ API",
  allow: "อนุญาต", allowAll: "อนุญาตทั้งหมดในคำตอบนี้", refuse: "ไม่อนุญาต", onPc: "ในเครื่อง {pc}", onThisPc: "ในเครื่องนี้", goesTo: "ไปที่ {to}", oldText: "ข้อความเดิม", newText: "ข้อความใหม่", command: "คำสั่ง", nothing: "(ว่าง)", commandHint: "คำสั่งเข้าถึงไฟล์นอกโฟลเดอร์ที่เลือกได้ และย้อนกลับไม่ได้",
  rename: "เปลี่ยนชื่อ", title: "ชื่อแชต", save: "บันทึก", remove: "ลบแชต", removeAsk: "ลบแชตนี้ถาวรไหม เอากลับมาไม่ได้",
  noModel: "ยังไม่ได้เชื่อม AI", noModelHint: "เชื่อมในตั้งค่าของ NOAH ใช้บัญชี Claude Code, Codex หรือ Antigravity CLI ที่มีอยู่ หรือใส่คีย์ API ก็ได้",
  away: "ต้องเปิด NOAH ก่อน", awayHint: "Chat ใช้ AI ที่เชื่อมไว้ใน NOAH เปิดแล้วหน้านี้จะพร้อมเอง", openNoah: "เปิด NOAH",
  instructions: "คำสั่งประจำ", instructionsHint: "AI จะได้รับข้อความนี้ก่อนทุกแชต เช่น ให้ตอบสั้น หรือบอกว่าคุณทำงานอะไร",
  language: "ภาษา", autoUpdate: "อัปเดตอัตโนมัติ", back: "กลับไปที่แชต",
  privacy: "แชตเก็บเป็นไฟล์ในเครื่องนี้เท่านั้น ข้อความจะส่งไปหา AI ที่คุณเลือก",
  version: "เวอร์ชัน {version}", check: "ตรวจอัปเดต", update: "อัปเดตเป็น {version}",
  "self.idle": "", "self.checking": "กำลังตรวจ", "self.upToDate": "ล่าสุดแล้ว", "self.downloading": "กำลังโหลด {percent}%",
  "self.offline": "ตรวจไม่ได้ เช็กอินเทอร์เน็ต", "self.signature": "ไม่ได้ติดตั้ง ลายเซ็นของไฟล์ไม่ถูกต้อง", "self.install": "เปิดตัวติดตั้งไม่ได้ ลองใหม่",
};
export type Key = keyof typeof th;
const en: Record<Key, string> = {
  new: "New chat", search: "Search chats", none: "No chat has these words.", empty: "Your chats will be here.", settings: "Settings",
  ask: "What would you like to ask?", askHint: "Ask any AI connected in NOAH. You can switch models as you go.", "start.short": "Make this text shorter:", "start.mail": "Write a polite e-mail about", "start.plain": "Explain in plain words", write: "Write a message", writeHint: "Enter sends, Shift+Enter starts a new line",
  send: "Send", stop: "Stop", model: "Model", own: "As set in {name}", thinking: "Thinking",
  copy: "Copy", copied: "Copied", again: "Answer again", edit: "Edit message", editing: "You are changing an earlier message. What came after it goes away when you send.", cancel: "Cancel", dismiss: "Close this warning", cut: "Unfinished", unanswered: "No answer yet",
  files: "Use files", filesOn: "{name} can read the files NOAH opens to it, and what it reads goes to that provider. You are asked before anything changes.",
  filesShut: "NOAH lets no AI use files yet. Open its page Files for AI.", filesOld: "Update NOAH to 0.9 to use files.", filesCli: "{name} cannot use files from this chat. Use them in its own CLI window, or choose an API.",
  allow: "Allow", allowAll: "Allow all in this answer", refuse: "Do not allow", onPc: "On {pc}", onThisPc: "On this PC", goesTo: "to {to}", oldText: "Old text", newText: "New text", command: "Command", nothing: "(empty)", commandHint: "Commands reach files outside the chosen folders, and cannot be undone.",
  rename: "Rename", title: "Chat name", save: "Save", remove: "Delete chat", removeAsk: "Delete this chat for good? It cannot be brought back.",
  noModel: "No AI is connected yet", noModelHint: "Connect one in NOAH's settings: your Claude Code, Codex or Antigravity CLI account, or an API key.",
  away: "Open NOAH first", awayHint: "Chat uses the AI you connected in NOAH. This page gets ready by itself once NOAH is open.", openNoah: "Open NOAH",
  instructions: "Standing instructions", instructionsHint: "The AI gets this before every chat: to answer briefly, for example, or what you work on.",
  language: "Language", autoUpdate: "Update automatically", back: "Back to the chat",
  privacy: "Chats are kept as files on this PC only. Your messages go to the AI you choose.",
  version: "Version {version}", check: "Check for updates", update: "Update to {version}",
  "self.idle": "", "self.checking": "Checking", "self.upToDate": "Up to date", "self.downloading": "Downloading {percent}%",
  "self.offline": "Could not check. Check your internet.", "self.signature": "Not installed: the file is not signed by NOAH.", "self.install": "The installer did not start. Try again.",
};
const texts = { th, en };
export const words = (language: Language) => (key: Key, values: Record<string, string | number> = {}) =>
  texts[language][key].replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
export type T = ReturnType<typeof words>;

export const problems: Record<Language, Record<Problem, string>> = {
  th: { disk: "บันทึกไม่ได้ เช็กพื้นที่ว่างในเครื่อง", busy: "รอให้ตอบเสร็จ หรือกดหยุดก่อน", open: "เปิดไม่ได้" },
  en: { disk: "Could not save. Check your free disk space.", busy: "Wait for the answer, or stop it first.", open: "Could not open it." },
};
export function troubleText(trouble: Trouble, language: Language): string {
  if (trouble.kind === "provider") return language === "th" ? `AI ตอบไม่ได้: ${trouble.text}` : `The AI could not answer: ${trouble.text}`;
  return {
    th: { away: "ต่อกับ NOAH ไม่ได้ เปิด NOAH แล้วกดตอบใหม่", noProvider: "โมเดลนี้ไม่ได้เชื่อมอยู่แล้ว เลือกโมเดลอื่นแล้วกดตอบใหม่", cut: "คำตอบขาดกลางทาง กดตอบใหม่ได้", noTools: "โมเดลนี้ใช้เครื่องมือไม่ได้ จึงอ่านหรือแก้ไฟล์ไม่ได้ เลือกโมเดลอื่น หรือปิด ใช้ไฟล์ แล้วกดตอบใหม่", rounds: "หยุดไว้ก่อนเพราะใช้เครื่องมือครบ 30 รอบ พิมพ์ว่า ทำต่อ ได้" },
    en: { away: "NOAH did not answer. Open NOAH, then answer again.", noProvider: "This model is no longer connected. Choose another one, then answer again.", cut: "The answer broke off. You can ask for it again.", noTools: "This model cannot use tools, so it cannot read or change files. Choose another one, or switch Use files off, then answer again.", rounds: "Stopped after 30 rounds with files. Write Go on to let it continue." },
  }[language][trouble.kind];
}
