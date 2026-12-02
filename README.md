# V&P Spec Tracker — ระบบแจ้งรายชื่อโครงการวางสเปค

เว็บแอปพลิเคชันสำหรับทีมวางสเปคและทีมเสนอราคา รองรับการใช้งานผ่านคอมพิวเตอร์และมือถือ พร้อมนำเข้าข้อมูลเดิมจากไฟล์ `รายชื่อโครงการ.xlsx` อัตโนมัติ

## ฟีเจอร์หลักที่มีในระบบ
- **Dashboard ภาพรวม & เช็คโครงการซ้ำด่วน**: สรุปจำนวนโครงการ, Win Rate, ปริมาณรวม (ตร.ม./แผ่น), เครดิตผู้วางสเปค (Leaderboard), รุ่นสินค้ายอดนิยม (`XS-43`, `FM-1900`, `G-5s` ฯลฯ) และบริษัทออกแบบหลัก
- **แจ้งโครงการวางสเปคหลายรุ่น + เช็คโครงการซ้ำอัตโนมัติ (Real-time Duplicate & Credit Check)**: 1 โครงการเพิ่มได้หลายรุ่นสินค้า พร้อมเตือนทันทีหากมีชื่อโครงการ/สถานที่/บ.ออกแบบใกล้เคียงอยู่ในระบบแล้ว
- **ระบบล็อกอินและแยกสิทธิ์ 2 บทบาท**:
  - `ADMIN`: จัดการผู้ใช้งาน, แก้ไข/ลบทุกโครงการ, Import/Export
  - `SPECIFIER` (ทีมวางสเปค): ลงทะเบียนวางสเปค, เช็คซ้ำ, แก้ไขงานตนเอง, อัปเดตสถานะเสนอราคา/ปิดการขาย, แนบลิงก์/อัปโหลดเอกสาร, Import/Export Excel
- **แนบเอกสารได้ 2 รูปแบบ**: แนบลิงก์ **Google Drive** (แนะนำสำหรับไฟล์แบบขนาดใหญ่) และ **อัปโหลดไฟล์เอกสารเข้าสู่ระบบ** (PDF, รูปภาพ, Excel สูงสุด 20MB/ไฟล์)
- **นำเข้าและส่งออก Excel (`.xlsx`)**:
  - นำเข้าข้อมูลเดิมจาก `รายชื่อโครงการ.xlsx` (แก้รูปแบบวันที่ พ.ศ./ค.ศ., รวมแถวที่ Merge, รวมชื่อสะกดต่างกัน เช่น `คุณเเบงค์` → `คุณแบงค์`, ดึงลิงก์ Google Drive)
  - Export รายงานเป็น `.xlsx` พร้อมจัดสีสถานะและลิงก์ Google Drive ตามตัวกรองที่เลือก

---

## บัญชีผู้ใช้งานเริ่มต้น (Seeded Accounts)

| ตำแหน่ง (Role) | ชื่อที่แสดง | Username | Password |
| :--- | :--- | :--- | :--- |
| ผู้ดูแลระบบ (`ADMIN`) | ผู้ดูแลระบบ (Admin) | `admin` | `admin1234` |
| ทีมวางสเปค (`SPECIFIER`) | คุณเก่ง | `keng` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณแบงค์ | `bank` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณวิ | `wi` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณโอ๋ | `oh` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณตาล | `tarn` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณปู | `poo` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณยุ | `yu` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณต่าย | `tay` | `123456` |
| ทีมวางสเปค (`SPECIFIER`) | คุณน้ำ | `nam` | `123456` |

> **สำคัญ:** เมื่อใช้งานจริงออนไลน์ แนะนำให้เข้าสู่ระบบด้วย `admin` แล้วเปลี่ยนรหัสผ่านในหน้า **จัดการผู้ใช้งาน & สิทธิ์** และตั้งค่า `JWT_SECRET` ใหม่ใน `.env`

---

## การเปิดใช้งานบนเครื่อง (Local Development)

```powershell
cd "d:\SpecV&P\spec-tracker-app"
npm install
npm run db:push
npm run db:seed
npm run dev
```

จากนั้นเปิดเบราว์เซอร์ที่: `http://localhost:3000`

---

## ขั้นตอนการนำขึ้นออนไลน์บน Render (`onrender.com`) — แผนฟรี 0 บาท

ระบบถูกตั้งค่าให้เก็บทั้งข้อมูลโครงการและไฟล์อัปโหลด (สูงสุด 10MB/ไฟล์) ลงในฐานข้อมูล **PostgreSQL** ถาวร เพื่อไม่ให้ข้อมูลหายเมื่อเว็บฟรีของ Render หลับ (Spin down)

### ขั้นที่ 1: สร้างฐานข้อมูล PostgreSQL ฟรี (แนะนำ Neon.tech ฟรีตลอดชีพ)
1. สมัคร/เข้าสู่ระบบที่ https://neon.tech (ล็อกอินด้วย GitHub ได้ทันที)
2. กด **New Project** ตั้งชื่อ เช่น `vp-spec-tracker` → เลือก Region **AWS Asia Pacific (Singapore)** → กด Create
3. คัดลอก **Connection string** (รูปแบบ `postgresql://neondb_owner:...@...neon.tech/neondb?sslmode=require`) เก็บไว้ใช้ในขั้นที่ 3

*(หรือใช้ Supabase / Render Postgres ก็ได้เช่นกัน — หมายเหตุ: Render Free Postgres มีอายุฟรี 30 วัน ส่วน Neon ฟรีตลอดชีพ)*

### ขั้นที่ 2: นำโค้ดขึ้น GitHub Repository (Private)
1. เข้า https://github.com/new ตั้งชื่อ Repository เช่น `vp-spec-tracker` เลือก **Private** → กด **Create repository**
2. อัปโหลดไฟล์จาก `vp-spec-tracker-github-ready` (หรือแตกไฟล์ `vp-spec-tracker-github-ready.zip` แล้วลากวางในหน้า GitHub → **uploading an existing file** หรือ Push ผ่าน GitHub Desktop / Git)

### ขั้นที่ 3: Deploy บน Render ด้วย `render.yaml` (Blueprint)
1. เข้า https://dashboard.render.com → กด **+ New** → เลือก **Blueprint**
2. เชื่อมต่อ Repository `vp-spec-tracker` ที่สร้างไว้
3. Render จะอ่านไฟล์ `render.yaml` อัตโนมัติ (ตั้งค่า Singapore, Free Plan, Health Check `/api/health`, และสร้าง `JWT_SECRET` ให้เอง)
4. วาง Connection string จากขั้นที่ 1 ลงในช่อง **`DATABASE_URL`** แล้วกด **Apply**
5. รอประมาณ 2–3 นาที จะได้ลิงก์ออนไลน์ เช่น `https://vp-spec-tracker.onrender.com`

### ขั้นที่ 4: นำเข้าข้อมูลโครงการเดิม (26 โครงการ)
1. เปิดลิงก์ `.onrender.com` ของคุณ → ล็อกอินด้วย `admin` / `admin1234`
2. ไปที่เมนู **นำเข้าไฟล์ Excel** (`/import`) → เลือกไฟล์ `รายชื่อโครงการ.xlsx` → กดตรวจสอบและยืนยันนำเข้า
3. ไปที่เมนู **จัดการผู้ใช้งาน & สิทธิ์** (`/users`) เพื่อเปลี่ยนรหัสผ่านเริ่มต้นของ `admin` และทีมงานตามต้องการ
