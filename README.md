# ເກມຟານບ້ານ 🐺

เว็บเกม Werewolf สำหรับเล่นกับเพื่อนแบบ in-person

## Deploy ด้วย Docker (แนะนำ)

```bash
# 1. Build และรัน
docker-compose up -d --build

# 2. เข้าเล่นผ่าน
http://<VPS_IP>:3000

# 3. Admin panel
http://<VPS_IP>:3000/admin
```

## Local Development

```bash
# Terminal 1 — Backend
cd server
npm install
npm run dev

# Terminal 2 — Frontend
cd client
npm install
npm run dev
# เปิด http://localhost:5173
```

## วิธีเล่น

1. **GM** เปิดเว็บ → สร้างห้อง → ได้ Room Code 6 ตัวอักษร
2. **ผู้เล่น** เปิดเว็บบนมือถือ → กด "เข้าห้อง" → ใส่ Room Code
3. **GM** ตั้งค่า role (เลือกจำนวนแต่ละ role ให้รวมกันเท่ากับจำนวนผู้เล่น)
4. กด **เริ่มเกม** → ทุกคนเปิด card บนมือถือตัวเองได้เลย
5. GM ใช้หน้า **GM Dashboard** (/game/:code/gm) เพื่อควบคุมเกม

## หน้าต่างๆ

| URL | คำอธิบาย |
|-----|----------|
| `/` | หน้าหลัก - สร้าง/เข้าห้อง |
| `/lobby/:code` | ห้องรอ - ตั้งค่า role |
| `/game/:code` | หน้าเล่น - role card, แชท, โหวต |
| `/game/:code/gm` | GM Dashboard |
| `/admin` | จัดการ role cards |

## Ports

- `3000` — Web server (HTTP)

## Volumes (Docker)

- `./uploads` — รูป role ที่อัปโหลดจาก Admin
- `./data` — SQLite database
