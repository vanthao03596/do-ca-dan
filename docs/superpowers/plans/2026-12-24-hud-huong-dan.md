# HUD, hướng dẫn chơi và chiều sâu hình Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người mới mở game thấy ngay màn mấy, còn mấy khách, còn mấy lượt đổ, và học được cách chơi trong màn 1–2 mà không cần ai giải thích. Màn hình không còn chỗ nào phẳng.

**Architecture:** Thêm hai vùng vào bố cục: thanh trên 24 px, và dải chỉ dẫn 52 px chỉ có ở màn có chỉ dẫn. Các bước chỉ dẫn là dữ liệu trong `levels.json`; `GameSession` tính bước hiện tại từ những gì đã xảy ra (hàm thuần), `GuideView` chỉ vẽ. Nút "?" mở `HelpPanel`, một bảng 4 trang nằm trên mọi thứ khác. Chiều sâu đến từ hình nền trong atlas và từ hai hàm vẽ khung, nút theo lớp trong `draw.ts`.

**Tech Stack:** TypeScript 7.1, Phaser 4.3, Vite 8, Vitest 5; Python 3 + Pillow cho phần hình và tiếng.

**Spec:** `docs/superpowers/specs/2026-12-24-hud-huong-dan-design.md`, bổ sung cho `docs/superpowers/specs/2026-12-24-do-ca-dan-design.md`

![Ảnh mục tiêu: màn 1, màn 2 nhấn giữ, bảng "Cách chơi", và màn 3 trên điện thoại cao](images/hud-huong-dan-muc-tieu.png)

Ảnh này ghép từ hình thật, ba màn đầu ở cỡ 360 × 560, màn cuối 390 × 664, phóng 2 lần. Vị trí và khoảng cách trong mã theo ảnh này.

## Hình đã có sẵn

Mọi hình cần cho plan đã làm xong và đang nằm trong nhánh `feat/hud-huong-dan`, chưa commit. Task 1 chỉ đưa chúng vào atlas.

| Hình | File | Ảnh itch.io đã gửi kèm làm mẫu phong cách |
|---|---|---|
| Chú giữ xe bán thân: chỉ tay, nói, khen (40 × 40) | `art/huong-dan/{chi-tay,noi,khen}.png` | `chan-dung.png`, gói Cozy Space Portraits |
| Lượt đổ: xe kem ngã ngửa (24 × 20) | `art/bieu-tuong/luot-do.png` | `bieu-tuong.png`, gói 16x16 UI & HUD Icons |
| Đầu khách đội mũ kem (20 × 20) | `art/bieu-tuong/khach.png` | `bieu-tuong.png` |
| Gạch sân: trơn, nứt, dầu, cỏ (56 × 56); vỉa hè, đường (64 × 64); ván gỗ (96 × 96) | `art/nen/{gach-1…4,via-he,duong,van-go}.png` | `mat-duong.png`, gói Pixel City Streets; ván gỗ dùng `khung-nut.png`, gói Cozy UI Starter |
| Chậu quất, ghế trà đá, cọc tiêu, thùng rau, lốp xe | `art/do-vat/{cay-quat,ghe-tra-da,coc-tieu,thung-rau,lop-xe}.png` | `cay-canh.png`, gói City Streets, và `mat-duong.png` |
| Mẫu khung bảng và nút (`draw.ts` vẽ lại, không vào atlas) | `art/khung/nguon/` | `khung-nut.png` |
| Dấu "?", tay đang nhấn, vòng nhấn giữ 4 nấc, góc khung khách | `art/pixels/{icon-help,hand-press,hold-1…4,mark-small}.txt` | Không sinh ảnh: vẽ bằng lưới ký tự như biểu tượng và bàn tay cũ |

Nếu phải sinh lại hình nào thì **luôn gửi kèm ảnh ref** bằng `--ref`: ảnh itch.io lấy bằng `art/tools/refs.py`, ảnh xe đã duyệt, và ảnh của chính nhân vật đó. Thứ tự gửi ghi trong `nguon/README.md` của từng thư mục.

## Global Constraints

**Luật pixel** (H-07, áp dụng cho mọi thứ trên canvas; `tests/pixelRules.test.ts` kiểm một phần):

- Một cỡ pixel duy nhất: không phóng, thu, xoay, làm mờ; alpha chỉ 0 hoặc 1; vị trí đặt hình là số nguyên.
- `Graphics` chỉ dùng `fillRect`. Chữ chỉ là `BitmapText` qua `addText`. Màu chỉ lấy từ `art/palette.json` qua `draw.ts`; không viết mã màu mới trong `src/view`.
- `art/build.py` chạy lại phải cho kết quả giống hệt từng byte.

**Còn lại:**

- `src/rules/` và `src/session/` không import Phaser (T-01). Thêm màn có chỉ dẫn chỉ sửa `levels.json` (T-02). Số chỗ chờ, số khách được đón, số lượt đổ lấy từ cấu hình (T-03).
- Chỉ dẫn không bao giờ khóa người chơi: xe nào chạm được trước đây thì vẫn chạm được. Hình chỉ dẫn không nhận chạm.
- Từ màn 3 không chỉ dẫn (M-04). Cú đổ theo chỉ dẫn không tính vào sao (M-03).
- Vùng chạm mỗi xe ≥ 44 điểm ở màn ngang 360 điểm (G-02): ô ≥ 48 px ở 360 × 524. Nút có vùng chạm ≥ 48 px và không chồng nhau.
- `render` của một view phải dừng được mọi thứ đang chạy (L-09): chỉ tween đối tượng nằm ngay dưới `root`, và đặt việc đổi khung, phát tiếng trong callback của tween đó. Không dùng `time.delayedCall`.
- Chữ là tiếng Việt dạng NFC, nằm hết trong `src/view/messages.ts`. Theo mã sẵn có: không chấm phẩy, nháy đơn, import kèm đuôi `.ts`, không `enum`, không parameter property, chú thích tiếng Anh ngắn.
- Không commit ảnh `.png` trong `nguon/` (đã có trong `.gitignore`), không commit gì trong `.claude/`, không `git add -A`.
- Trước khi viết mã Phaser, đọc `.claude/skills/phaser4-core/SKILL.md` và skill nó chỉ tới.

## Review Focus

1. Người chơi không làm theo: làm đổ luôn mà chưa nhấn giữ, chạm xe khác, chạm xe bị chặn. Câu chỉ dẫn phải đúng với thế cờ hoặc biến mất, không đứng lại ở bước đã qua. → Task 5
2. Chạm liên tục khi chú giữ xe đang nói: bàn tay không nằm lại trên ô trống, "Đúng rồi!" không kẹt. → Task 6
3. Bấm "?" khi xe đang chạy, khi ngón khác đang nhấn giữ, khi bảng thua đang hiện; xoay máy khi bảng đang mở. → Task 7
4. Màn hình thấp hơn 524 px hoặc rất rộng: thanh trên, dải chỉ dẫn, bó vỉa và đồ vật không đè lên sân, xe vẫn chạm được. → Task 2, Task 3
5. Lùi lại, chơi lại hoặc tải lại trang giữa bài học: chỉ dẫn khớp thế cờ mới. → Task 5, Task 6

## File Structure

| File | Trách nhiệm |
|---|---|
| `art/build.py`, `art/sound/build.py` | Đưa hình mới vào atlas, tạo bản xám của lượt đổ, tạo tiếng `talk` |
| `src/view/frames.ts` | Tên các khung mới |
| `src/view/layout.ts`, `src/view/pixelScale.ts` | Hai vùng mới, chiều cao nhỏ nhất 524 |
| `src/view/ground.ts` (mới) | Viên gạch nào ở ô nào, đồ vật đứng ở đâu; hàm thuần |
| `src/view/Backdrop.ts` | Vỉa hè, đường, ván gỗ, phần sân bên ngoài, bó vỉa, đồ vật |
| `src/view/draw.ts` | Khung gỗ, nút, bóng đổ, đều bằng `fillRect` |
| `src/view/BikeView.ts` | Bóng dưới xe |
| `src/view/HudView.ts` | Thanh trên, thanh dưới xếp lại, nút "?" |
| `src/session/guide.ts` (mới) | Bước nào chưa xong, hàm thuần |
| `src/rules/{types,level}.ts`, `src/levels/levels.json` | Kiểu, kiểm tra và dữ liệu của các bước |
| `src/session/GameSession.ts` | `hint` thay cho `guideCarId`; sự kiện `help` |
| `src/view/GuideView.ts` (mới) | Khung lời nói, chân dung, bàn tay, vòng nhấn giữ |
| `src/view/HelpPanel.ts` (mới) | Bảng "Cách chơi" 4 trang |
| `src/view/messages.ts` | Mọi câu chữ mới |

---

### Task 1: Hình và tiếng mới vào game

**Files:**
- Commit phần có sẵn: `art/huong-dan/`, `art/bieu-tuong/`, `art/nen/`, `art/do-vat/`, `art/khung/`, `art/pixels/`, `art/tools/refs.py`, thiết kế, plan này, `docs/superpowers/plans/images/hud-huong-dan-muc-tieu.png`
- Modify: `art/build.py`, `art/palette.json`, `art/sound/build.py`, `src/view/frames.ts`, `src/view/Feedback.ts`, `src/scenes/Game.ts`, `tests/assets.test.ts`
- Create: `src/assets/{road,planks}.png`, `src/assets/sound/talk.wav`
- Delete: `art/pixels/pavement.txt`

**Interfaces:**
- Produces, trong `frames.ts`; mọi khung mới có trong `allFrames()`:

```ts
export type IconName = 'sound-on' | 'sound-off' | 'vibration-on' | 'vibration-off' | 'star-on' | 'star-off' | 'help'
export type GuideFace = 'point' | 'talk' | 'cheer'
export function guideFrame(face: GuideFace): string        // 'guide-point'
export function toppleFrame(isLeft: boolean): string       // 'topple-on' | 'topple-off'
export const CUSTOMER_HEAD_FRAME = 'customer-head'
export const HAND_PRESS_FRAME = 'hand-press'
export const HOLD_FRAMES = ['hold-1', 'hold-2', 'hold-3', 'hold-4'] as const
export const SMALL_MARK_FRAME = 'mark-small'
/** The same plain slab in four turns, and the same again for the ground outside the yard. */
export const SLAB_FRAMES = ['slab-0', 'slab-1', 'slab-2', 'slab-3'] as const
export const DARK_SLAB_FRAMES = ['slab-dark-0', 'slab-dark-1', 'slab-dark-2', 'slab-dark-3'] as const
export const WORN_SLAB_FRAMES = ['slab-crack', 'slab-oil', 'slab-grass'] as const
export type PropName = 'kumquat' | 'tea' | 'cone' | 'herbs' | 'tyres'
export function propFrame(name: PropName): string          // 'prop-tea'
```

- `SoundName` thêm `'talk'`.
- Texture riêng để lát bằng `TileSprite`: `pavement` (64 × 64), `road` (64 × 64), `planks` (96 × 96, bốn tấm ván cao 24).

- [ ] **Step 1: Commit phần có sẵn**: `git add art docs/superpowers && git commit -m "docs: add the HUD and guide plan with its art"`. Expected: `git show --stat` không có file nào trong `nguon/` đuôi `.png`.
- [ ] **Step 2: Viết test chưa qua** trong `tests/assets.test.ts`

```ts
test('the three faces of the guide are interchangeable', () => {
  const faces = (['point', 'talk', 'cheer'] as const).map((face) => atlas.frames[guideFrame(face)].frame)
  expect(faces.map(({ w, h }) => [w, h])).toEqual([[40, 40], [40, 40], [40, 40]])
})
test('a spent topple has the size of a fresh one', () => {
  const [on, off] = [true, false].map((isLeft) => atlas.frames[toppleFrame(isLeft)].frame)
  expect([on.w, on.h]).toEqual([24, 20])
  expect([off.w, off.h]).toEqual([on.w, on.h])
})
test('a slab covers the largest cell', () => {
  for (const name of [...SLAB_FRAMES, ...DARK_SLAB_FRAMES, ...WORN_SLAB_FRAMES]) {
    expect(atlas.frames[name].frame).toMatchObject({ w: 56, h: 56 })
  }
})
```

- [ ] **Step 3: Chạy** `npm test -- assets`. Expected: FAIL, thiếu `guideFrame`.
- [ ] **Step 4: Thêm màu vào `art/palette.json`**, nối vào cuối nhóm để không đổi thứ tự cũ: `yard` `#8c8073`; `road` `#3f3d49`, `#57555f`; `pavement` `#a87458`; `bar` `#1f1722`; nhóm mới `plank` `#4d2e2e`, `#653024`.
- [ ] **Step 5: Sửa `art/build.py`**, theo đúng cách `guard_frames` và `obstacle_frames` đang làm:

| Khung | Nguồn | Nhóm màu |
|---|---|---|
| `guide-point`, `guide-talk`, `guide-cheer` | `huong-dan/chi-tay`, `noi`, `khen` | `line cream metal white skin seat tail tyre` |
| `topple-on` | `bieu-tuong/luot-do` | `line cream metal seat tail lamp tyre` |
| `topple-off` | `topple-on`, mọi pixel không phải viền đổi thành `metal[0]` | |
| `customer-head` | `bieu-tuong/khach` | như `topple-on`, thêm `fair` |
| `slab-0`…`slab-3` | `nen/gach-1`, xoay 0, 90, 180, 270 độ | `yard` |
| `slab-dark-0`…`3` | bốn khung trên, đổi `yard[1]` và `yard[2]` thành `yard[0]`, `yard[0]` thành `yard[3]` | |
| `slab-crack`, `slab-oil`, `slab-grass` | `nen/gach-2`, `gach-3`, `gach-4` | `yard metal leaf wood` |
| `prop-kumquat`, `-tea`, `-cone`, `-herbs`, `-tyres` | `do-vat/cay-quat`, `ghe-tra-da`, `coc-tieu`, `thung-rau`, `lop-xe`; cỡ 24×32, 21×26, 17×24, 21×20, 27×28 | `line cream metal seat tail lamp tyre fur leaf B wood fair white` |
| file `pavement.png`, `road.png`, `planks.png` | `nen/via-he`, `duong`, `van-go` | `pavement`; `road`; `line plank` |
| `icon-help`, `hand-press`, `hold-1`…`hold-4`, `mark-small` | thêm vào `DRAWN_FRAMES` | |

- [ ] **Step 6: Thêm `talk`** vào `art/sound/build.py`: ba nốt sóng tam giác `E5 G5 E5`, mỗi nốt 0,06 s, tắt dần trong nốt; dài 0,18 s, đỉnh 0,30. Thêm vào `SOUNDS`, `URLS`. `Game.ts` nạp thêm `road` và `planks`, và coi chúng là hình bắt buộc như `pavement`.
- [ ] **Step 7: Chạy** `python3 art/build.py && python3 art/sound/build.py && npm test && npx tsc`. Expected: PASS. Chạy hai lệnh dựng lần nữa, `git status` không có thay đổi mới. Mở `art/xem-truoc.png`, so chân dung, gạch và đồ vật với ảnh mục tiêu.
- [ ] **Step 8: Commit** `feat: add the guide, status icons, ground and street objects to the art`

---

### Task 2: Chỗ cho thanh trên và dải chỉ dẫn

**Files:**
- Modify: `src/view/layout.ts`, `src/view/pixelScale.ts`, `src/view/Backdrop.ts`, `src/view/animateOutcome.ts`, `src/scenes/Game.ts`
- Test: `tests/layout.test.ts`, `tests/pixelScale.test.ts`

**Interfaces:**
- Produces:

```ts
/** `hint` is the strip for the guide's words, null in a level without a guide. */
export interface Layout { top: Rect; queue: Rect; slots: Rect; hint: Rect | null; board: Rect; bar: Rect; cell: number }
export function computeLayout(width: number, height: number, rows: number, cols: number, hasHint?: boolean): Layout
export const MIN_HEIGHT = 524   // pixelScale.ts
```

- [ ] **Step 1: Sửa và thêm test chưa qua**

```ts
// layout.test.ts: thay bảng cỡ ô
[360, 524, 7, 7, false, 48], [360, 560, 7, 7, false, 48], [360, 560, 7, 6, false, 52], [360, 560, 6, 6, false, 56],
[430, 740, 7, 7, false, 56], [1920, 950, 7, 7, false, 56], [360, 524, 6, 6, true, 48], [360, 560, 6, 6, true, 54],

test('stacks the areas from top to bottom', () => {
  const l = computeLayout(995, 560, 6, 6, true)
  expect([l.top, l.queue, l.slots, l.hint!, l.bar].map(({ y, height }) => [y, height]))
    .toEqual([[0, 24], [24, 56], [80, 56], [136, 52], [512, 48]])
  expect(l.board.y).toBeGreaterThanOrEqual(188)
  expect(computeLayout(995, 560, 6, 6).hint).toBeNull()
})
```

  - "a cell is at least 48 on the smallest screen": mọi màn, ở 360 × 524, `hasHint` là `level.guide !== undefined`.
  - Các test khác đổi 500 thành 524; chân khách ở 76 và 68; test không chồng lấn chạy cả hai giá trị `hasHint`.
  - `pixelScale.test.ts`: `pixelScale(640, 360, 2).height` là 524.
- [ ] **Step 2: Chạy** `npm test -- layout pixelScale`. Expected: FAIL.
- [ ] **Step 3: Sửa `layout.ts` và `pixelScale.ts`**: `TOP_HEIGHT = 24`, `HINT_HEIGHT = 52`. Sân nằm giữa phần còn lại dưới dải chỉ dẫn. Chạy lại. Expected: PASS.
- [ ] **Step 4: Sửa chỗ dùng**:
  - `Backdrop`: thanh trên màu `COLORS.bar`, 2 px cuối màu `COLORS.line` (Task 3 thay bằng ván gỗ); gạch vỉa hè bắt đầu dưới thanh trên và vẫn nguyên viên ở mép bó vỉa.
  - `animateOutcome.playHop`: khách nhảy không lên quá mép trên của `layout.queue`.
  - `Game.showResult`: vùng `top` khi kẹt cứng là hàng khách cộng chỗ chờ, vẫn cao 112, không đè thanh trên.
  - `Game.renderState`: truyền `hasHint` theo màn.
- [ ] **Step 5: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 6: Kiểm trên trình duyệt**: chụp cả 5 màn ở 360 × 524 @3, 360 × 560 @3 và 320 × 454 @2; thua màn 3 vì kẹt cứng (`2,3,6,6,11`) thì bảng không che thanh trên và không che sân; phép đo pixel đều (cuối plan).
- [ ] **Step 7: Commit** `feat: make room for a status bar and the guide`

---

### Task 3: Nền, khung và bóng đổ

**Files:**
- Create: `src/view/ground.ts`, `tests/ground.test.ts`
- Modify: `src/view/draw.ts`, `src/view/Backdrop.ts`, `src/view/BoardView.ts`, `src/view/BikeView.ts`, `src/view/HudView.ts`, `src/view/Overlay.ts`, `src/view/animateOutcome.ts`, `src/scenes/Game.ts`

**Interfaces:**
- Consumes: `SLAB_FRAMES`, `DARK_SLAB_FRAMES`, `WORN_SLAB_FRAMES`, `PropName`, `Layout`
- Produces:

```ts
// ground.ts
/** The slab of a cell. Outside the yard, where row or col may be negative, only the dark ones. */
export function slabAt(row: number, col: number, isInside: boolean): string
/** `x` is the middle of the object, `ground` the row below its feet. */
export interface PropSpot { name: PropName; x: number; ground: number }
export function propSpots(layout: Layout, width: number): PropSpot[]
// draw.ts: thay `drawBox`, `BOXES`, `BoxColors`
export const PANEL_EDGE = 6
export function drawPanel(g: Phaser.GameObjects.Graphics, rect: Rect): void
export type ButtonLook = 'main' | 'quiet' | 'icon'
/** `depth` is how far the face has sunk under a finger. */
export function drawButton(g: Phaser.GameObjects.Graphics, rect: Rect, look: ButtonLook, depth: number): void
export type Ground = 'yard' | 'road' | 'pavement'
export function drawShadow(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, ground: Ground): void
// BikeView
/** What the bike stands on, for the colour of its shadow. Null while it moves: no shadow. */
setGround(ground: Ground | null): this
```

- [ ] **Step 1: Viết test chưa qua** trong `tests/ground.test.ts`

```ts
test('most slabs are plain, and a cell always gets the same one', () => {
  const cells = Array.from({ length: 49 }, (_, i) => slabAt(Math.floor(i / 7), i % 7, true))
  const worn = cells.filter((name) => (WORN_SLAB_FRAMES as readonly string[]).includes(name))
  expect(worn.length).toBeGreaterThanOrEqual(3)
  expect(worn.length).toBeLessThanOrEqual(12)
  expect(slabAt(2, 3, true)).toBe(slabAt(2, 3, true))
  expect(DARK_SLAB_FRAMES).toContain(slabAt(-3, -5, false))
})
test('no object stands around the yard where there is no room', () => {
  expect(propSpots(computeLayout(360, 560, 6, 6, true), 360)).toEqual([])
})
test.each([[390, 664, false], [430, 740, false], [995, 560, true], [1920, 950, false]])(
  'objects at %i × %i stay clear of the yard and the bars', (width, height, hasHint) => {
    const layout = computeLayout(width, height, 6, 6, hasHint)
    const spots = propSpots(layout, width)
    expect(spots.length).toBeGreaterThanOrEqual(4)
    const top = (layout.hint ?? layout.slots).y + (layout.hint ?? layout.slots).height
    for (const { name, x, ground } of spots) {
      const { w, h } = atlas.frames[propFrame(name)].frame
      const box = { x: x - Math.floor(w / 2), y: ground - h, width: w, height: h }
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + w).toBeLessThanOrEqual(width)
      expect(box.y).toBeGreaterThanOrEqual(top)
      expect(ground).toBeLessThanOrEqual(layout.bar.y)
      expect(overlaps(box, layout.board)).toBe(false)
    }
  })
```

  `overlaps(a, b)` là hàm nhỏ trong file test: hai hình chữ nhật có chung ít nhất một pixel.
- [ ] **Step 2: Chạy** `npm test -- ground`. Expected: FAIL.
- [ ] **Step 3: Viết `ground.ts`**, chạy lại. Expected: PASS.
  - `slabAt`: `(row * 7 + col * 13) mod 17` bằng 3, 8, 12 thì là nứt, dầu, cỏ; còn lại xoay theo `(row * 3 + col * 5 + row * col) mod 4`, phép chia lấy dư không âm.
  - `propSpots`: hai bên sân rộng từ 48 px thì đặt ở hai bên, cách mép sân 30: trái có `kumquat` (ngang hàng đầu) và `cone` (hàng cuối), phải có `tea` và `tyres`. Không thì dùng khoảng trống trên và dưới sân, mỗi khoảng cần cao từ 40 px: trên có `herbs` ở x = 30, `tea` ở `width - 62`, `kumquat` ở `width - 28`, chân cách mép sân 8; dưới có `cone` ở 26, `tyres` ở 64, `herbs` ở `width - 34`, chân cách thanh dưới 6.
- [ ] **Step 4: Viết phần vẽ trong `draw.ts`**, từng lớp từ ngoài vào, góc bậc thang:

| | Lớp |
|---|---|
| `drawPanel` | viền `line` 1 px góc bậc 2; gỗ `seat[0]` 4 px, cạnh trên và trái sáng `seat[1]` 1 px, cạnh dưới tối `tyre[0]` 2 px; viền trong `line` 1 px; mặt `bar[0]`, 2 px trên và trái `bar[1]`; đinh 2 × 2 `metal[2]` có 1 px `metal[0]` ở bốn góc |
| `drawButton` | viền `line` 1 px góc bậc 3; thành dưới 4 px; mặt nửa trên sáng, nửa dưới đậm; 1 px loé trên cùng; đốm `cream` góc trái. Màu thành, đậm, sáng, loé: `main` `B[0] B[1] B[2] lamp[1]`; `quiet` `metal[0] yard[1] yard[2] cream`; `icon` `bar[0] road[0] road[2] metal[1]` |
| `drawShadow` | hình bầu dục cao 8 px ghép từ các hàng `fillRect`; `yard[3]`, `road[1]`, `pavement[2]` |

- [ ] **Step 5: Dùng vào các view**:
  - `Backdrop`: thanh trên và dưới lát `planks`, viền 2 px `line`; vỉa hè lát `pavement` với viên nguyên ở mép bó vỉa, 3 px dưới thanh trên màu `pavement[2]`; đường lát `road`, kể cả dưới dải chỉ dẫn; sân bên ngoài lát gạch tối thẳng hàng với lưới sân; bó vỉa 4 px quanh sân, cạnh trên và dưới chỉ vẽ khi đủ chỗ; đồ vật theo `propSpots`, mỗi món có bóng.
  - `BoardView.createGround`: mỗi ô một viên gạch, `setCrop` về cỡ ô, thêm 1 px sáng ở cạnh trên, trái và 1 px tối ở cạnh dưới, phải. Bỏ `SPECKLES`.
  - `BikeView`: bóng rộng 44 khi quay ngang, 28 khi quay dọc, nằm dưới `mark`, không lún theo ngón tay. `BoardView` đặt `'yard'`, chỗ chờ đặt `'road'`; `animateOutcome` đặt `null` khi xe bắt đầu chạy; `lean` khác 0 thì bóng tắt.
  - `HudView`: bóng dưới chân khách vẽ cố định ở từng chỗ có người đứng, không gắn vào khách, vì khách còn nhảy lên xe.
  - `createButton` nhận `ButtonLook`; chữ và biểu tượng dời lên 1 px cho giữa mặt nút.
  - `Overlay`: `EDGE` thành `PANEL_EDGE`, nên bảng kẹt cứng cần cao 118. `Game` cho nó vùng từ y = 18 tới hết chỗ chờ: đè lên mép dưới thanh trên, không che chữ.
- [ ] **Step 6: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 7: Kiểm trên trình duyệt**: chụp cả 5 màn ở 360 × 560 @3 và 390 × 664 @3, màn 1 và 5 ở 995 × 560 @1 và 1920 × 950 @1, so với ảnh mục tiêu. Xe ra bãi, xe đổ: không có vệt bóng nào bị bỏ lại hay chạy trên đường. Bảng kẹt cứng ở màn 3 (`2,3,6,6,11`) không che chữ thanh trên, không che sân. Phép đo pixel đều.
- [ ] **Step 8: Commit** `feat: give the yard, the panels and the buttons depth`

---

### Task 4: Thanh trên và thanh dưới

**Files:**
- Modify: `src/view/HudView.ts`, `src/view/messages.ts`, `src/view/animateOutcome.ts`, `src/scenes/Game.ts`
- Test: `tests/messages.test.ts`

**Interfaces:**
- Consumes: `Layout.top`, `toppleFrame`, `CUSTOMER_HEAD_FRAME`
- Produces:

```ts
// messages.ts: bỏ `topples`
level: (levelId: number, count: number) => string   // 'Màn 2/5'
customers: (left: number) => string                 // 'Khách: 10'
toppleLabel: 'Đổ'
// HudHandlers thêm: levelCount: number; maxTopples: number
// HudView thêm:
/** The number of customers left, ahead of the next `render`. */
countCustomers(left: number): void
/** Blinks the topple that is being used, then greys it out. */
spendTopple(): void
```

- [ ] **Step 1: Sửa test chưa qua** trong `tests/messages.test.ts`

```ts
expect([TEXT.won(3), TEXT.level(3, 5), TEXT.customers(10)]).toEqual(['Qua màn 3', 'Màn 3/5', 'Khách: 10'])
```

- [ ] **Step 2: Chạy** `npm test -- messages`. Expected: FAIL. Sửa `messages.ts`, chạy lại. Expected: PASS.
- [ ] **Step 3: Vẽ thanh trên** trong `HudView.render`: trái là `TEXT.level`; giữa là đầu khách và `TEXT.customers`, neo cố định để không xê dịch khi số giảm; phải là `TEXT.toppleLabel` rồi `maxTopples` hình cách nhau 24, còn thì `topple-on`, dùng rồi thì `topple-off`, hình bên trái còn lâu nhất.
- [ ] **Step 4: Thanh dưới**: bỏ hai dòng chữ. Từ phải sang: "Chơi lại", "Xuất log" (chỉ khi `?log=1`), tiếng, rung. "Xuất log" không còn thay chỗ hai công tắc; sửa chú thích ở `HudHandlers.onExportLog`. Chừa bên trái chỗ của nút "?" 44 px (Task 7): cả năm nút vừa 336 px.
- [ ] **Step 5: Nối vào hoạt ảnh**: khách vừa ngồi lên xe thì `countCustomers`; xe húc vừa chạm xe đầu hàng thì `spendTopple`. `flashTopples` nháy đỏ cả ba hình.
- [ ] **Step 6: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 7: Kiểm trên trình duyệt**: chơi hết màn 2 ở 360 × 560 @3, chụp lúc số khách giảm và lúc lượt đổ nháy; húc khi hết lượt; `?log=1` ở ngang 360 thì các nút không chạm nhau; màn 1920 × 950.
- [ ] **Step 8: Commit** `feat: show level, customers and topples in a status bar`

---

### Task 5: Các bước chỉ dẫn

**Files:**
- Create: `src/session/guide.ts`, `tests/guide.test.ts`
- Modify: `src/rules/types.ts`, `src/rules/level.ts`, `src/levels/levels.json`, `src/session/GameSession.ts`, `src/scenes/Game.ts`
- Test: `tests/level.test.ts`, `tests/session.test.ts`

**Interfaces:**
- Produces:

```ts
// rules/types.ts
export type HintKey = 'tap' | 'match' | 'slots' | 'hold' | 'topple'
/** `car` is where the car the hand points at starts. Only 'tap', 'hold' and 'topple' have one. */
export interface GuideStep { say: HintKey; car?: Cell }
export interface Level { id: number; par: number; queue: string; map: string[]; guide?: GuideStep[] }
// session/guide.ts
/** What has happened in this attempt. Undone moves do not count, previews always do. */
export interface GuideFacts { exits: number; topples: number; previews: number }
export function currentStep(steps: readonly GuideStep[], facts: GuideFacts): GuideStep | null
// GameSession: bỏ `guideCarId`
export interface Hint { say: HintKey; carId: number | null }
get hint(): Hint | null
```

- Dữ liệu trong `levels.json` viết phẳng, hàng và cột đếm từ 0:

```json
"guide": [{ "say": "tap", "row": 0, "col": 5 }, { "say": "match" }, { "say": "slots" }]
"guide": [{ "say": "hold", "row": 1, "col": 5 }, { "say": "topple", "row": 1, "col": 5 }]
```

- Quy tắc xong bước: `tap`, `match`, `slots` xong khi số xe đã ra bãi bằng số bước loại này tính tới nó; `hold` xong khi đã xem trước **hoặc** đã làm đổ; `topple` xong khi đã làm đổ. Bước hiện tại là bước đầu tiên chưa xong.
- `hint` là `null` khi không còn bước, khi ván đã xong, hoặc khi xe của bước đó không còn làm được việc cần dạy (`tap` cần `peek` ra `exit`; `hold`, `topple` cần `topple`).

- [ ] **Step 1: Viết test chưa qua**

```ts
// guide.test.ts
const lesson: GuideStep[] = [{ say: 'tap', car: { row: 0, col: 0 } }, { say: 'match' }, { say: 'slots' }]
test.each([[0, 'tap'], [1, 'match'], [2, 'slots'], [3, undefined]])('after %i exits it says %s', (exits, say) => {
  expect(currentStep(lesson, { exits, topples: 0, previews: 0 })?.say).toBe(say)
})
test('knocking the row over at once also ends the lesson on holding', () => {
  const steps: GuideStep[] = [{ say: 'hold', car: { row: 0, col: 0 } }, { say: 'topple', car: { row: 0, col: 0 } }]
  expect(currentStep(steps, { exits: 5, topples: 0, previews: 0 })?.say).toBe('hold')
  expect(currentStep(steps, { exits: 0, topples: 0, previews: 1 })?.say).toBe('topple')
  expect(currentStep(steps, { exits: 0, topples: 1, previews: 0 })).toBeNull()
})
// session.test.ts
test('level 1 teaches tapping, matching and the waiting slots', () => {
  const { session } = play(1, [4])                       // bị chặn: không tính
  expect(session.hint).toEqual({ say: 'tap', carId: 0 })
  session.tap(0); expect(session.hint).toEqual({ say: 'match', carId: null })
  session.tap(1); expect(session.hint).toEqual({ say: 'slots', carId: null })
  session.tap(2); expect(session.hint).toBeNull()
})
test('level 2 teaches holding, then toppling', () => {
  const { session } = play(2, [0])                       // xe khác ra bãi: vẫn dạy nhấn giữ
  expect(session.hint).toEqual({ say: 'hold', carId: 4 })
  session.preview(4); expect(session.hint).toEqual({ say: 'topple', carId: 4 })
  session.tap(4); expect(session.hint).toBeNull()
})
test.each([3, 4, 5])('level %i has no guide (M-04)', (id) => expect(play(id, []).session.hint).toBeNull())
```

  Thêm:
  - Các test cũ dùng `guideCarId` và `guide: { row, col }` đổi sang `hint` và `[{ say: 'topple', car: { row, col } }]`, giữ nguyên ý. Cú đổ theo chỉ dẫn không tốn sao cả khi đang ở bước `hold` lẫn bước `topple` (M-03).
  - Lùi lại qua một nước ra bãi thì `hint` về đúng bước trước đó; lùi lại sau cú đổ thì về `topple` nếu đã xem trước, về `hold` nếu chưa.
  - Làm theo mọi bàn tay thì thế cờ vẫn thắng được, kiểm bằng `createSolver().isWinnable` cho mọi màn có `guide`.
  - `level.test.ts`: từ chối và nêu tên màn khi `guide` không phải danh sách, `say` lạ, `tap`/`hold`/`topple` thiếu xe hoặc chỉ vào ô trống, `match`/`slots` lại có `row`, `col`.
- [ ] **Step 2: Chạy** `npm test -- guide session level`. Expected: FAIL.
- [ ] **Step 3: Viết `currentStep`, phần đọc `guide` trong `level.ts`, `hint` trong `GameSession`.** `exits` nằm trong `Snapshot` để lùi lại được; số lần xem trước thì không lùi. `Game.ts` tạm dùng `session.hint?.carId ?? null` cho `board.showHand`.
- [ ] **Step 4: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: teach the rules in steps`

---

### Task 6: Chú giữ xe chỉ dẫn

**Files:**
- Create: `src/view/GuideView.ts`
- Modify: `src/view/messages.ts`, `src/view/BoardView.ts`, `src/view/HudView.ts`, `src/scenes/Game.ts`
- Test: `tests/messages.test.ts`, `tests/font.test.ts`

**Interfaces:**
- Consumes: `Hint`, `Layout.hint`, `guideFrame`, `HAND_FRAME`, `HAND_PRESS_FRAME`, `HOLD_FRAMES`, `SMALL_MARK_FRAME`
- Produces:

```ts
// messages.ts
export function hintMessage(say: HintKey, config: RulesConfig): string
TEXT.praise = 'Đúng rồi!'
// BoardView: thay `showHand`
/** Whether a hand below the car would leave the other cars free: 1 for below, -1 for above. */
handSide(carId: number): 1 | -1
// GuideView.ts
export interface GuideTarget { x: number; y: number; side: 1 | -1 }
export class GuideView {
  constructor(scene: Phaser.Scene, config: RulesConfig, onTalk: () => void)
  /** Draws the strip and the hand again. Null for `hint` or `strip` removes both. */
  show(hint: Hint | null, strip: Rect | null, target: GuideTarget | null): void
  /** A move has begun: takes the hand away. Praises until the next `show` if it finished a step. */
  react(isStepDone: boolean): void
}
```

- Câu chữ, với `{ slots: 3, pickable: 2, maxTopples: 3 }`:

| `say` | Câu |
|---|---|
| `tap` | Chạm vào xe này để xe chạy ra đón khách. |
| `match` | Khách lên xe cùng màu mũ. Chỉ 2 người trước rào được đón. |
| `slots` | Xe chưa có khách thì chờ ở đây. Đủ 3 xe mà không ai khớp là thua. |
| `hold` | Xe này bị chặn. Nhấn giữ để xem trước nó sẽ húc đổ những xe nào. |
| `topple` | Giờ chạm để húc: cả hàng đổ sang một ô. Mỗi màn được đổ 3 lần. |

- [ ] **Step 1: Viết test chưa qua** trong `tests/messages.test.ts`: `hintMessage` đúng từng câu trên, và

```ts
/** How many lines a text takes when every letter is 8 pixels wide. */
const lines = (text: string, width: number) => text.split(' ').reduce(({ count, used }, word) => {
  const next = used === 0 ? word.length : used + 1 + word.length
  return next * 8 <= width ? { count, used: next } : { count: count + 1, used: word.length }
}, { count: 1, used: 0 }).count
test.each(HINT_KEYS)('the words for %s fit the strip', (say) => {
  expect(lines(hintMessage(say, game.config), 286)).toBeLessThanOrEqual(2)
})
```

  `font.test.ts` thêm mọi câu này vào `shown`.
- [ ] **Step 2: Chạy** `npm test -- messages font`. Expected: FAIL. Viết câu chữ, chạy lại. Expected: PASS.
- [ ] **Step 3: Viết `GuideView`**, tạo sau `BoardView` và trước `Overlay`:
  - `drawPanel` 348 × 50, cách mép trên của dải 1 px, giữa màn hình; chân dung ở (7, 4) trong khung, chữ từ x = 53, rộng 286; một dòng thì căn giữa theo chiều cao.
  - Câu mới: chân dung đổi `talk`/`point` mỗi 120 ms trong khoảng 1 giây rồi dừng ở `point`, và gọi `onTalk` một lần. Vẽ lại cùng một câu (đổi cỡ màn hình, chạm trượt) thì không nói lại.
  - Khen: mặt `cheer`, câu `TEXT.praise`.
  - Bàn tay: `tap`, `topple`, `match`, `slots` nhấp nhô như cũ. `hold` thì lặp bằng một tween duy nhất: tay nhấc 450 ms, rồi tay nhấn cùng vòng `hold-1` → `hold-4`, mỗi nấc 150 ms, giữ nấc cuối thêm 150 ms.
  - `match` có thêm `mark-small` quanh từng khách đón được.
- [ ] **Step 4: Nối vào `Game.ts`**: hàm `showHint()` tính đích của bàn tay rồi gọi `guide.show`. Đích của xe là mép dưới hoặc trên xe theo `handSide`; của `match` là dưới chân, giữa hai khách trước rào; của `slots` là tâm chỗ chờ trống đầu tiên. Gọi `showHint()` trong `onSettled`, và khi xem trước kết thúc mà không có hoạt ảnh nào chạy. Gọi `guide.react` trong `tapCar` và ngay sau khi hiện xem trước; "xong bước" là `hint?.say` khác trước. `onTalk` phát tiếng `talk`.
- [ ] **Step 5: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 6: Kiểm trên trình duyệt**, chụp từng câu ở 360 × 560 @3 và 390 × 664 @3:
  - Làm theo chỉ dẫn hết màn 1 rồi màn 2.
  - Màn 2: chạm luôn không nhấn giữ; cho xe khác ra trước; nhấn giữ một xe khác.
  - Màn 1: chạm 3 xe cách nhau 60 ms, sau khi mọi thứ dừng thì không còn bàn tay hay "Đúng rồi!".
  - Đổi cỡ màn hình và bấm "Chơi lại" giữa bài; thua màn 2 rồi "Lùi lại"; tải lại trang.
  - Màn 3: không có dải chỉ dẫn, không bàn tay.
- [ ] **Step 7: Commit** `feat: let the parking guard teach the game`

---

### Task 7: Bảng "Cách chơi"

**Files:**
- Create: `src/view/HelpPanel.ts`
- Modify: `src/view/HudView.ts`, `src/view/messages.ts`, `src/session/GameSession.ts`, `src/scenes/Game.ts`
- Test: `tests/messages.test.ts`, `tests/font.test.ts`, `tests/session.test.ts`

**Interfaces:**
- Produces:

```ts
// messages.ts
TEXT.help = 'Cách chơi'; TEXT.nextPage = 'Tiếp'; TEXT.close = 'Đóng'; TEXT.play = 'Chơi thôi'
export function helpPages(config: RulesConfig): [string, string, string, string]
// GameSession
| { type: 'help'; during: 'playing' | 'lost' | 'won' }
logHelp(): void
// HudHandlers thêm: onHelp: (downTime: number) => void
// HelpPanel.ts, tạo sau Overlay
export class HelpPanel {
  constructor(scene: Phaser.Scene, config: RulesConfig)
  readonly isOpen: boolean
  open(layout: Layout): void      // luôn từ trang 1
  redraw(layout: Layout): void    // giữ trang đang xem
  close(): void
}
```

| Trang | Hình ghép từ khung có sẵn | Câu |
|---|---|---|
| 1 | Xe cam chạy sang phải, vệt đường, khách mũ cam | Chạm xe để xe chạy thẳng ra. Khách trước rào lên xe cùng màu mũ. |
| 2 | Ba chỗ chờ, hai chỗ đầu có xe khác màu | Xe chưa có khách thì vào chỗ chờ. Đủ 3 xe mà không ai khớp là thua. |
| 3 | Xe húc, ba xe `lie`, `tilt`, đứng, ô trống có `mark` | Húc ngang thì cả hàng xe đổ sang một ô, nếu phía sau còn trống. Mỗi màn đổ được 3 lần. |
| 4 | Xe húc với tay đang nhấn và vòng `hold-4`, xe bị húc, bóng `ghost` ở ô kế | Nhấn giữ một xe để xem trước nó chạy tới đâu, hay sẽ làm đổ xe nào. |

- [ ] **Step 1: Viết test chưa qua**: đúng 4 câu trên; mỗi câu tối đa 3 dòng ở bề ngang 300; `font.test.ts` thêm mọi chữ mới; `logHelp()` ghi `during` theo trạng thái lúc gọi, kể cả khi việc trễ chạy sau đó.
- [ ] **Step 2: Chạy** `npm test`. Expected: FAIL. Viết phần chữ và sự kiện, chạy lại. Expected: PASS.
- [ ] **Step 3: Viết `HelpPanel`**: `drawPanel` 320 × 244 giữa vùng từ dưới chỗ chờ tới thanh dưới, đúng như ảnh mục tiêu: tiêu đề `ui-bold`; ô cảnh 300 × 76 màu sân; câu chữ rộng 300; 4 chấm vuông 6 px; hai nút 142 × 44. Trang cuối thì nút chính là `TEXT.play` và đóng bảng. Dưới cùng là một vùng chạm phủ hết canvas, để không nút nào phía sau nhận chạm.
- [ ] **Step 4: Nút "?"** ở mép trái thanh dưới, cùng kiểu với hai công tắc. Tách phần xếp nút: một nhóm trái, một nhóm phải.
- [ ] **Step 5: Nối vào `Game.ts`**: khi mở thì bỏ mọi ngón đang nhấn; đang có hoạt ảnh thì vẽ ngay trạng thái mới nhất rồi mới mở, nên không gì chạy phía sau. Bảng đang mở thì sân không nhận chạm. Đổi cỡ màn hình thì `redraw`. Đóng bảng thì bảng thắng thua hoặc chỉ dẫn phía sau vẫn đúng như trước.
- [ ] **Step 6: Chạy** `npm test && npx tsc`. Expected: PASS.
- [ ] **Step 7: Kiểm trên trình duyệt**: chụp 4 trang ở 360 × 524 @3 và 390 × 664 @3; mở khi hàng xe đang đổ; mở bằng ngón thứ hai khi ngón đầu đang nhấn giữ xe; mở khi bảng thua đang hiện rồi đóng và bấm "Lùi lại"; đổi cỡ khi đang ở trang 3; chạm vào "Chơi lại" phía sau bảng thì không có gì xảy ra; nhật ký có đúng số sự kiện `help`.
- [ ] **Step 8: Commit** `feat: add a how-to-play panel`

---

### Task 8: Tài liệu yêu cầu và nghiệm thu

Người điều phối làm, không giao cho subagent: cần quyền sửa tài liệu gốc.

- [ ] **Step 1: Sửa tài liệu gốc** `https://claude.ai/artifact/QUjHNqvcujUPxGtvdNWAsP` ngay tại chỗ, mỗi mục một dòng ở "Lịch sử thay đổi", rồi chép cùng chỗ sửa vào `docs/superpowers/specs/2026-12-24-do-ca-dan-design.md` và cập nhật số rev:
  - Bảng vùng màn hình: thêm "Thanh trên" (số màn, số khách còn lại, lượt đổ) và "Dải chỉ dẫn"; "Thanh dưới" là nút "?", rung, tiếng, chơi lại.
  - G-05: "Chỉ dẫn gồm hình bàn tay và một câu ngắn của chú giữ xe, tối đa hai dòng, không chặn thao tác của người chơi."
  - Thêm G-07 (Phải): "Nút '?' mở lại cách chơi bất cứ lúc nào."
  - M-02: màn 2 dạy nhấn giữ rồi mới dạy làm đổ. Thêm M-05 (Phải): "Màn 1 chỉ dẫn chạm xe, ghép màu và chỗ chờ."
  - Mục tiêu "Hiểu luật không cần giải thích": ghi rõ là không có người giải thích, chỉ dẫn trong game thì được.
  - Mục hình ảnh: nền có chất liệu và gờ sáng tối, khung gỗ, bóng đổ, đồ vật quanh sân không phải vật cản.
  - Danh sách tài nguyên, sự kiện "Mở hướng dẫn" (đang chơi, sau khi thua hay thắng), trường `guide` trong dữ liệu màn.
- [ ] **Step 2: Chạy** `npm run build`. Expected: PASS, dưới 5 MB.
- [ ] **Step 3: Nghiệm thu trên bản build**, các phần độc lập chạy song song:
  - Thắng cả 5 màn ở 360 × 560 @2, 390 × 663 @3 và 412 × 785 @2.625, console không lỗi.
  - Phép đo pixel đều, có cả lúc chú giữ xe đang nói và lúc bảng "Cách chơi" đang mở.
  - Ngắt mạng sau lần mở đầu: đủ hình, đủ 8 tiếng.
  - Tốc độ khi giảm CPU 4 lần, đổ hàng dài nhất màn 5: 95% số lần `game.step` dưới 8 ms, kể cả ở 1920 × 950, nơi có nhiều gạch nhất.
- [ ] **Step 4: Commit** `docs: bring the spec in line with the HUD and the guide`, đẩy nhánh và mở PR vào `master`. Merge là deploy, nên chờ chủ dự án.
- [ ] **Step 5: Chủ dự án thử trên điện thoại thật**, và đưa cho một người chưa biết game chơi màn 1–2 mà không nói gì.

## Kiểm tra trên trình duyệt

Dùng `puppeteer-core` ở thư mục tạm và `/usr/bin/google-chrome`, mỗi kịch bản một browser context, chạy song song, mỗi lần chạy khoảng một phút. Vị trí chạm một xe tính bằng `pixelScale`, `computeLayout` và `cellCenter` như ở cuối `2026-12-24-ban-pixel.md`; từ Task 2 phải truyền thêm `hasHint` của màn. Ảnh chụp thì phải mở ra xem.

**Phép đo pixel đều:** chụp ở 360×560@2, 360×560@3, 375×553@2, 390×663@3, 393×700@2.75, 412×785@2.625, 360×524@3, 430×740@3, 1920×950@1. Trên mỗi hàng ngang, độ dài mọi đoạn cùng màu phải chia hết cho `round(zoom * dpr)`; cho phép lệch ở nhiều nhất một hàng hoặc một cột.
