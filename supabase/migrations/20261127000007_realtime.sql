-- Barengan — 07_realtime: aktifkan Realtime untuk notifikasi & saldo live
--
-- Menambahkan tabel ke publication `supabase_realtime` sehingga perubahan baris
-- (insert/update/delete) dikirim sebagai event postgres_changes ke klien.
-- Keamanan tetap dibatasi RLS: baris hanya diterima pengguna yang bisa SELECT
-- baris tersebut (mis. notifikasi miliknya, atau data plan tempatnya anggota).
--
-- Idempoten: tabel yang sudah terdaftar dilewati.

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'public.plans',
    'public.plan_members',
    'public.contributions',
    'public.expenses',
    'public.settlements',
    'public.notifications'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = split_part(tbl, '.', 2)
    ) then
      execute format('alter publication supabase_realtime add table %s', tbl);
    end if;
  end loop;
end;
$$;