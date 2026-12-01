# ระบบลงทะเบียนเพื่อดูปฏิทินกิจกรรม วิทยาลัยเทคนิคนางรอง

เว็บแอปพลิเคชันที่ให้นักเรียน นักศึกษา และบุคลากรสมัครสมาชิกและเข้าสู่ระบบก่อน จึงจะดูปฏิทินกิจกรรม รายละเอียดงาน และสถานะการจัดกิจกรรมของวิทยาลัยได้ ผู้ดูแลระบบ (admin) เพิ่ม แก้ไข และลบกิจกรรมได้

- สมัครสมาชิก / เข้าสู่ระบบ ด้วย Supabase Auth
- ปฏิทินรายเดือน และรายการกิจกรรมพร้อมสถานะ (กำลังจะมาถึง / วันนี้ / สิ้นสุดแล้ว)
- ผู้ที่ยังไม่เข้าสู่ระบบถูกส่งกลับหน้าเข้าสู่ระบบ และฐานข้อมูลป้องกันด้วย Row Level Security (RLS)

**เทคโนโลยี:** HTML, CSS, JavaScript, Supabase (PostgreSQL + Auth), Git/GitHub, draw.io

## Flowchart กระบวนการทำงาน

![Flowchart](docs/flowchart.png)

ไฟล์ draw.io (เปิดสิทธิ์ Anyone with the link can view): **วางลิงก์ที่นี่** — ไฟล์ต้นฉบับอยู่ที่ [`flowchart.drawio`](flowchart.drawio)

```mermaid
flowchart TD
  S([เริ่มต้น]) --> H[หน้าแรกของระบบ] --> D{มีบัญชี / เข้าสู่ระบบแล้ว?}
  D -- ไม่มี --> R[สมัครสมาชิก] --> DB[(บันทึกลง Supabase)] --> L
  D -- มี --> L[เข้าสู่ระบบ]
  L --> V{ข้อมูลถูกต้อง?}
  V -- ไม่ถูกต้อง --> L
  V -- ถูกต้อง --> C[แสดงปฏิทินกิจกรรม]
  C -. admin .-> A[เพิ่ม/แก้ไข/ลบกิจกรรม]
  C --> O[ออกจากระบบ] --> E([สิ้นสุด])
```

## โครงสร้างฐานข้อมูล (Supabase)

**`profiles`** — ข้อมูลผู้ลงทะเบียน (ผูกกับ `auth.users`)

| คอลัมน์ | ชนิด | คำอธิบาย |
|---|---|---|
| id | uuid (PK) | อ้างอิง auth.users |
| student_id | text | รหัสนักศึกษา / บุคลากร |
| full_name | text | ชื่อ-นามสกุล |
| department | text | แผนกวิชา |
| email | text | อีเมล |
| role | text | `user` (ค่าเริ่มต้น) หรือ `admin` |
| created_at | timestamptz | เวลาที่สมัคร |

**`activities`** — ปฏิทินกิจกรรม

| คอลัมน์ | ชนิด | คำอธิบาย |
|---|---|---|
| id | bigint (PK) | รหัสกิจกรรม |
| activity_name | text | ชื่อกิจกรรม |
| activity_date | date | วันที่จัดกิจกรรม |
| location | text | สถานที่ |
| description | text | รายละเอียด |
| created_at | timestamptz | เวลาที่สร้าง |

นโยบาย RLS: ผู้ใช้ที่เข้าสู่ระบบแล้วอ่าน `activities` ได้ทุกแถว, เฉพาะ `admin` เพิ่ม/แก้ไข/ลบได้, และผู้ใช้อ่านได้เฉพาะแถว `profiles` ของตัวเอง (รายละเอียดใน [`schema.sql`](schema.sql))

## วิธีเปิดใช้งานเบื้องต้น

1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com) แล้วเปิด **SQL Editor** วางและรัน `schema.sql`
2. ที่ **Authentication > Providers > Email** ถ้าต้องการให้ทดสอบง่าย ให้ปิด "Confirm email" (หรือยืนยันอีเมลทุกครั้งที่สมัคร)
3. คัดลอก **Project URL** และ **anon public key** จาก Project Settings > API ใส่ใน `config.js` (และ `.env` เพื่อเก็บไว้ดู; `.env` ถูก ignore ไม่ขึ้น GitHub)
4. เปิดโฟลเดอร์ด้วย VS Code แล้วรันด้วย Live Server (หรือ `npx serve .`) เปิด `index.html`
5. สมัครสมาชิก แล้วตั้งตัวเองเป็นผู้ดูแลระบบใน SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'อีเมลของคุณ';
   ```
6. ออกจากระบบแล้วเข้าสู่ระบบใหม่ จะเห็นปุ่ม "+ เพิ่มกิจกรรม"

> ห้ามใส่ `service_role` key ในโค้ดฝั่งเบราว์เซอร์ ใช้เฉพาะ anon/publishable key เท่านั้น

## โครงสร้างไฟล์

```
index.html     หน้าสมัครสมาชิก / เข้าสู่ระบบ
calendar.html  หน้าปฏิทินกิจกรรม (ต้องเข้าสู่ระบบ)
app.js         เชื่อม Supabase, สมัคร/ล็อกอิน, ดึงและจัดการกิจกรรม
style.css      สไตล์
config.js      Project URL และ anon key
schema.sql     ตาราง, RLS, ข้อมูลตัวอย่าง
```

## คำสั่ง Git

```bash
git init
git add index.html style.css && git commit -m "เพิ่มหน้าลงทะเบียนและเข้าสู่ระบบ"
git add config.js app.js schema.sql && git commit -m "เชื่อมต่อ Supabase และตั้งค่า RLS"
git add calendar.html && git commit -m "เพิ่มหน้าปฏิทินกิจกรรม"
git add . && git commit -m "เพิ่ม README และ flowchart"
git branch -M main
git remote add origin https://github.com/<ชื่อผู้ใช้>/<ชื่อ-repo>.git
git push -u origin main
```
