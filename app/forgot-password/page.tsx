"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Database, Lock, Mail } from "lucide-react";
import { isSupabaseConfigured, requestPasswordReset } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const cloudReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!email.trim()) {
      setMessage("Email wajib diisi.");
      return;
    }
    try {
      setBusy(true);
      const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/reset-password` : undefined;
      await requestPasswordReset(email.trim(), redirectTo);
      setMessage("Link reset password sudah dikirim jika email terdaftar. Cek inbox/spam lalu buka link reset.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mengirim link reset password.");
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
          <h1><span className="gradient-text">Reset password akun</span></h1>
          <p>Masukkan email akun. Supabase akan mengirim link aman untuk membuat password baru.</p>
          <div className="auth-points">
            <div><CheckCircle2 size={18} /> Link reset dikirim lewat email.</div>
            <div><Lock size={18} /> Password baru dibuat di halaman reset khusus.</div>
          </div>
        </div>

        <form className="auth-card glass" onSubmit={handleSubmit}>
          <div className="auth-card-head">
            <span className="auth-icon"><Lock size={26} /></span>
            <h2>Lupa Password</h2>
            <p>Kirim link reset password ke email akun.</p>
          </div>
          <label><span><Mail size={15} /> Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="email@domain.com" autoComplete="email" /></label>
          {message ? <div className="auth-message">{message}</div> : null}
          {!cloudReady ? <div className="auth-message danger">Supabase belum dikonfigurasi di Environment Variables Vercel.</div> : null}
          <button className="primary-button auth-submit" disabled={busy || !cloudReady}>{busy ? "Mengirim..." : "Kirim Link Reset"}</button>
          <p className="auth-switch">Sudah ingat password? <Link href="/login">Login</Link></p>
        </form>
      </section>
    </main>
  );
}
