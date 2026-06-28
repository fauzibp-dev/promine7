"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Database,  KeyRound, Lock, Mail, ShieldCheck, UserRound, Crown } from "lucide-react";
import { getMyProfile, isSupabaseConfigured, signInWithPassword, type WorkspaceRole } from "@/lib/supabase";

type LoginRole = "member" | "admin" | "super_admin";

const roleMeta: Record<LoginRole, { title: string; eyebrow: string; desc: string; icon: typeof UserRound; allowed: WorkspaceRole[]; redirect: string }> = {
  member: {
    title: "Login Member",
    eyebrow: "Member Workspace",
    desc: "Masuk untuk upload dataset, membuat project, training model, prediksi, dan export laporan pribadi.",
    icon: UserRound,
    allowed: ["member", "viewer", "data_admin", "model_admin", "admin_platform", "super_admin"],
    redirect: "/",
  },
  admin: {
    title: "Login Admin",
    eyebrow: "Admin Panel",
    desc: "Masuk sebagai admin untuk memantau dataset, training jobs, model registry, laporan, dan user platform.",
    icon: ShieldCheck,
    allowed: ["admin_platform", "data_admin", "model_admin", "super_admin"],
    redirect: "/admin",
  },
  super_admin: {
    title: "Login Super Admin",
    eyebrow: "Super Admin Center",
    desc: "Akses tertinggi untuk role, security governance, audit log, dan pengaturan sistem.",
    icon: Crown,
    allowed: ["super_admin"],
    redirect: "/admin",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<LoginRole>("member");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const cloudReady = isSupabaseConfigured();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get("role") as LoginRole | null;
    if (roleParam && roleParam in roleMeta) setRole(roleParam);
  }, []);

  const meta = useMemo(() => roleMeta[role], [role]);
  const Icon = meta.icon;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!email.trim() || !password) {
      setMessage("Email dan password wajib diisi.");
      return;
    }
    try {
      setBusy(true);
      await signInWithPassword(email.trim(), password);
      const profile = await getMyProfile();
      const activeRole = (profile?.role ?? "member") as WorkspaceRole;
      if (!meta.allowed.includes(activeRole)) {
        setMessage(`Login berhasil, tetapi role akun ini adalah ${activeRole}. Akun ini tidak punya akses ke portal ${meta.eyebrow}.`);
        return;
      }
      setMessage(`Login berhasil sebagai ${activeRole}. Mengalihkan...`);
      window.setTimeout(() => router.push(meta.redirect), 500);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login gagal.");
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
          <h1><span className="gradient-text">{meta.eyebrow}</span></h1>
          <p>{meta.desc}</p>
          <div className="role-switcher">
            {(Object.keys(roleMeta) as LoginRole[]).map((key) => {
              const RoleIcon = roleMeta[key].icon;
              return <button key={key} className={role === key ? "role-option active" : "role-option"} onClick={() => setRole(key)}><RoleIcon size={18} /> {roleMeta[key].eyebrow}</button>;
            })}
          </div>
          <div className="auth-points">
            <div><ShieldCheck size={18} /> Portal member, admin, dan super admin dipisah.</div>
            <div><CheckCircle2 size={18} /> Setelah login, dashboard diarahkan sesuai role akun.</div>
            <div><Lock size={18} /> Role admin/super_admin diatur dari tabel profiles Supabase.</div>
          </div>
        </div>

        <form className="auth-card glass" onSubmit={handleSubmit}>
          <div className="auth-card-head">
            <span className="auth-icon"><Icon size={26} /></span>
            <h2>{meta.title}</h2>
            <p>Masukkan kredensial akun yang sudah terdaftar.</p>
          </div>
          <label><span><Mail size={15} /> Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="email@domain.com" autoComplete="email" /></label>
          <label><span><Lock size={15} /> Password</span><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Minimal 6 karakter" autoComplete="current-password" /></label>
          {message ? <div className="auth-message">{message}</div> : null}
          {!cloudReady ? <div className="auth-message danger">Supabase belum dikonfigurasi di Environment Variables Vercel.</div> : null}
          <button className="primary-button auth-submit" disabled={busy || !cloudReady}>{busy ? "Memproses..." : meta.title}</button>
          <p className="auth-switch"><Link href="/forgot-password">Lupa password?</Link></p>
          <p className="auth-switch">Belum punya akun member? <Link href="/register?role=member">Daftar gratis</Link></p>
        </form>
      </section>
    </main>
  );
}
