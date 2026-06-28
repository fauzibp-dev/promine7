-- Gunakan setelah akun dibuat dari halaman Register.
-- Ganti email di bawah dengan email akun yang ingin dijadikan Super Admin atau Admin.

-- Jadikan Super Admin:
update public.profiles
set role = 'super_admin', updated_at = now()
where email = 'ganti-email@domain.com';

-- Alternatif role admin biasa:
-- update public.profiles
-- set role = 'admin_platform', updated_at = now()
-- where email = 'ganti-email@domain.com';
