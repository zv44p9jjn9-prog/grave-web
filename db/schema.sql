-- GRAVE prototype database (Cloudflare D1 / SQLite). Safe to run more than once.
create table if not exists user_management (
  id text primary key,
  full_name text,
  email text not null unique,
  password_hash text not null,
  role text not null default 'user' check (role in ('user','admin')),
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  is_admin_applicant integer not null default 1,
  email_verified integer not null default 1,
  phone text,
  avatar_color text,
  notify_new_feedback integer not null default 1,
  last_active text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references user_management(id) on delete cascade,
  expires_at integer not null
);
create table if not exists grave_management (
  id integer primary key autoincrement,
  plot_no text not null unique,
  section text,
  occupant text,
  birth_date text,
  death_date text,
  burial_date text,
  epitaph text,
  status text not null default 'available' check (status in ('available','occupied','reserved')),
  latitude real,
  longitude real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists qr_management (
  id integer primary key autoincrement,
  qr_id text not null unique,
  linked_plot integer references grave_management(id) on delete cascade,
  link text,
  status text not null default 'active' check (status in ('active','inactive')),
  scan_count integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists feedback_management (
  id integer primary key autoincrement,
  name text,
  email text,
  message text,
  rating integer,
  status text not null default 'open',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists announcement_management (
  id integer primary key autoincrement,
  title text not null,
  body text not null,
  category text not null default 'General notice',
  starts_on text,
  ends_on text,
  pinned integer not null default 0,
  status text not null default 'draft',
  author text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists activity_log (
  id integer primary key autoincrement,
  user_id text,
  action text not null,
  description text,
  actor_name text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
create table if not exists cemetery_info (
  id integer primary key check (id = 1),
  name text, tagline text, address text, contact_email text,
  contact_phone text, office_hours text, visitor_note text
);
