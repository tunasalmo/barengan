-- Barengan — seed: kategori + template bawaan (PRD v1.2 §6.2D)
-- Idempoten: aman dijalankan ulang. Estimasi = kisaran wajar, bukan harga tetap.

insert into public.categories (name, type, is_active) values
  ('Travel & Vacation', 'both', true),
  ('Food & Hangout', 'both', true),
  ('Event & Celebration', 'both', true),
  ('Living & Household', 'both', true),
  ('Shopping Together', 'both', true),
  ('Transportation', 'both', true),
  ('Custom Plan', 'both', true)
on conflict (name, type) do nothing;

-- Helper seed template + item (idempoten by name)
do $$
declare
  c_travel uuid; c_food uuid; c_event uuid; c_living uuid;
  c_shopping uuid; c_transport uuid; c_custom uuid;
  t_id uuid;
begin
  select id into c_travel from public.categories where name = 'Travel & Vacation' and type = 'both';
  select id into c_food from public.categories where name = 'Food & Hangout' and type = 'both';
  select id into c_event from public.categories where name = 'Event & Celebration' and type = 'both';
  select id into c_living from public.categories where name = 'Living & Household' and type = 'both';
  select id into c_shopping from public.categories where name = 'Shopping Together' and type = 'both';
  select id into c_transport from public.categories where name = 'Transportation' and type = 'both';
  select id into c_custom from public.categories where name = 'Custom Plan' and type = 'both';

  -- Liburan ke Bali
  if not exists (select 1 from public.plan_templates where name = 'Liburan ke Bali') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_travel, 'Liburan ke Bali', 'Trip 3 hari 2 malam untuk 4 orang: tiket, penginapan, konsumsi, dan wisata.', 4, 6000000, 10000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Transportasi (tiket PP)', 2000000, 0),
      (t_id, 'Penginapan 2 malam', 1500000, 1),
      (t_id, 'Konsumsi', 1000000, 2),
      (t_id, 'Tiket wisata', 1000000, 3),
      (t_id, 'Dana cadangan', 500000, 4);
  end if;

  -- Trip ke Bandung
  if not exists (select 1 from public.plan_templates where name = 'Trip ke Bandung') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_travel, 'Trip ke Bandung', 'Akhir pekan di Bandung untuk 4 orang: transportasi, penginapan, dan kuliner.', 4, 2000000, 4000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Transportasi', 800000, 0),
      (t_id, 'Penginapan 1 malam', 700000, 1),
      (t_id, 'Konsumsi & kuliner', 600000, 2),
      (t_id, 'Wisata', 400000, 3),
      (t_id, 'Dana cadangan', 300000, 4);
  end if;

  -- Makan Bersama
  if not exists (select 1 from public.plan_templates where name = 'Makan Bersama') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_food, 'Makan Bersama', 'Makan malam bersama teman: patungan rata atau sesuai pesanan.', 6, 300000, 1500000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Makanan & minuman', 600000, 0),
      (t_id, 'Pajak & layanan', 100000, 1),
      (t_id, 'Dana cadangan', 50000, 2);
  end if;

  -- Nongkrong
  if not exists (select 1 from public.plan_templates where name = 'Nongkrong') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_food, 'Nongkrong', 'Ngopi atau nongkrong santai bersama, patungan ringan.', 5, 100000, 500000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Kopi & camilan', 250000, 0),
      (t_id, 'Dana cadangan', 50000, 1);
  end if;

  -- Birthday Party
  if not exists (select 1 from public.plan_templates where name = 'Birthday Party') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_event, 'Birthday Party', 'Patungan pesta ulang tahun: kue, dekorasi, konsumsi, dan hadiah bersama.', 8, 500000, 3000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Kue ulang tahun', 350000, 0),
      (t_id, 'Dekorasi', 250000, 1),
      (t_id, 'Konsumsi', 600000, 2),
      (t_id, 'Hadiah bersama', 300000, 3),
      (t_id, 'Dana cadangan', 100000, 4);
  end if;

  -- Graduation Party
  if not exists (select 1 from public.plan_templates where name = 'Graduation Party') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_event, 'Graduation Party', 'Perayaan kelulusan bersama: sewa tempat, konsumsi, dan dokumentasi.', 10, 1000000, 5000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Sewa tempat', 1000000, 0),
      (t_id, 'Konsumsi', 1200000, 1),
      (t_id, 'Dokumentasi', 500000, 2),
      (t_id, 'Dekorasi', 300000, 3),
      (t_id, 'Dana cadangan', 200000, 4);
  end if;

  -- Patungan Kos
  if not exists (select 1 from public.plan_templates where name = 'Patungan Kos') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_living, 'Patungan Kos', 'Iuran bulanan penghuni kos/kontrakan: listrik, air, internet, dan kebutuhan bersama.', 4, 500000, 2000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Listrik', 400000, 0),
      (t_id, 'Air', 150000, 1),
      (t_id, 'Internet', 300000, 2),
      (t_id, 'Kebutuhan bersama', 250000, 3),
      (t_id, 'Dana cadangan', 100000, 4);
  end if;

  -- Belanja Bulanan
  if not exists (select 1 from public.plan_templates where name = 'Belanja Bulanan') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_living, 'Belanja Bulanan', 'Belanja kebutuhan bulanan bersama untuk rumah/kos.', 3, 500000, 2500000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Bahan makanan', 800000, 0),
      (t_id, 'Perlengkapan rumah', 300000, 1),
      (t_id, 'Dana cadangan', 100000, 2);
  end if;

  -- Beli Barang Kolektif
  if not exists (select 1 from public.plan_templates where name = 'Beli Barang Kolektif') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_shopping, 'Beli Barang Kolektif', 'Pembelian barang bersama (gadget, furnitur, dll.) plus ongkir, dibagi rata.', 5, 1000000, 10000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Harga barang', 3000000, 0),
      (t_id, 'Ongkos kirim', 150000, 1),
      (t_id, 'Dana cadangan', 100000, 2);
  end if;

  -- Sewa Mobil
  if not exists (select 1 from public.plan_templates where name = 'Sewa Mobil') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_transport, 'Sewa Mobil', 'Sewa mobil bersama untuk perjalanan: sewa, BBM, tol, dan parkir.', 5, 800000, 3000000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Sewa mobil', 900000, 0),
      (t_id, 'BBM', 400000, 1),
      (t_id, 'Tol & parkir', 200000, 2),
      (t_id, 'Dana cadangan', 100000, 3);
  end if;

  -- Patungan Bensin
  if not exists (select 1 from public.plan_templates where name = 'Patungan Bensin') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_transport, 'Patungan Bensin', 'Patungan BBM untuk perjalanan bersama (nebeng bareng).', 4, 100000, 500000)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'BBM', 200000, 0),
      (t_id, 'Tol & parkir', 100000, 1);
  end if;

  -- Rencana Bebas
  if not exists (select 1 from public.plan_templates where name = 'Rencana Bebas') then
    insert into public.plan_templates (category_id, name, description, est_members, est_budget_min, est_budget_max)
    values (c_custom, 'Rencana Bebas', 'Mulai dari nol: susun sendiri rincian budget sesuai kebutuhan kelompokmu.', 4, 0, 0)
    returning id into t_id;
    insert into public.plan_template_items (template_id, name, est_amount, sort_order) values
      (t_id, 'Kebutuhan utama', 0, 0),
      (t_id, 'Dana cadangan', 0, 1);
  end if;
end;
$$;