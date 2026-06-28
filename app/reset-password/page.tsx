"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Database, Lock } from "lucide-react";
import { isSupabaseConfigured, updatePassword } from "@/lib/supabase";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const cloudReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (password.length < 6) {
      setMessage("Password minimal 6 karakter.");
      return;
    }
    if (password !== confirm) {
      setMessage("Konfirmasi password belum sama.");
      return;
    }
    try {
      setBusy(true);
      await updatePassword(password);
      setMessage("Password berhasil diperbarui. Silakan login ulang.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal memperbarui password. Buka halaman ini dari link reset email Supabase.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page-shell auth-split-clean">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <Link href="/login" className="auth-back"><ArrowLeft size={17} /> Kembali ke login</Link>
      <section className="auth-page-grid single-auth-grid">
        <div className="auth-hero glass">
          <span className="badge"><Database size={16} /> DataMine Studio Pro</span>
          <h1><span className="gradient-text">Buat password baru</span></h1>
          <p>Halaman ini dipakai setelah membuka link reset dari email Supabase.</p>
          <div className="auth-points">
            <div><CheckCircle2 size={18} /> Session reset otomatis dibaca dari link email.</div>
            <div><Lock size={18} /> Gunakan password kuat minimal 6 karakter.</div>
          </div>
        </div>

        <form className="auth-card glass" onSubmit={handleSubmit}>
          <div className="auth-card-head">
            <span className="auth-icon"><Lock size={26} /></span>
            <h2>Reset Password</h2>
            <p>Masukkan password baru untuk akun kamu.</p>
          </div>
          <label><span><Lock size={15} /> Password Baru</span><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Minimal 6 karakter" autoComplete="new-password" /></label>
          <label><span><Lock size={15} /> Ulangi Password</span><input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" placeholder="Ulangi password" autoComplete="new-password" /></label>
          {message ? <div className="auth-message">{message}</div> : null}
          {!cloudReady ? <div className="auth-message danger">Supabase belum dikonfigurasi di Environment Variables Vercel.</div> : null}
          <button className="primary-button auth-submit" disabled={busy || !cloudReady}>{busy ? "Menyimpan..." : "Simpan Password Baru"}</button>
          <p className="auth-switch"><Link href="/login">Login setelah reset</Link></p>
        </form>
      </section>
    </main>
  );
}
