# TPhat Cloud — Multi-Drive Pool Backend

Kiến trúc: nhiều acc Google Drive (mỗi acc ~15GB free) được gộp thành 1 "pool" dung lượng chung.
User của TPhat Cloud không biết/không quan tâm file mình nằm ở acc Drive nào — hệ thống tự chọn.

## Cách hoạt động

```
Owner connect nhiều acc Gmail (1 lần/acc, qua OAuth)
        ↓
Mỗi acc → 1 dòng trong bảng drive_accounts (refresh_token lưu server)
        ↓
User upload file
        ↓
pickDriveForUpload() chọn acc còn đủ chỗ (round-robin)
        ↓
File thật nằm trên Drive của acc đó, metadata lưu trong Supabase
        ↓
Download/Delete → tra metadata để biết dùng token của acc nào
```

## Setup

### 1. Google Cloud Console
- Tạo OAuth Client ID (Web application)
- Bật Google Drive API
- Redirect URI: `https://yourapp.com/api/admin/drive-accounts/callback`
- Scope cần: `https://www.googleapis.com/auth/drive`

### 2. Supabase
```bash
# Chạy trong SQL Editor của Supabase project
cat supabase_schema.sql
```

### 3. Biến môi trường (.env.local)
```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxxxx        # KHÔNG expose ra client, chỉ dùng ở server
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxx
GOOGLE_REDIRECT_URI=https://yourapp.com/api/admin/drive-accounts/callback

JWT_SECRET=xxxxx                       # openssl rand -base64 48
ENCRYPTION_KEY=xxxxx                   # openssl rand -hex 32  (đúng 64 ký tự hex)
CRON_SECRET=xxxxx                      # chuỗi bất kỳ, dùng để bảo vệ /api/cron/sync-quota
```

### 4. Cài dependencies
```bash
npm install
```

### 5. Tạo tài khoản Owner đầu tiên
```bash
npm run seed:owner
```
Script này tạo tài khoản **Owner** — username `TPhat`, mật khẩu đã đặt sẵn trong `scripts/seed-owner.ts` (chỉ lưu dạng hash bcrypt trong DB, không lưu plaintext ở đâu khác). Muốn đổi mật khẩu Owner sau này, sửa `OWNER_PASSWORD` trong file đó rồi chạy lại lệnh trên — script tự update nếu tài khoản đã tồn tại.

### 6. Thêm acc Drive vào pool (bắt buộc đăng nhập bằng Owner trước)
```
GET /api/admin/drive-accounts/connect
```
→ redirect sang Google consent → chọn acc Gmail muốn thêm → callback tự tạo folder
`TPhatCloud` trên acc đó, mã hoá refresh_token, và lưu vào pool.

Lặp lại cho từng acc Gmail muốn gộp vào kho.

### 7. Cron đồng bộ quota
Trỏ Vercel Cron (hoặc cron-job.org) gọi mỗi 6 tiếng:
```
GET https://yourapp.com/api/cron/sync-quota
Header: Authorization: Bearer <CRON_SECRET>
```

## API tổng hợp

| Method | Route | Auth | Mô tả |
|---|---|---|---|
| POST | `/api/auth/register` | - | Tạo tài khoản, tự đăng nhập |
| POST | `/api/auth/login` | - | Đăng nhập, set cookie session |
| GET | `/api/admin/drive-accounts/connect` | OWNER | Bắt đầu OAuth thêm acc Drive |
| GET | `/api/admin/drive-accounts/callback` | OWNER | Google redirect về đây |
| POST | `/api/files/upload` | user | Upload file (multipart) |
| GET | `/api/files/list` | user | List file/folder trong 1 thư mục |
| GET | `/api/files/:id/download` | chủ file hoặc OWNER | Tải file |
| PATCH | `/api/files/:id` | chủ file hoặc OWNER | Sửa tên/favorite/trashed/di chuyển |
| DELETE | `/api/files/:id` | chủ file hoặc OWNER | Xoá vĩnh viễn |
| POST | `/api/folders` | user | Tạo thư mục |
| GET | `/api/friends` | user | Danh sách bạn bè |
| POST | `/api/friends` | user | Thêm bạn (theo username hoặc UID) |
| DELETE | `/api/friends/:friendId` | user | Xoá bạn (không xoá được Owner) |
| GET | `/api/profile` | user | Xem hồ sơ + dung lượng đã dùng |
| PATCH | `/api/profile` | user | Sửa bio/link |
| POST | `/api/support` | user | Gửi báo lỗi |
| GET | `/api/support` | OWNER | Xem toàn bộ ticket hỗ trợ |
| GET | `/api/cron/sync-quota` | CRON_SECRET | Đồng bộ quota thật từ Google |

## Trạng thái các Phase

- [x] Phase 1 — Account system (register/login/session)
- [x] Phase 2 — Multi-Drive Pool (connect nhiều acc Gmail, chọn Drive tự động)
- [x] Phase 3 — File Manager (upload/download/list/move/favorite/trash)
- [x] Phase 4 — Social (friends, profile, support)
- [x] Phase 5 — Frontend (login/register, sidebar responsive, dashboard, file manager với upload/search/favorite/trash)

## Việc cần làm tiếp

- [ ] Trang Favorites/Trash/Friends/Profile/Support (UI chưa làm — API đã có sẵn ở bảng trên, chỉ cần copy pattern của `app/(app)/files/page.tsx`)
- [ ] Modal xác nhận trước khi xoá vĩnh viễn / rời bạn bè
- [ ] Giới hạn kích thước upload nếu dùng Vercel (body size limit ~4.5MB trên Hobby plan) — file lớn hơn cần upload trực tiếp lên Drive qua resumable upload từ client, không qua server route
- [ ] Rate limit cho `/api/auth/login` để chống brute-force
