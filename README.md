# Chat

ถาม AI เจ้าไหนก็ได้ในหน้าต่างเดียว เป็น Extension ของ [NOAH](https://github.com/thanakorn-official/NOAH) และใช้ AI ที่เชื่อมไว้ในนั้น

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/window-dark.png">
  <img src="docs/window-light.png" alt="หน้าต่าง Chat: รายการแชต คำตอบที่มีตารางและโค้ด และช่องเลือกโมเดล" width="860">
</picture>

- ใช้บัญชี Claude Code, Codex หรือ Antigravity CLI ที่ลงชื่อเข้าใช้ไว้ หรือคีย์ API เจ้าใดก็ได้ที่ NOAH รองรับ
- เปลี่ยนโมเดลระหว่างคุยได้ หยุดกลางคัน แก้ข้อความเดิม หรือให้ตอบใหม่ได้
- แสดงตาราง รายการ และโค้ด คัดลอกได้ทีละส่วน
- ค้นในแชตเก่า ตั้งชื่อ และลบได้ มีคำสั่งประจำที่ส่งให้ AI ก่อนทุกแชต
- อัปเดตตัวเองได้ ภาษาไทยและอังกฤษ ธีมสว่างและมืด

ต้องเปิด NOAH 0.2.0 ขึ้นไปไว้ แล้วเชื่อม AI ในตั้งค่าของ NOAH

## ข้อมูลของคุณ

- แชตเก็บเป็นไฟล์ JSON ใน `%LOCALAPPDATA%\app.noah.chat\chats` เท่านั้น ข้อความในแชตถูกส่งไปหา AI ที่เลือก
- Chat ไม่เห็นคีย์ API เพราะ NOAH เป็นคนส่งต่อ
- รูปในคำตอบแสดงเป็นลิงก์ และลิงก์เปิดในเบราว์เซอร์เมื่อกดเท่านั้น

ยังส่งรูปหรือไฟล์ไม่ได้

## พัฒนา

ต้องมี Node.js 24, Rust 1.92 ขึ้นไป (MSVC) และ WebView2

```powershell
corepack enable
pnpm install
pnpm tauri dev
```

ตรวจงาน: `pnpm typecheck`, `pnpm test` และ `cargo test` ใน `src-tauri` เทสต์ใช้ NOAH จำลอง ไม่เรียก AI จริง

```text
web/                    หน้าต่าง (React)
src-tauri/src/noah.rs   คุยกับบริการของ NOAH และอ่านคำตอบที่ทยอยมา
src-tauri/src/chats.rs  ไฟล์แชต และการบันทึกคำตอบ
src-tauri/src/main.rs   คำสั่งที่หน้าต่างเรียก
```

ปล่อยเวอร์ชันใหม่ตาม[วิธีของ NOAH](https://github.com/thanakorn-official/NOAH/blob/main/docs/RELEASING.md)

## ผู้สร้าง

© 2026 Thanakorn Ruenayu ([@thanakorn-official](https://github.com/thanakorn-official)) โค้ดใช้สัญญาอนุญาต [MIT](LICENSE) ซึ่งให้นำไปใช้ต่อได้ แต่ต้องคงชื่อผู้สร้างไว้
