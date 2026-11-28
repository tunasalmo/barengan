-- Barengan — 08_notif_link: perbaiki link notifikasi yang menunjuk subpath non-route
--
-- MASALAH: beberapa notifikasi (member_joined, budget_changed, targets_changed)
-- menyimpan link `/plans/<uuid>/members|budget|contributions`. Aplikasi hanya punya
-- route `/plans/[id]`, sehingga klik notifikasi → 404.
--
-- Perbaikan dua lapis:
--   1) koreksi data baris lama,
--   2) trigger BEFORE INSERT/UPDATE yang selalu menormalkan link menjadi `/plans/<uuid>`
--      (mencakup fungsi lama di database yang belum diperbarui).

update public.notifications
set link = '/' || (regexp_match(link, 'plans/[0-9a-f-]{36}'))[1]
where link ~ '/plans/.+/(budget|contributions|members)$';

create or replace function public.normalize_notification_link()
returns trigger language plpgsql as $$
declare
  m text;
begin
  m := (regexp_match(coalesce(new.link, ''), 'plans/[0-9a-f-]{36}'))[1];
  if m is not null then
    new.link := '/' || m;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_normalize_notif_link on public.notifications;
create trigger trg_normalize_notif_link
  before insert or update on public.notifications
  for each row execute function public.normalize_notification_link();