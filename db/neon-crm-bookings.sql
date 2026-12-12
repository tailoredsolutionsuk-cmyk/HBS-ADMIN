-- Dedicated HBS Admin Neon database only.
begin;
create schema if not exists crm;
revoke all on schema crm from public;
create table if not exists crm.imported_bookings (
  client_key text not null,
  source text not null,
  source_booking_id uuid not null,
  source_created_at timestamptz not null,
  booking_date date not null,
  booking_time_local text not null,
  service_names text[] not null,
  source_status text,
  owner_status text,
  owner_job_status text,
  imported_at timestamptz not null default now(),
  primary key (client_key, source, source_booking_id)
);
alter table crm.imported_bookings add column if not exists owner_job_status text;
revoke all on crm.imported_bookings from public;
create index if not exists imported_bookings_client_date_idx
  on crm.imported_bookings (client_key, booking_date desc);
commit;
