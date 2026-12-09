# รายงานสรุป — UX/UI Refactor "Automotive Tech 2.0"

วันที่: 7 ธ.ค. 2026 · สถานะ: ทำครบทุกหน้าจอใน Phase 4 และตรวจตาม Phase 5 แล้ว · **ยังไม่ได้ commit** (ไฟล์อยู่ใน working tree ทั้งหมด)

รายละเอียดรายหน้าจออยู่ใน [02-progress.md](02-progress.md) และผลการสำรวจก่อนเริ่มงานอยู่ใน [01-audit.md](01-audit.md)

## 1. สิ่งที่ส่งมอบ

| หัวข้อ | ผลลัพธ์ |
|---|---|
| Design tokens | สีทุกตัวเป็น semantic token (`surface`, `content`, `line`, `primary`, `success`/`warning`/`danger`/`info` + `-soft`) ใน `src/assets/styles/_tokens.scss` และ map เข้า Tailwind ทั้ง light และ dark |
| Theme | สลับได้ 3 แบบ (สว่าง / มืด / ตามระบบ) ค่าเริ่มต้นเป็น "ตามระบบ" จำค่าที่เลือกไว้ และไม่มีจอกะพริบตอนโหลด (ตั้ง theme ก่อน Angular boot) |
| ขนาดตัวอักษร | root font ขยายตามความกว้างจอ เพื่อให้อ่านได้บนจอทีวี |
| Shared components | page-header, empty-state, status-badge, sort-header, dialog shell (`.ds-dialog`), `.btn-*`, `.field`/`.input`/`.select`, `.badge-*`, `.ds-table`, `.ds-stat`, `.ds-search`, skeleton |
| หน้าจอ | ทุกเมนู: งานซ่อม, ใบเสนอราคา, ยานพาหนะ, ลูกค้า, หน้าแรก, Operations, ศูนย์ควบคุม, สต๊อก ×6, สินค้า ×4, Billing ×3, Warranty, จัดการผู้ใช้ ×4, โปรไฟล์, Login, Not-found และ modal ที่ใช้ร่วมกันทั้งหมด |

## 2. ผลการตรวจ (รันจริงทุกข้อ)

| การตรวจ | ก่อนเริ่ม | ตอนนี้ |
|---|---|---|
| `ng build --configuration development` | ผ่าน | ผ่าน |
| `ng build` (production) | ไม่ผ่าน 6 ข้อ (budget), initial 1.34 MB | **ผ่าน (0 error)** — initial bundle 560 kB (เดิม 1.15 MB) เหลือแค่ warning |
| `ng test` | 103 tests, fail 51 | 119 tests, fail 45 — **ไม่มี test ที่ fail ใหม่** เทียบกับ baseline และแก้ได้เพิ่ม 2 ตัว (work-order-card, strong-password-input) |
| Contrast WCAG AA (คำนวณจาก token) | light theme ไม่ผ่าน 9 คู่ | ผ่านครบ 20 คู่ × 2 theme |
| ความกว้างจอ 320/375/430/768/1024/1440/1920 | ไม่เคยวัด | 25 หน้า × 7 ขนาด = 175 จุด ไม่มี horizontal scroll ทั้งหน้า (พบและแก้ 1 จุดที่หน้าจัดทีมช่าง) |
| Screenshot light / dark / 375px | — | ตรวจทุกกลุ่มหน้าจอด้วย mock API ของผมเอง (port 3100/4300) ไม่ได้แตะ backend หรือ dev server ของคุณ (3000/4200) |

## 3. การตัดสินใจที่ควรรู้

1. **สีปุ่มหลัก**: teal `#0D9488` ตามแบรนด์ คู่กับตัวอักษรสีขาวได้ contrast แค่ 3.74:1 (ไม่ถึง AA สำหรับข้อความปกติ) จึงเพิ่ม token `primary-fill` = `#0F766E` (5.47:1) ใช้เฉพาะพื้นทึบที่มีตัวหนังสือขาว เช่น ปุ่ม, หน้าที่เลือกใน pagination และป้ายตัวเลข ส่วน `#0D9488` ยังเป็นสีแบรนด์สำหรับไอคอน, focus ring, เส้นขอบ และตัวอักษรขนาดใหญ่
2. **สีสถานะใน light theme** เข้มขึ้นหนึ่งระดับ (success `#047857`, danger `#BE123C`, info `#0369A1`, text-muted `#5B6B80`) และขอบ input เข้มขึ้น (`#8695A9`) ให้ได้ 3:1 ตาม WCAG 1.4.11
3. **แผงที่มืดเสมอ** (ส่วนข้อมูลตัวตนในหน้าโปรไฟล์, ภาพแบรนด์ในหน้า Login, กราฟกระแสเงินสด) ใช้ token `overlay` สี navy ทั้งสอง theme โดยตั้งใจ
4. **ไม่เปลี่ยน business logic**: DTO, validator, API, permission และ role check คงเดิมทั้งหมด ที่เพิ่มใน TS มีแค่ helper สำหรับแสดงผล (เช่น `claimBadge()`, `statusBadge()`, `statusTone()`) และ constructor ของ control-center ที่ทำให้ ThemeService/Injector เป็น optional เพื่อให้ spec เดิมยังทำงานได้
5. **ข้อความ error ในหน้า Login** เพิ่มให้ตรงกับ validator ที่มีอยู่แล้ว (required, minLength 6) ไม่ได้เพิ่มกฎใหม่

## 4. ปัญหาเดิมที่พบและแก้ระหว่างทาง

- ไอคอน Font Awesome ไม่เคยแสดงผลเลย (ไม่ได้ติดตั้ง FA ในโปรเจกต์) → เปลี่ยนเป็น lucide
- ไอคอน lucide 8+ ตัวไม่ได้ register ไว้ จึงแสดงเป็นกล่องว่าง → register ใน `SharedModule`
- CSS override ของ FullCalendar ไม่เคยมีผล (FC7 ใช้ class แบบ hash) และปฏิทินไม่เปลี่ยนเป็น dark mode → ผูกตัวแปรของ FC เข้ากับ token
- `::ng-deep` ใน stock-search ทำให้ style ของ select รั่วไปทุกหน้า → ลบออก
- ลิงก์ "ลืมรหัสผ่าน" เป็น `<a>` ที่ไม่มี href จึงกด Tab ไปไม่ถึง → เปลี่ยนเป็นปุ่ม
- เส้นขอบ error ของช่องนามสกุล (สร้างผู้ใช้) ผูกกับ control ผิดตัว → แก้ให้ผูกกับ `surname`
- `UserProfileModule` ไม่ได้ import `SharedModule` → เพิ่มให้แล้ว

## 5. สิ่งที่ยังค้างอยู่ / ข้อเสนอแนะ

1. ~~**Initial bundle 1.15 MB**~~ แก้แล้ว: แยก `AppShellModule` (modal กลาง, toast, ไอคอนหน้า not-found) ออกมาให้ `AppModule` ใช้ ส่วน `SharedModule` ทั้งก้อนรวม ApexCharts ย้ายไปโหลดพร้อมหน้าใน portal/auth แบบ lazy → initial เหลือ 560 kB
2. **Test 45 ตัวที่ fail มาตั้งแต่ก่อนเริ่มงาน** (spec ขาด provider/HttpClient) เป็นงานด้าน test infrastructure อยู่นอกขอบเขต UX
3. ~~**`landing.component.ts` → `totalTodayActive`**~~ แก้แล้ว: เติม `?.` เป็น `shared?.appointments?.scheduledTotal` ถ้าไม่มีข้อมูลจะกลับไปใช้จำนวนนัดหมายในเครื่องเหมือนเดิม
4. ควรมีโลโก้แบบพื้นใสหรือเวอร์ชันสำหรับ dark mode (ไฟล์ปัจจุบันเป็นแบนเนอร์พื้นเข้ม)
5. `shared/components/image-gallery` ไม่มีหน้าไหนใช้งาน (ปล่อยไว้ตามเดิม)
6. หน้า Register ไม่มี template ในโค้ดปัจจุบัน จึงไม่มี UI ให้ปรับ

## 6. ขั้นตอนต่อไปที่แนะนำ

1. รีวิว diff ตามกลุ่มหน้าจอใน 02-progress.md แล้วค่อย commit แยกตามกลุ่ม (tokens/theme → shared components → หน้าจอแต่ละกลุ่ม) เพื่อให้รีวิวง่าย
2. ทดสอบกับ backend จริงในหน้าที่มี workflow ซับซ้อน (Billing, Work-order flow, Appointment) ทั้งสอง theme
3. ตัดสินใจเรื่องสีปุ่มหลัก (ข้อ 3.1) ร่วมกับเจ้าของแบรนด์ ถ้าต้องการกลับไปใช้ `#0D9488` เป็นพื้นปุ่ม ให้แก้ค่า `--color-primary-fill` ที่เดียว
