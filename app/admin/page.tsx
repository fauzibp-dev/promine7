"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Crown,
  Database,
  FileSpreadsheet,
  GitBranch,
  LineChart,
  Lock,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  getCurrentSession,
  getMyProfile,
  isSupabaseConfigured,
  listAdminAuditLogs,
  listAdminDatasets,
  listAdminJobs,
  listAdminModelResults,
  listAdminPredictions,
  listAdminProfiles,
  listAdminProjects,
  listAdminStats,
  signOut,
  updateUserRole,
  type AnalysisJobRecord,
  type AuditLogRecord,
  type DatasetRecord,
  type ModelResultRecord,
  type PredictionHistoryRecord,
  type ProfileRecord,
  type ProjectRecord,
  type WorkspaceRole,
} from "@/lib/supabase";
import { algorithmName, formatPercent, type AlgorithmKey } from "@/lib/generic-ml";

const adminRoles: WorkspaceRole[] = ["super_admin", "admin_platform", "data_admin", "model_admin"];
const allRoles: WorkspaceRole[] = ["member", "viewer", "data_admin", "model_admin", "admin_platform", "super_admin"];
type AdminTab = "overview" | "datasets" | "jobs" | "models" | "users" | "predictions" | "reports" | "security" | "monitoring" | "audit" | "settings";

function numberFmt(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function AdminStat({ icon: Icon, label, value, sub }: { icon: typeof Database; label: string; value: string; sub: string }) {
  return <div className="stat-card glass-soft"><div className="stat-label"><Icon size={17} />{label}</div><div className="stat-value gradient-text">{value}</div><div className="stat-sub">{sub}</div></div>;
}

function DataTable({ rows }: { rows: Array<Record<string, unknown>> }) {
  const columns = useMemo(() => [...new Set(rows.flatMap((row) => Object.keys(row)))].slice(0, 8), [rows]);
  if (!rows.length) return <div className="empty-card glass-soft">Belum ada data di tabel ini.</div>;
  return (
    <div className="table-wrap admin-table-wrap">
      <table>
        <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {rows.slice(0, 40).map((row, index) => (
            <tr key={index}>{columns.map((column) => <td key={column}>{String(row[column] ?? "-").slice(0, 80)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionTitle({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return <div className="section-title"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{desc ? <p>{desc}</p> : null}</div>;
}

export default function AdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole | "guest">("guest");
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<{ users: number; projects: number; datasets: number; jobs: number; predictions: number } | null>(null);
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [jobs, setJobs] = useState<AnalysisJobRecord[]>([]);
  const [models, setModels] = useState<ModelResultRecord[]>([]);
  const [predictions, setPredictions] = useState<PredictionHistoryRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const cloudReady = isSupabaseConfigured();

  const isAdmin = adminRoles.includes(role as WorkspaceRole);
  const isSuper = role === "super_admin";

  async function loadAdminData() {
    if (!cloudReady) return;
    setBusy(true);
    try {
      const [nextStats, nextProfiles, nextProjects, nextDatasets, nextJobs, nextModels, nextPredictions, nextAudit] = await Promise.all([
        listAdminStats(),
        listAdminProfiles(),
        listAdminProjects(),
        listAdminDatasets(),
        listAdminJobs(),
        listAdminModelResults(),
        listAdminPredictions(),
        listAdminAuditLogs(),
      ]);
      setStats(nextStats);
      setProfiles(nextProfiles);
      setProjects(nextProjects);
      setDatasets(nextDatasets);
      setJobs(nextJobs);
      setModels(nextModels);
      setPredictions(nextPredictions);
      setAuditLogs(nextAudit);
      setMessage("Data admin berhasil disinkronkan dari Supabase.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal memuat data admin.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    async function boot() {
      try {
        const session = await getCurrentSession();
        if (!session?.user) {
          setLoading(false);
          return;
        }
        setEmail(session.user.email ?? "");
        const profile = await getMyProfile();
        const activeRole = (profile?.role ?? "member") as WorkspaceRole;
        setRole(activeRole);
        if (adminRoles.includes(activeRole)) await loadAdminData();
      } finally {
        setLoading(false);
      }
    }
    boot();
  }, []);

  async function logout() {
    await signOut();
    router.push("/");
  }

  async function changeRole(userId: string, nextRole: WorkspaceRole) {
    if (!isSuper) {
      setMessage("Hanya super_admin yang boleh mengubah role user.");
      return;
    }
    try {
      setBusy(true);
      await updateUserRole(userId, nextRole, true);
      await loadAdminData();
      setMessage("Role user berhasil diperbarui.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal mengubah role.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="admin-shell"><div className="aurora aurora-one" /><div className="admin-state glass"><RefreshCcw className="spin" size={28} /> Memeriksa sesi admin...</div></main>;

  if (!email) {
    return (
      <main className="admin-shell">
        <div className="aurora aurora-one" /><div className="aurora aurora-two" />
        <Link href="/" className="auth-back"><ArrowLeft size={17} /> Kembali ke beranda</Link>
        <section className="admin-state glass">
          <Lock size={46} />
          <h1>Admin Panel terkunci</h1>
          <p>Login sebagai Admin atau Super Admin untuk membuka Control Center.</p>
          <div className="hero-actions"><Link className="primary-button" href="/login?role=admin">Login Admin</Link><Link className="ghost-button" href="/login?role=super_admin">Login Super Admin</Link></div>
          {!cloudReady ? <div className="auth-message danger">Supabase belum dikonfigurasi di Environment Variables.</div> : null}
        </section>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="admin-shell">
        <div className="aurora aurora-one" /><div className="aurora aurora-two" />
        <Link href="/" className="auth-back"><ArrowLeft size={17} /> Kembali ke beranda</Link>
        <section className="admin-state glass">
          <ShieldCheck size={46} />
          <h1>Akses admin ditolak</h1>
          <p>Akun <b>{email}</b> memiliki role <b>{role}</b>. Untuk membuka Admin Panel, role harus super_admin, admin_platform, data_admin, atau model_admin.</p>
          <div className="hero-actions"><Link className="primary-button" href="/">Buka Member Workspace</Link><button className="ghost-button" onClick={logout}>Logout</button></div>
        </section>
      </main>
    );
  }

  const cards: Array<[AdminTab, typeof Database, string, string]> = [
    ["datasets", Database, "Dataset Governance", "Kelola dataset user, quality score, archive/delete, dan validasi kolom sensitif."],
    ["jobs", Activity, "Training Jobs", "Pantau job running/success/failed, durasi training, error message, dan retry plan."],
    ["models", BarChart3, "Model Registry", "Lihat model, akurasi, F1-score, parameter, confusion matrix, dan model aktif."],
    ["users", Users, "User & Role Management", "Kelola role member, viewer, data_admin, model_admin, admin_platform, dan super_admin."],
    ["reports", FileSpreadsheet, "Report Manager", "Pantau laporan, export, template akademik/bisnis, dan riwayat download."],
    ["settings", Settings, "Algorithm Manager", "Aktif/nonaktifkan algoritma, default evaluation, batas training, dan mode advanced."],
    ["monitoring", LineChart, "Monitoring Sistem", "Status Supabase, job success rate, error rate, dan aktivitas platform."],
    ["security", ShieldCheck, "Security Center", "RLS, batas upload, governance data, backup policy, dan auto-delete dataset lama."],
    ["audit", GitBranch, "Audit Log", "Catat login, upload dataset, run training, ubah role, delete data, dan export laporan."],
    ["settings", Crown, "Super Admin Tools", isSuper ? "Akses penuh untuk app settings, role escalation, dan security policy." : "Hanya tampil penuh untuk role super_admin."],
  ];

  return (
    <main className="admin-shell">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <nav className="navbar glass admin-navbar">
        <Link className="brand" href="/">
          <span className="brand-mark"><Database size={23} /></span>
          <span><strong>DataMine Studio Pro</strong><small>Admin Control Center</small></span>
        </Link>
        <div className="nav-links"><button onClick={() => setActiveTab("overview")} className={activeTab === "overview" ? "active" : ""}>Overview</button><span className="admin-role-pill">{role}</span><button onClick={logout}>Logout</button></div>
      </nav>

      <section className="admin-hero glass">
        <div>
          <span className="badge"><ShieldCheck size={16} /> {isSuper ? "Super Admin" : "Admin"}</span>
          <h1><span className="gradient-text">Control Center</span> platform data mining.</h1>
          <p>Semua menu admin sekarang klikable dan terhubung ke data Supabase: user, dataset, jobs, model, prediksi, dan audit log.</p>
        </div>
        <div className="admin-session-card glass-soft"><strong>{email}</strong><span>Role aktif: {role}</span><small>{isSuper ? "Akses penuh seluruh sistem." : "Akses admin sesuai permission role."}</small><button className="ghost-button small" onClick={loadAdminData} disabled={busy}><RefreshCcw size={15} /> Sync Supabase</button></div>
      </section>

      {message ? <div className="alert info"><CheckCircle2 size={18} /> {message}</div> : null}

      <section className="stat-grid admin-stats-grid">
        <AdminStat icon={Users} label="Total User" value={numberFmt(stats?.users ?? 0)} sub="profiles + auth" />
        <AdminStat icon={GitBranch} label="Projects" value={numberFmt(stats?.projects ?? 0)} sub="workspace cloud" />
        <AdminStat icon={Database} label="Datasets" value={numberFmt(stats?.datasets ?? 0)} sub="dataset uploaded" />
        <AdminStat icon={BarChart3} label="Training Jobs" value={numberFmt(stats?.jobs ?? 0)} sub="analysis_jobs" />
        <AdminStat icon={LineChart} label="Predictions" value={numberFmt(stats?.predictions ?? 0)} sub="prediction history" />
      </section>

      {activeTab === "overview" ? (
        <section className="admin-grid pro-admin-grid">
          {cards.map(([tab, Icon, title, text]) => <button className="admin-card glass-soft clickable-card" key={title} onClick={() => setActiveTab(tab)}><Icon size={28} /><h3>{title}</h3><p>{text}</p><span>Buka menu →</span></button>)}
        </section>
      ) : null}

      {activeTab === "datasets" ? <section className="glass card-pad"><SectionTitle eyebrow="Dataset Governance" title="Dataset semua user" desc="Klik Sync Supabase jika data belum muncul. RLS mengizinkan admin melihat seluruh dataset." /><DataTable rows={datasets.map((d) => ({ nama: d.name, file: d.original_filename, baris: d.row_count, kolom: d.column_count, quality: d.quality_score, status: d.status, dibuat: new Date(d.created_at).toLocaleString("id-ID") }))} /></section> : null}
      {activeTab === "jobs" ? <section className="glass card-pad"><SectionTitle eyebrow="Training Jobs" title="Riwayat training model" desc="Setiap run model dari member masuk ke analysis_jobs." /><DataTable rows={jobs.map((j) => ({ target: j.target_column, fitur: j.selected_features?.length ?? 0, algoritma: j.algorithms?.join(", "), evaluasi: j.evaluation_mode, status: j.status, dibuat: new Date(j.created_at).toLocaleString("id-ID") }))} /></section> : null}
      {activeTab === "models" ? <section className="glass card-pad"><SectionTitle eyebrow="Model Registry" title="Hasil model tersimpan" desc="Akurasi, precision, recall, F1-score, dan model terbaik per job." /><DataTable rows={models.map((m) => ({ algoritma: algorithmName(m.algorithm as AlgorithmKey), akurasi: formatPercent(m.accuracy ?? 0), precision: formatPercent(m.precision ?? 0), recall: formatPercent(m.recall ?? 0), f1: formatPercent(m.f1_score ?? 0), best: m.is_best ? "ya" : "-", durasi: `${m.duration_ms ?? 0} ms` }))} /></section> : null}
      {activeTab === "users" ? <section className="glass card-pad"><SectionTitle eyebrow="User & Role Management" title="Kelola role user" desc="Super Admin dapat menaikkan role member menjadi admin. Admin biasa hanya bisa melihat." />{profiles.length ? <div className="table-wrap admin-table-wrap"><table><thead><tr><th>Email</th><th>Nama</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{profiles.map((profile) => <tr key={profile.id}><td>{profile.email}</td><td>{profile.full_name ?? "-"}</td><td>{profile.role}</td><td>{profile.is_active ? "aktif" : "nonaktif"}</td><td><select value={profile.role} disabled={!isSuper || busy} onChange={(event) => changeRole(profile.id, event.target.value as WorkspaceRole)}>{allRoles.map((item) => <option key={item} value={item}>{item}</option>)}</select></td></tr>)}</tbody></table></div> : <div className="empty-card glass-soft">Belum ada user.</div>}</section> : null}
      {activeTab === "predictions" ? <section className="glass card-pad"><SectionTitle eyebrow="Prediction History" title="Riwayat prediksi" desc="Prediksi yang disimpan user muncul di sini." /><DataTable rows={predictions.map((p) => ({ prediksi: p.prediction, confidence: formatPercent(p.confidence ?? 0), dataset: p.dataset_id ?? "-", user: p.owner_id, tanggal: new Date(p.created_at).toLocaleString("id-ID") }))} /></section> : null}
      {activeTab === "reports" ? <section className="glass card-pad"><SectionTitle eyebrow="Report Manager" title="Laporan dan export" desc="Versi ini menyiapkan pusat laporan. Export CSV/JSON tersedia di workspace member." /><div className="admin-grid"><div className="admin-card glass-soft"><FileSpreadsheet size={28}/><h3>Template Akademik</h3><p>Ringkasan dataset, metode evaluasi, model terbaik, confusion matrix, dan kesimpulan otomatis.</p></div><div className="admin-card glass-soft"><BarChart3 size={28}/><h3>Model Metrics</h3><p>Export hasil model comparison dari menu Laporan member.</p></div></div></section> : null}
      {activeTab === "security" ? <section className="glass card-pad"><SectionTitle eyebrow="Security Center" title="Supabase RLS & governance" desc="RLS aktif untuk memisahkan data user dan memberi akses admin sesuai role." /><div className="insight-list"><div><ShieldCheck size={16}/> User hanya melihat project/dataset miliknya.</div><div><ShieldCheck size={16}/> Admin bisa memantau data lintas user via policy is_admin().</div><div><AlertTriangle size={16}/> Jangan pernah memasukkan service role key ke Vercel frontend.</div></div></section> : null}
      {activeTab === "monitoring" ? <section className="glass card-pad"><SectionTitle eyebrow="Monitoring" title="Status sistem" desc="Monitoring ringkas dari tabel production." /><div className="stat-grid"><AdminStat icon={CheckCircle2} label="Supabase" value={cloudReady ? "Ready" : "Off"} sub="env Vercel"/><AdminStat icon={Activity} label="Jobs" value={numberFmt(jobs.length)} sub="loaded in admin"/><AdminStat icon={AlertTriangle} label="Failed Jobs" value={numberFmt(jobs.filter((j) => j.status === "failed").length)} sub="analysis_jobs"/></div></section> : null}
      {activeTab === "audit" ? <section className="glass card-pad"><SectionTitle eyebrow="Audit Log" title="Aktivitas penting" desc="Login, upload, training, prediksi, dan perubahan role akan masuk ke audit log." /><DataTable rows={auditLogs.map((log) => ({ aksi: log.action, target: log.target_table ?? "-", id: log.target_id ?? "-", actor: log.actor_id ?? "system", waktu: new Date(log.created_at).toLocaleString("id-ID") }))} /></section> : null}
      {activeTab === "settings" ? <section className="glass card-pad"><SectionTitle eyebrow="Settings" title="Algorithm & platform manager" desc="Pusat kontrol algoritma dan konfigurasi platform. Beberapa pengaturan masih berupa policy/roadmap UI." /><div className="admin-grid"><div className="admin-card glass-soft"><Settings size={28}/><h3>Algoritma aktif</h3><p>Decision Tree, Random Forest, Naive Bayes, Gradient Boosted Tree.</p></div><div className="admin-card glass-soft"><Crown size={28}/><h3>Super Admin Tools</h3><p>{isSuper ? "Role management aktif. Pengaturan global bisa ditambahkan ke app_settings." : "Login sebagai super_admin untuk akses penuh."}</p></div></div></section> : null}
    </main>
  );
}
