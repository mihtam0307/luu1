-- =========================================================
-- TPHAT CLOUD — Multi-Drive Pool Schema (Supabase / Postgres)
-- =========================================================

-- Người dùng TPhat Cloud (tách biệt hoàn toàn với các acc Gmail dùng làm kho)
create table if not exists app_users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  uid text unique not null,          -- ví dụ TP-A8F32K
  password_hash text not null,
  role text not null default 'USER', -- USER | OWNER
  bio text,
  link text,
  storage_limit_bytes bigint not null default 2147483648, -- 2GB mặc định
  created_at timestamptz not null default now()
);

-- Các tài khoản Google Drive được OWNER nạp vào pool để làm kho chứa
create table if not exists drive_accounts (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  refresh_token text not null,       -- mã hoá ở tầng app trước khi insert
  access_token text,
  access_token_expires_at timestamptz,
  quota_total_bytes bigint not null default 16106127360, -- ~15GB
  quota_used_bytes bigint not null default 0,             -- cache, đồng bộ định kỳ
  root_folder_id text,               -- folder gốc app tạo trên Drive này
  status text not null default 'active', -- active | full | revoked
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- Folder logic của user (không phải folder thật trên Drive; ánh xạ 1-1 với 1 Drive folder)
create table if not exists folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  name text not null,
  parent_id uuid references folders(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- File metadata — trỏ tới đúng Drive account + file id thật trên Drive đó
create table if not exists files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  folder_id uuid references folders(id) on delete set null,
  name text not null,
  size_bytes bigint not null,
  mime_type text,
  drive_account_id uuid not null references drive_accounts(id),
  drive_file_id text not null,       -- id file thật trên Google Drive
  favorite boolean not null default false,
  trashed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Quan hệ bạn bè giữa các user trong app (không liên quan gì tới Google Drive)
create table if not exists friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  friend_id uuid not null references app_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, friend_id)
);

-- Báo lỗi / hỗ trợ gửi từ user
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  content text not null,
  status text not null default 'open', -- open | resolved
  created_at timestamptz not null default now()
);

create index if not exists idx_files_user on files(user_id);
create index if not exists idx_files_folder on files(folder_id);
create index if not exists idx_drive_accounts_status on drive_accounts(status);

-- View tiện tra cứu dung lượng còn trống của cả pool
create or replace view drive_pool_capacity as
select
  id,
  email,
  quota_total_bytes - quota_used_bytes as free_bytes,
  status
from drive_accounts
where status = 'active'
order by free_bytes desc;
