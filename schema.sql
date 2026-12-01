-- รันใน Supabase Dashboard > SQL Editor

-- ตารางข้อมูลผู้ลงทะเบียน (ผูกกับ Supabase Auth)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  student_id text,
  full_name text,
  department text,
  email text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- ตารางปฏิทินกิจกรรม
create table public.activities (
  id bigint generated always as identity primary key,
  activity_name text not null,
  activity_date date not null,
  location text,
  description text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.activities enable row level security;

-- สร้างแถว profiles อัตโนมัติเมื่อมีผู้สมัครใหม่ (role เป็น 'user' เสมอ)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, student_id, department)
  values (new.id, new.email,
          new.raw_user_meta_data ->> 'full_name',
          new.raw_user_meta_data ->> 'student_id',
          new.raw_user_meta_data ->> 'department');
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.activities to authenticated;

-- profiles: ผู้ใช้อ่านได้เฉพาะแถวของตัวเอง (ไม่มี policy แก้ไข จึงเปลี่ยน role ตัวเองไม่ได้)
create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

-- activities: ผู้ใช้ที่เข้าสู่ระบบแล้วอ่านได้ทุกคน
create policy "members read activities" on public.activities
  for select to authenticated using (true);

-- activities: เฉพาะ admin เพิ่ม/แก้ไข/ลบได้
create policy "admin insert activities" on public.activities
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "admin update activities" on public.activities
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

create policy "admin delete activities" on public.activities
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin'));

-- ข้อมูลตัวอย่างสำหรับทดสอบ
insert into public.activities (activity_name, activity_date, location, description) values
  ('ปฐมนิเทศนักศึกษาใหม่', current_date + 3, 'หอประชุมวิทยาลัย', 'แนะนำวิทยาลัยและแผนกวิชาสำหรับนักศึกษาใหม่'),
  ('กีฬาสีภายในวิทยาลัย', current_date + 10, 'สนามกีฬากลาง', 'แข่งขันกีฬาระหว่างสีและแผนกวิชา'),
  ('เปิดบ้านงานอาชีวศึกษา', current_date - 5, 'อาคารเรียนช่าง', 'จัดแสดงผลงานนักเรียนช่างและแนะแนวการศึกษา');

-- ตั้งผู้ดูแลระบบคนแรก (สมัครสมาชิกก่อน แล้วค่อยรันคำสั่งนี้ด้วยอีเมลของคุณ)
-- update public.profiles set role = 'admin' where email = 'your-email@example.com';
