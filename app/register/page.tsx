"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Database,  Lock, Mail, ShieldCheck, UserPlus, UserRound } from "lucide-react";
import { isSupabaseConfigured, signUpWithPassword } from "@/lib/supabase";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const cloudReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!email.trim() || !password) {
      setMessage("Email dan password wajib diisi.");
      return;
    }
    if (password.length < 6) {
      setMessage("Password minimal 6 karakter.");
      return;
    }
    try {
      setBusy(true);
      const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/login?role=member` : undefined;
      const data = await signUpWithPassword(email.trim(), password, name.trim() || undefined, redirectTo);
      if (data.session) {
        setMessage("Akun member berhasil dibuat. Mengalihkan ke workspace...");
        window.setTimeout(() => router.push("/"), 600);
      } else {
        setMessage("Akun member berhasil didaftarkan. Jika Supabase meminta konfirmasi email, buka inbox lalu klik link konfirmasi sebelum login.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pendaftaran gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page-shell auth-split-clean">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <Link href="/" className="auth-back"><ArrowLeft size={17} /> Kembali ke beranda</Link>
      <section className="auth-page-grid">
        <div className="auth-hero glass">
          <span className="badge"><Database size={16} /> DataMine Studio Pro</span>
          <h1><span className="gradient-text">Daftar Member</span></h1>
          <p>Buat akun member untuk mulai upload dataset, membuat project, menjalankan model, menyimpan prediksi, dan export laporan.</p>
          <div className="auth-points">
            <div><UserRound size={18} /> Akun baru otomatis dibuat sebagai member.</div>
            <div><ShieldCheck size={18} /> Admin dan Super Admin dibuat/diubah role-nya dari Supabase atau oleh Super Admin.</div>
            <div><CheckCircle2 size={18} /> Data project pribadi tersimpan aman dengan RLS.</div>
          </div>
        </div>

        <form className="auth-card glass" onSubmit={handleSubmit}>
          <div className="auth-card-head">
            <span className="auth-icon"><UserPlus size={26} /></span>
            <h2>Daftar Member</h2>
            <p>Register publik hanya untuk member. Role admin/super admin tidak dibuat dari halaman publik.</p>
          </div>
          <label><span><UserPlus size={15} /> Nama</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kamu" autoComplete="name" /></label>
          <label><span><Mail size={15} /> Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="email@domain.com" autoComplete="email" /></label>
          <label><span><Lock size={15} /> Password</span><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Minimal 6 karakter" autoComplete="new-password" /></label>
          {message ? <div className="auth-message">{message}</div> : null}
          {!cloudReady ? <div className="auth-message danger">Supabase belum dikonfigurasi di Environment Variables Vercel.</div> : null}
          <button className="primary-button auth-submit" disabled={busy || !cloudReady}>{busy ? "Memproses..." : "Daftar Member"}</button>
          <p className="auth-switch">Sudah punya akun? <Link href="/login?role=member">Login member</Link></p>
        </form>
      </section>
    </main>
  );
}
