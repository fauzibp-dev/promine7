# DataMine Studio Pro v1 Final

**DataMine Studio Pro v1** adalah platform data mining no-code berbasis **Next.js + Vercel + Supabase** untuk dataset tabular CSV/Excel. Sistem ini tidak lagi fokus ke olahraga; user dapat mengunggah dataset apa pun yang berbentuk tabel, memilih target prediksi, memilih fitur, menjalankan beberapa algoritma, menghitung metrik evaluasi, membuat prediksi, dan menyimpan workspace ke Supabase.

## Highlight Pro v1

### User Workspace
- Upload dataset `.csv`, `.xlsx`, `.xls`.
- Preview dataset dinamis sesuai file user.
- Deteksi kolom otomatis: numeric, categorical, text, date, identifier, empty.
- Deteksi kandidat target dan kandidat fitur.
- Data quality score.
- Insight otomatis dan warning kualitas data.
- Smart Data Preparation: membaca data mentah, membuat fitur turunan aman, menghapus duplikat/missing rows opsional, dan export data olahan.
- Auto feature engineering generik:
  - IMT/BMI dari tinggi badan + berat badan.
  - Tahun/bulan dari kolom tanggal.
  - Total dari harga × jumlah jika kolom tersedia.
- Leak Guard: target, label turunan, identifier, dan fitur bocor diblokir dari training.
- Pilih target prediksi.
- Pilih fitur input.
- Pilih algoritma:
  - Decision Tree
  - Random Forest
  - Naive Bayes
  - Gradient Boosted Tree
  - Bandingkan semua model
- Metode evaluasi:
  - Stratified Split Validation 50:50, 70:30, 80:20, 90:10 dengan seed tetap 42.
  - Stratified 5-Fold Cross Validation.
  - Stratified 10-Fold Cross Validation.
  - Training Set Evaluation, hanya untuk cek overfit, bukan akurasi utama.
- Akurasi realtime dari dataset aktif.
- Precision, recall, F1-score.
- Confusion matrix dinamis.
- Feature importance.
- Prediksi tunggal dengan form otomatis dari fitur aman dataset.
- Prediksi massal di section terpisah, dengan template, preview hasil, confidence, distribusi prediksi, dan download hasil CSV.
- Export dataset, metrics CSV, dan report JSON.
- AI-style summary untuk laporan.

### Cloud / Production Foundation
- Supabase Auth login/register/logout.
- Profile role foundation.
- Project workspace.
- Simpan dataset aktif ke Supabase:
  - `datasets`
  - `dataset_columns`
  - `dataset_rows`
- Simpan training sebagai `analysis_jobs`.
- Simpan hasil model ke `model_results`.
- Simpan riwayat prediksi ke `prediction_histories`.
- Audit log untuk aksi penting.
- Admin stats dari Supabase.
- RLS schema lengkap agar data user private.

### Admin Control Center
- Dashboard admin.
- User management concept.
- Dataset governance.
- Upload history.
- Training jobs.
- Model registry.
- Algorithm manager.
- Report manager.
- Security & governance.
- Monitoring system.
- Error logs foundation.
- Audit log foundation.
- Settings foundation.

## Stack

- Next.js 15
- React 18
- TypeScript
- Recharts
- XLSX parser
- Supabase JS v2
- Supabase Auth
- Supabase Postgres + RLS
- Vercel-ready config

## Struktur Folder

```txt
app/
  layout.tsx
  page.tsx
  globals.css

lib/
  generic-ml.ts      # engine data profiling, preprocessing, training, evaluation, prediction
  supabase.ts        # auth, project, dataset, job, result, prediction, audit helpers

database/
  supabase_schema.sql

public/templates/
  demo_kelulusan_siswa.csv
  template_klasifikasi_umum.csv
```

## Setup Local

```bash
npm install
npm run dev
```

Buka:

```txt
http://localhost:3000
```

## Setup Supabase

1. Buat project Supabase.
2. Buka **SQL Editor**.
3. Jalankan file:

```txt
database/supabase_schema.sql
```

4. Ambil env dari Supabase dashboard:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
```

5. Masukkan ke `.env.local` untuk local development atau ke **Vercel Environment Variables** untuk production.

## Deploy Vercel

1. Push project ke GitHub.
2. Import repository di Vercel.
3. Tambahkan environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

4. Deploy.

## Validasi Model dan Perbandingan dengan Tools Lain

Website ini tidak membawa angka benchmark bawaan dari dataset tertentu. Setiap akurasi dihitung ulang dari:

- dataset yang sedang diupload user,
- target yang dipilih user,
- fitur aman setelah leak guard,
- metode evaluasi yang dipilih,
- seed dan sampling yang ditampilkan sistem.

Perbedaan kecil dengan tools eksternal tetap wajar karena engine, parameter algoritma, random split, stratified sampling, encoding kategori, dan preprocessing bisa berbeda.

Jika hasil website jauh lebih tinggi dari tools lain, cek:

1. Target tidak ikut sebagai fitur.
2. Kolom turunan target tidak ikut sebagai fitur.
3. Kolom ID/nama unik tidak dipakai sebagai fitur.
4. Mode evaluasi bukan Training Set Evaluation.
5. Split, seed, dan preprocessing sudah disamakan semaksimal mungkin.

Panel Model Integrity di aplikasi berlaku untuk semua dataset dan membantu user membaca status leak guard, sampling, preprocessing, dan kewajaran hasil.

## UX 2026 + Model Selector Update

Versi ini memakai arah visual enterprise SaaS: dark slate/navy, accent biru-cyan/emerald, table-first dashboard, chart yang lebih terbaca, dan font stack modern `Geist / Inter / system UI`.

Model aktif bisa dipilih berdasarkan:

- Accuracy
- F1-score
- Precision
- Recall

Sistem tetap menampilkan Best by Accuracy dan Best by F1-score agar user bisa membedakan model yang paling banyak benar secara keseluruhan dan model yang lebih seimbang untuk dataset tidak seimbang.
