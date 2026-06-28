"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  Gauge,
  GitBranch,
  KeyRound,
  Layers3,
  LineChart,
  Lock,
  Play,
  RefreshCcw,
  Search,
  Settings,
  ShieldCheck,
  Target,
  UploadCloud,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  algorithmName,
  cleanRows,
  downloadFile,
  formatPercent,
  getTargetDistribution,
  prepareRawRows,
  profileDataset,
  rowsToCsv,
  runModelEvaluation,
  sanitizeFeatures,
  suggestFeatures,
  suggestTarget,
  type AlgorithmKey,
  type ColumnProfile,
  type DatasetProfile,
  type EvaluationMode,
  type ModelRunResult,
  type RawRow,
} from "@/lib/generic-ml";

import {
  createAnalysisJob,
  createProject,
  failAnalysisJob,
  finishAnalysisJob,
  getCurrentSession,
  getMyProfile,
  isSupabaseConfigured,
  listAdminStats,
  listMyDatasets,
  loadDatasetRows,
  listMyProjects,
  saveDataset,
  savePredictionHistory,
  signOut,
  type DatasetRecord,
  type ProjectRecord,
} from "@/lib/supabase";

const COLORS = ["#9cecff", "#a78bfa", "#f0abfc", "#8bf5c8", "#ffd166", "#ff9aa2", "#93c5fd", "#c4b5fd", "#67e8f9", "#fda4af"];
const CHART_TOOLTIP_PROPS = {
  contentStyle: { background: "#11152c", border: "1px solid rgba(255,255,255,.16)", borderRadius: 14, color: "#f8fafc" },
  labelStyle: { color: "#f8fafc", fontWeight: 700 },
  itemStyle: { color: "#f8fafc" },
};

const DEMO_DATA: RawRow[] = [
  { Nama: "Andi", Usia: 17, Nilai_Matematika: 86, Nilai_Bahasa: 82, Kehadiran: 94, Gender: "L", Status: "Lulus" },
  { Nama: "Sinta", Usia: 16, Nilai_Matematika: 78, Nilai_Bahasa: 90, Kehadiran: 88, Gender: "P", Status: "Lulus" },
  { Nama: "Rafi", Usia: 17, Nilai_Matematika: 62, Nilai_Bahasa: 58, Kehadiran: 61, Gender: "L", Status: "Tidak Lulus" },
  { Nama: "Nabila", Usia: 16, Nilai_Matematika: 91, Nilai_Bahasa: 88, Kehadiran: 96, Gender: "P", Status: "Lulus" },
  { Nama: "Bima", Usia: 18, Nilai_Matematika: 55, Nilai_Bahasa: 63, Kehadiran: 59, Gender: "L", Status: "Tidak Lulus" },
  { Nama: "Dewi", Usia: 17, Nilai_Matematika: 74, Nilai_Bahasa: 76, Kehadiran: 82, Gender: "P", Status: "Lulus" },
  { Nama: "Yoga", Usia: 16, Nilai_Matematika: 67, Nilai_Bahasa: 61, Kehadiran: 70, Gender: "L", Status: "Tidak Lulus" },
  { Nama: "Maya", Usia: 17, Nilai_Matematika: 82, Nilai_Bahasa: 84, Kehadiran: 89, Gender: "P", Status: "Lulus" },
  { Nama: "Fajar", Usia: 18, Nilai_Matematika: 59, Nilai_Bahasa: 64, Kehadiran: 66, Gender: "L", Status: "Tidak Lulus" },
  { Nama: "Putri", Usia: 16, Nilai_Matematika: 88, Nilai_Bahasa: 91, Kehadiran: 95, Gender: "P", Status: "Lulus" },
  { Nama: "Reno", Usia: 17, Nilai_Matematika: 71, Nilai_Bahasa: 73, Kehadiran: 76, Gender: "L", Status: "Lulus" },
  { Nama: "Alya", Usia: 18, Nilai_Matematika: 48, Nilai_Bahasa: 55, Kehadiran: 52, Gender: "P", Status: "Tidak Lulus" },
];

type TabKey = "workspace" | "cleaning" | "training" | "prediction" | "reports" | "projects";
type ModelSelectionMetric = "accuracy" | "f1" | "precision" | "recall";

function numberFmt(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

function compact(value: string, max = 28) {
  return value.length > max ? `${value.slice(0, max - 9)}...${value.slice(-6)}` : value;
}

function metricLabel(metric: ModelSelectionMetric) {
  const labels: Record<ModelSelectionMetric, string> = {
    accuracy: "Accuracy",
    f1: "F1-score",
    precision: "Precision",
    recall: "Recall",
  };
  return labels[metric];
}

function metricValue(result: ModelRunResult, metric: ModelSelectionMetric) {
  return result.metrics[metric];
}

function sortResultsByMetric(results: ModelRunResult[], metric: ModelSelectionMetric) {
  return results.slice().sort((a, b) => metricValue(b, metric) - metricValue(a, metric) || b.metrics.accuracy - a.metrics.accuracy || b.metrics.f1 - a.metrics.f1);
}

function readWorkbook(file: File): Promise<RawRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: null, raw: true });
        resolve(cleanRows(json));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

function StatCard({ icon: Icon, label, value, sub }: { icon: typeof Database; label: string; value: string; sub: string }) {
  return (
    <div className="stat-card glass-soft">
      <div className="stat-label"><Icon size={17} />{label}</div>
      <div className="stat-value gradient-text">{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  );
}

function SectionTitle({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return (
    <div className="section-title">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {desc ? <p>{desc}</p> : null}
    </div>
  );
}

function EmptyUpload({ onDemo, onFile, isSignedIn }: { onDemo: () => void; onFile: (event: ChangeEvent<HTMLInputElement>) => void; isSignedIn: boolean }) {
  return (
    <>
      <section className="landing-hero pro-hero glass" id="beranda">
        <div className="landing-copy">
          <span className="badge"><Database size={16} /> DataMine Studio Pro</span>
          <h1><span className="gradient-text">Platform analitik data no-code</span> untuk analisis, model, prediksi, dan laporan.</h1>
          <p>
            Kelola dataset CSV/Excel, pilih target prediksi, jalankan algoritma klasifikasi,
            baca metrik evaluasi, bandingkan model, prediksi data baru, dan export laporan — tanpa coding.
          </p>
          <div className="hero-actions refined-actions">
            {isSignedIn ? (
              <label className="primary-button">
                <UploadCloud size={18} /> Buka Workspace & Upload Dataset
                <input type="file" accept=".xlsx,.xls,.csv" onChange={onFile} hidden />
              </label>
            ) : (
              <a className="primary-button" href="/register?role=member"><KeyRound size={18} /> Mulai Sebagai Member</a>
            )}
            <button className="ghost-button" onClick={onDemo}><Play size={17} /> Coba Demo Dataset</button>
          </div>
          <div className="feature-row refined-feature-row">
            <span>CSV/XLSX</span><span>Data Profiling</span><span>Cleaning Wizard</span><span>Model Studio</span><span>Report Builder</span>
          </div>
        </div>
        <div className="landing-orbit glass-soft hero-panel-clean">
          <div className="orb"><BarChart3 size={54} /></div>
          <h3>Alur kerja terstruktur</h3>
          <ul className="steps-list">
            <li><span>1</span> Upload dataset tabular</li>
            <li><span>2</span> Sistem deteksi kolom dan kualitas data</li>
            <li><span>3</span> Pilih target, fitur, algoritma, dan evaluasi</li>
            <li><span>4</span> Training model dan bandingkan hasil</li>
            <li><span>5</span> Prediksi data baru dan export laporan</li>
          </ul>
        </div>
      </section>

      <section className="landing-section" id="akses">
        <SectionTitle eyebrow="Portal Akses" title="Pilih peran sebelum masuk ke sistem." desc="Member, Admin, dan Super Admin dipisah supaya dashboard tidak bercampur dan alurnya lebih profesional." />
        <div className="portal-grid">
          <div className="portal-card glass-soft member-card">
            <div className="portal-icon"><Users size={28} /></div>
            <h3>Member Workspace</h3>
            <p>Untuk upload dataset, membuat project, training model, prediksi, dan export laporan pribadi.</p>
            <div className="portal-actions">
              <a className="primary-button small" href="/register?role=member">Daftar Member</a>
              <a className="ghost-button small" href="/login?role=member">Login Member</a>
            </div>
          </div>
          <div className="portal-card glass-soft admin-card-portal">
            <div className="portal-icon"><ShieldCheck size={28} /></div>
            <h3>Admin Panel</h3>
            <p>Untuk memantau dataset, training jobs, model registry, laporan, user, dan aktivitas platform.</p>
            <div className="portal-actions">
              <a className="primary-button small" href="/login?role=admin">Login Admin</a>
              <span className="portal-note">Akun admin dibuat oleh Super Admin.</span>
            </div>
          </div>
          <div className="portal-card glass-soft super-card">
            <div className="portal-icon"><Lock size={28} /></div>
            <h3>Super Admin</h3>
            <p>Kontrol tertinggi untuk role, pengaturan sistem, keamanan, audit log, dan governance platform.</p>
            <div className="portal-actions">
              <a className="primary-button small" href="/login?role=super_admin">Login Super Admin</a>
              <span className="portal-note">Role super_admin diatur dari Supabase.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" id="fitur">
        <SectionTitle eyebrow="Fitur Utama" title="Bukan sekadar upload Excel, tapi workspace analisis lengkap." desc="Semua fitur dibuat generik, jadi dataset yang tampil menyesuaikan file yang diunggah user." />
        <div className="feature-cards">
          {([
            [UploadCloud, "Upload dataset dinamis", "Mendukung CSV, XLS, dan XLSX. Preview tabel muncul setelah file berhasil dibaca."],
            [Search, "Deteksi atribut otomatis", "Sistem membaca tipe kolom, missing value, identifier, kandidat target, dan fitur yang disarankan."],
            [Settings, "Cleaning wizard", "Hapus duplikat, drop missing rows, dan siapkan dataset bersih sebelum training."],
            [GitBranch, "Perbandingan model", "Decision Tree, Random Forest, Naive Bayes, dan Gradient Boosted Tree dapat dibandingkan otomatis."],
            [BarChart3, "Evaluasi realtime", "Akurasi, precision, recall, F1-score, feature importance, dan confusion matrix dihitung dari dataset user."],
            [FileSpreadsheet, "Prediksi & laporan", "Prediksi tunggal, batch prediction, export CSV, dan report JSON tersedia dari workspace."],
          ] as Array<[typeof Database, string, string]>).map(([Icon, title, text]) => (
            <div className="feature-card glass-soft" key={title}><Icon size={25} /><h3>{title}</h3><p>{text}</p></div>
          ))}
        </div>
      </section>

      <section className="landing-section" id="cara-kerja">
        <SectionTitle eyebrow="Cara Kerja" title="Alur sederhana untuk user awam, tetap kuat untuk kebutuhan data mining." />
        <div className="workflow-line glass-soft">
          {["Daftar/Login", "Upload Dataset", "Pilih Target", "Pilih Model", "Hitung Akurasi", "Prediksi", "Export Laporan"].map((step, index) => (
            <div key={step}><span>{index + 1}</span><strong>{step}</strong></div>
          ))}
        </div>
      </section>

      <section className="landing-section" id="algoritma">
        <SectionTitle eyebrow="Algoritma" title="Metode klasifikasi yang dapat dipilih user." desc="Sistem menghitung langsung dari dataset yang diunggah, bukan hanya menampilkan angka statis." />
        <div className="algorithm-showcase">
          {[
            ["Decision Tree", "Mudah dibaca dan cocok untuk menjelaskan aturan keputusan."],
            ["Random Forest", "Lebih stabil karena menggabungkan banyak pohon keputusan."],
            ["Naive Bayes", "Cepat dan ringan untuk baseline klasifikasi."],
            ["Gradient Boosted Tree", "Kuat untuk data tabular dan sering menjadi model terbaik."],
          ].map(([name, text]) => <div className="algo-card glass-soft" key={name}><strong>{name}</strong><p>{text}</p></div>)}
        </div>
      </section>
    </>
  );
}

function ColumnBadge({ column }: { column: ColumnProfile }) {
  return (
    <div className="column-badge">
      <strong>{column.name}</strong>
      <span>{column.kind}</span>
      <small>{column.unique} unik · {column.missing} kosong</small>
    </div>
  );
}

function DatasetPreview({ rows }: { rows: RawRow[] }) {
  const columns = useMemo(() => [...new Set(rows.flatMap((row) => Object.keys(row)))].slice(0, 10), [rows]);
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.slice(0, 12).map((row, index) => (
            <tr key={index}>{columns.map((column) => <td key={column}>{String(row[column] ?? "")}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DatasetCharts({ rows, profile, target }: { rows: RawRow[]; profile: DatasetProfile; target: string }) {
  const targetData = getTargetDistribution(rows, target).slice(0, 12);
  const numericColumns = profile.columns.filter((column) => column.kind === "numeric").slice(0, 8);
  const numericData = numericColumns.map((column) => ({ name: column.name, value: Number(column.mean?.toFixed(2) ?? 0) }));
  return (
    <div className="chart-grid">
      <div className="chart-card glass-soft">
        <h3>Distribusi Target</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={targetData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.1)" />
            <XAxis dataKey="name" stroke="#aab0d8" fontSize={12} />
            <YAxis stroke="#aab0d8" fontSize={12} />
            <Tooltip {...CHART_TOOLTIP_PROPS} />
            <Bar dataKey="value" radius={[10, 10, 0, 0]}>{targetData.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-card glass-soft">
        <h3>Rata-rata Kolom Numerik</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={numericData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.1)" />
            <XAxis type="number" stroke="#aab0d8" fontSize={12} />
            <YAxis type="category" dataKey="name" stroke="#aab0d8" fontSize={12} width={110} />
            <Tooltip {...CHART_TOOLTIP_PROPS} />
            <Bar dataKey="value" radius={[0, 10, 10, 0]} fill="#9cecff" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-card glass-soft">
        <h3>Komposisi Target</h3>
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie data={targetData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={4}>
              {targetData.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
            </Pie>
            <Tooltip {...CHART_TOOLTIP_PROPS} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ConfusionMatrix({ result }: { result: ModelRunResult }) {
  const { labels, confusionMatrix } = result.metrics;
  return (
    <div className="table-wrap matrix-wrap">
      <table>
        <thead>
          <tr><th>Aktual \ Prediksi</th>{labels.map((label) => <th key={label}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {labels.map((label, rowIndex) => (
            <tr key={label}>
              <th>{label}</th>
              {labels.map((predLabel, colIndex) => {
                const value = confusionMatrix[rowIndex][colIndex];
                const rowTotal = confusionMatrix[rowIndex].reduce((sum, item) => sum + item, 0) || 1;
                const opacity = value / rowTotal;
                return <td key={predLabel} style={{ background: `rgba(156,236,255,${0.08 + opacity * 0.36})` }}>{value}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TrainingResults({ results, activeMetric, onMetricChange }: { results: ModelRunResult[]; activeMetric: ModelSelectionMetric; onMetricChange: (metric: ModelSelectionMetric) => void }) {
  if (results.length === 0) {
    return <div className="empty-card glass-soft"><BarChart3 size={28} /> Belum ada hasil training. Pilih target, fitur, dan algoritma lalu jalankan analisis.</div>;
  }

  const sorted = sortResultsByMetric(results, activeMetric);
  const best = sorted[0];
  const bestByAccuracy = sortResultsByMetric(results, "accuracy")[0];
  const bestByF1 = sortResultsByMetric(results, "f1")[0];
  const importance = Object.entries(best.model.featureImportance).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value: Number((value * 100).toFixed(2)) }));

  return (
    <div className="result-stack">
      <div className="best-model glass executive-best-model">
        <div>
          <span className="badge"><TrophyIcon /> Model aktif berdasarkan {metricLabel(activeMetric)}</span>
          <h2>{best.algorithmName}</h2>
          <p>Model aktif dipilih dari metrik <b>{metricLabel(activeMetric)}</b>. Kamu tetap bisa membandingkan model terbaik berdasarkan accuracy dan F1-score secara berdampingan.</p>
          <div className="metric-selector">
            {(["accuracy", "f1", "precision", "recall"] as ModelSelectionMetric[]).map((metric) => (
              <button key={metric} className={activeMetric === metric ? "metric-pill active" : "metric-pill"} onClick={() => onMetricChange(metric)}>
                {metricLabel(metric)}
              </button>
            ))}
          </div>
        </div>
        <div className="score-circle"><strong>{formatPercent(metricValue(best, activeMetric))}</strong><span>{metricLabel(activeMetric)}</span></div>
      </div>

      <div className="dual-best-grid">
        <div className="source-box glass-soft">
          <strong>Best by Accuracy</strong>
          <span>{bestByAccuracy.algorithmName} · Akurasi {formatPercent(bestByAccuracy.metrics.accuracy)} · Benar/Salah {bestByAccuracy.metrics.correct}/{bestByAccuracy.metrics.incorrect}</span>
        </div>
        <div className="source-box glass-soft">
          <strong>Best by F1-score</strong>
          <span>{bestByF1.algorithmName} · F1 {formatPercent(bestByF1.metrics.f1)} · Precision {formatPercent(bestByF1.metrics.precision)} · Recall {formatPercent(bestByF1.metrics.recall)}</span>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Algoritma</th><th>Akurasi</th><th>Precision</th><th>Recall</th><th>F1-score</th><th>Benar/Salah</th><th>Durasi</th><th>Dipilih</th></tr>
          </thead>
          <tbody>
            {sorted.map((result) => (
              <tr key={result.algorithm} className={result.algorithm === best.algorithm ? "active-model-row" : ""}>
                <td><strong>{result.algorithmName}</strong><br /><small>{result.evaluationLabel}</small></td>
                <td>{formatPercent(result.metrics.accuracy)}</td>
                <td>{formatPercent(result.metrics.precision)}</td>
                <td>{formatPercent(result.metrics.recall)}</td>
                <td>{formatPercent(result.metrics.f1)}</td>
                <td>{result.metrics.correct}/{result.metrics.incorrect}</td>
                <td>{result.durationMs.toFixed(0)} ms</td>
                <td>{result.algorithm === best.algorithm ? metricLabel(activeMetric) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="chart-grid two">
        <div className="chart-card glass-soft">
          <h3>Feature Importance — {best.algorithmName}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={importance} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.1)" />
              <XAxis type="number" stroke="#cbd5e1" fontSize={12} />
              <YAxis type="category" dataKey="name" width={130} stroke="#cbd5e1" fontSize={12} />
              <Tooltip {...CHART_TOOLTIP_PROPS} />
              <Bar dataKey="value" fill="#7dd3fc" radius={[0, 10, 10, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-card glass-soft">
          <h3>Confusion Matrix — {best.algorithmName}</h3>
          <ConfusionMatrix result={best} />
        </div>
      </div>
    </div>
  );
}

function EvaluationIntegrityPanel({ results, target, features, preparationNotes, evaluationMode }: { results: ModelRunResult[]; target: string; features: string[]; preparationNotes: string[]; evaluationMode: EvaluationMode }) {
  const best = results.slice().sort((a, b) => b.metrics.f1 - a.metrics.f1 || b.metrics.accuracy - a.metrics.accuracy)[0];
  const suspiciousHigh = best && evaluationMode !== "training" && best.metrics.accuracy >= 0.9;
  const targetInFeatures = features.some((feature) => feature.toLowerCase() === target.toLowerCase());
  return (
    <div className="glass card-pad integrity-panel">
      <SectionTitle eyebrow="Model Integrity Check" title="Validasi kewajaran hasil model" desc="Panel ini berlaku untuk semua dataset. Tidak ada angka pembanding bawaan, karena setiap user bisa memakai dataset dan distribusi data yang berbeda." />
      <div className="integrity-grid">
        <div className="source-box glass-soft">
          <strong>Evaluasi aktif</strong>
          <span>{evaluationMode === "training" ? "Training Set Evaluation. Cocok untuk cek teknis, tapi tidak disarankan sebagai akurasi utama." : "Split/K-Fold stratified dengan seed tetap. Preprocessing fit dari data training, data testing hanya untuk evaluasi."}</span>
        </div>
        <div className="source-box glass-soft">
          <strong>Fitur aman</strong>
          <span>{features.length ? `${features.length} fitur dipakai: ${features.slice(0, 8).join(", ")}${features.length > 8 ? "..." : ""}` : "Belum ada fitur aktif."}</span>
        </div>
        <div className="source-box glass-soft">
          <strong>Status leakage</strong>
          <span>{targetInFeatures ? "Peringatan: target masih terdeteksi di fitur. Hapus target dari fitur." : "Target tidak dipakai sebagai fitur. Kolom label/turunan label yang terdeteksi akan diblokir oleh leak guard."}</span>
        </div>
        <div className="source-box glass-soft">
          <strong>Kewajaran akurasi</strong>
          <span>{suspiciousHigh ? "Akurasi sangat tinggi. Cek apakah ada fitur yang secara langsung merepresentasikan target, ID unik, atau kolom hasil olahan target." : best ? `Model terbaik saat ini ${best.algorithmName} dengan akurasi ${formatPercent(best.metrics.accuracy)}.` : "Jalankan training untuk melihat status kewajaran."}</span>
        </div>
      </div>
      <div className={suspiciousHigh || targetInFeatures ? "alert danger" : "alert info"}>
        <AlertTriangle size={18} />
        <span>{suspiciousHigh || targetInFeatures ? "Jika hasil jauh lebih tinggi dari alat pembanding eksternal, penyebab paling umum adalah fitur bocor, split berbeda, preprocessing berbeda, atau parameter model berbeda." : "Perbedaan kecil dengan alat lain tetap wajar karena engine, random seed, split, dan parameter model bisa berbeda."}</span>
      </div>
      <div className="insight-list integrity-notes">
        {preparationNotes.slice(0, 6).map((note, index) => <div key={index}><CheckCircle2 size={16} /> {note}</div>)}
      </div>
    </div>
  );
}

function TrophyIcon() {
  return <CheckCircle2 size={16} />;
}

export default function HomePage() {
  const [tab, setTab] = useState<TabKey>("workspace");
  const [rows, setRows] = useState<RawRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [target, setTarget] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [algorithms, setAlgorithms] = useState<AlgorithmKey[]>(["decision-tree", "random-forest", "naive-bayes", "gradient-boosted-tree"]);
  const [evaluationMode, setEvaluationMode] = useState<EvaluationMode>("split");
  const [testRatio, setTestRatio] = useState(0.2);
  const [folds, setFolds] = useState(10);
  const [results, setResults] = useState<ModelRunResult[]>([]);
  const [activeMetric, setActiveMetric] = useState<ModelSelectionMetric>("accuracy");
  const [isRunning, setIsRunning] = useState(false);
  const [predictionInput, setPredictionInput] = useState<Record<string, string>>({});
  const [batchRows, setBatchRows] = useState<RawRow[]>([]);
  const [batchError, setBatchError] = useState("");
  const [modelNote, setModelNote] = useState("");
  const [preparationNotes, setPreparationNotes] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState("guest");
  const [cloudProjects, setCloudProjects] = useState<ProjectRecord[]>([]);
  const [cloudDatasets, setCloudDatasets] = useState<DatasetRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [activeDatasetId, setActiveDatasetId] = useState("");
  const [projectName, setProjectName] = useState("Project Analisis Baru");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [adminStats, setAdminStats] = useState<{ users: number; projects: number; datasets: number; jobs: number; predictions: number } | null>(null);

  const profile = useMemo(() => (rows.length ? profileDataset(rows) : null), [rows]);
  const effectiveFeatures = useMemo(() => (profile ? sanitizeFeatures(profile, target, features) : []), [profile, target, features]);
  const removedLeakageFeatures = useMemo(() => features.filter((feature) => !effectiveFeatures.includes(feature)), [features, effectiveFeatures]);
  const bestResult = useMemo(() => sortResultsByMetric(results, activeMetric)[0], [results, activeMetric]);
  const filteredRows = useMemo(() => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(searchTerm.toLowerCase())), [rows, searchTerm]);
  const isCloudReady = isSupabaseConfigured();
  const isSignedIn = Boolean(currentUserEmail);

  useEffect(() => {
    let cancelled = false;
    async function bootAuth() {
      try {
        const session = await getCurrentSession();
        if (cancelled) return;
        const email = session?.user.email ?? "";
        setCurrentUserEmail(email);
        if (email) {
          const profileRecord = await getMyProfile();
          if (!cancelled) setCurrentUserRole(profileRecord?.role ?? "member");
          await refreshCloudData();
        }
      } catch (error) {
        console.warn(error);
      }
    }
    bootAuth();
    return () => { cancelled = true; };
  }, []);

  async function refreshCloudData() {
    if (!isSupabaseConfigured()) return;
    try {
      const [projects, datasets, stats] = await Promise.all([listMyProjects(), listMyDatasets(), listAdminStats()]);
      setCloudProjects(projects);
      setCloudDatasets(datasets);
      setAdminStats(stats);
      if (!activeProjectId && projects[0]?.id) setActiveProjectId(projects[0].id);
    } catch (error) {
      console.warn(error);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      setCurrentUserEmail("");
      setCurrentUserRole("guest");
      setCloudProjects([]);
      setCloudDatasets([]);
      setActiveProjectId("");
      setActiveDatasetId("");
      setAuthMessage("Logout berhasil.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Logout gagal.");
    }
  }

  async function handleCreateProject() {
    if (!projectName.trim()) return;
    try {
      setCloudBusy(true);
      const project = await createProject({ name: projectName.trim(), description: "Project dibuat dari DataMine Studio Pro v1." });
      setActiveProjectId(project.id);
      setProjectName("Project Analisis Baru");
      await refreshCloudData();
      setAuthMessage("Project berhasil dibuat dan tersimpan di Supabase.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Gagal membuat project.");
    } finally {
      setCloudBusy(false);
    }
  }

  async function saveActiveDatasetToCloud() {
    if (!profile || !rows.length) return;
    try {
      setCloudBusy(true);
      const dataset = await saveDataset({
        projectId: activeProjectId || null,
        name: fileName || "Uploaded Dataset",
        originalFilename: fileName || "uploaded-dataset.xlsx",
        rows,
        profile,
      });
      setActiveDatasetId(dataset.id);
      await refreshCloudData();
      setAuthMessage("Dataset, kolom, dan rows berhasil disimpan ke Supabase.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Gagal menyimpan dataset ke Supabase.");
    } finally {
      setCloudBusy(false);
    }
  }

  async function saveCurrentPrediction() {
    if (!prediction) return;
    try {
      setCloudBusy(true);
      await savePredictionHistory({
        datasetId: activeDatasetId || null,
        input: Object.fromEntries(effectiveFeatures.map((feature) => [feature, predictionInput[feature] ?? ""])),
        prediction: prediction.label,
        confidence: prediction.confidence,
        probabilities: prediction.probabilities,
      });
      await refreshCloudData();
      setAuthMessage("Riwayat prediksi berhasil disimpan.");
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Gagal menyimpan prediksi.");
    } finally {
      setCloudBusy(false);
    }
  }

  function loadPreparedDataset(inputRows: RawRow[], nextFileName: string, nextActiveDatasetId = "", sourceNote = "") {
    const prepared = prepareRawRows(inputRows);
    const nextProfile = profileDataset(prepared.rows);
    const nextTarget = suggestTarget(nextProfile);
    setRows(prepared.rows);
    setFileName(nextFileName);
    setActiveDatasetId(nextActiveDatasetId);
    setTarget(nextTarget);
    setFeatures(suggestFeatures(nextProfile, nextTarget));
    setResults([]);
    setPredictionInput({});
    setBatchRows([]);
    setBatchError("");
    setPreparationNotes(sourceNote ? [sourceNote, ...prepared.notes] : prepared.notes);
    setModelNote(prepared.derivedColumns.length ? `Smart Preparation aktif: ${prepared.derivedColumns.join(", ")} berhasil dibuat.` : "Dataset diprofilkan dan siap dianalisis.");
    setTab("workspace");
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError("");
    try {
      const parsed = await readWorkbook(file);
      if (parsed.length < 2) throw new Error("Dataset minimal harus memiliki 2 baris data.");
      loadPreparedDataset(parsed, file.name, "", "Dataset mentah berhasil dibaca dan diproses otomatis.");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "File gagal dibaca.");
    } finally {
      event.target.value = "";
    }
  }

  function loadDemo() {
    loadPreparedDataset(DEMO_DATA, "demo_kelulusan_siswa.xlsx", "", "Demo dataset dimuat dan diproses otomatis.");
  }

  async function loadCloudDataset(datasetId: string) {
    try {
      setCloudBusy(true);
      setUploadError("");
      const loaded = await loadDatasetRows(datasetId);
      if (!loaded.rows.length) throw new Error("Dataset tersimpan tidak memiliki row data. Upload/simpan ulang dataset terlebih dahulu.");
      const parsed = cleanRows(loaded.rows);
      loadPreparedDataset(parsed, loaded.dataset.original_filename || loaded.dataset.name || "cloud-dataset", loaded.dataset.id, "Dataset dimuat dari Supabase dan dicek ulang oleh Smart Preparation.");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Gagal memuat dataset dari Supabase.");
    } finally {
      setCloudBusy(false);
    }
  }

  function toggleFeature(feature: string) {
    setFeatures((current) => current.includes(feature) ? current.filter((item) => item !== feature) : [...current, feature]);
  }

  function toggleAlgorithm(algorithm: AlgorithmKey) {
    setAlgorithms((current) => current.includes(algorithm) ? current.filter((item) => item !== algorithm) : [...current, algorithm]);
  }

  async function runAnalysis() {
    if (!profile || !target || effectiveFeatures.length === 0 || algorithms.length === 0) return;
    setIsRunning(true);
    let jobId = "";
    try {
      if (isSignedIn && isCloudReady) {
        const job = await createAnalysisJob({
          projectId: activeProjectId || null,
          datasetId: activeDatasetId || null,
          target,
          features: effectiveFeatures,
          algorithms,
          evaluationMode,
          evaluationConfig: { testRatio, folds, seed: 42 },
        });
        jobId = job.id;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 80));
      const nextResults = algorithms.map((algorithm) => runModelEvaluation(rows, target, effectiveFeatures, algorithm, { mode: evaluationMode, testRatio, folds, seed: 42 }));
      setResults(nextResults);
      const best = sortResultsByMetric(nextResults, activeMetric)[0];
      setModelNote(best ? `Model aktif: ${best.algorithmName} · ${metricLabel(activeMetric)} ${formatPercent(metricValue(best, activeMetric))} · target ${target}` : "Model selesai dihitung.");
      setTab("training");
      if (jobId) {
        await finishAnalysisJob(jobId, nextResults);
        await refreshCloudData();
      }
    } catch (error) {
      if (jobId) await failAnalysisJob(jobId, error instanceof Error ? error.message : "Training gagal");
      setUploadError(error instanceof Error ? error.message : "Training gagal.");
    } finally {
      setIsRunning(false);
    }
  }

  function exportReport() {
    const report = {
      app: "DataMine Studio",
      fileName,
      generatedAt: new Date().toISOString(),
      dataset: profile,
      target,
      features: effectiveFeatures,
      preparationNotes,
      evaluation: { mode: evaluationMode, testRatio, folds, seed: 42, stratified: evaluationMode !== "training" },
      results: results.map(({ model, ...result }) => ({ ...result, model: { algorithm: model.algorithm, featureImportance: model.featureImportance, meta: model.meta } })),
    };
    downloadFile("datamine-report.json", JSON.stringify(report, null, 2), "application/json;charset=utf-8");
  }

  function exportMetricsCsv() {
    const csv = [
      "Algoritma,Akurasi,Precision,Recall,F1,Correct,Incorrect,Evaluasi,DurasiMs",
      ...results.map((result) => [result.algorithmName, result.metrics.accuracy, result.metrics.precision, result.metrics.recall, result.metrics.f1, result.metrics.correct, result.metrics.incorrect, result.evaluationLabel, result.durationMs.toFixed(0)].join(",")),
    ].join("\n");
    downloadFile("model-comparison.csv", csv, "text/csv;charset=utf-8");
  }

  const prediction = useMemo(() => {
    if (!bestResult) return null;
    const row = Object.fromEntries(effectiveFeatures.map((feature) => [feature, predictionInput[feature] ?? ""]));
    return bestResult.model.predict(row);
  }, [bestResult, effectiveFeatures, predictionInput]);

  const batchPredictions = useMemo(() => {
    if (!bestResult || batchRows.length === 0) return [];
    return batchRows.map((row) => {
      const result = bestResult.model.predict(row);
      return { ...row, Prediksi: result.label, Confidence: `${(result.confidence * 100).toFixed(2)}%` };
    });
  }, [batchRows, bestResult]);

  const batchSummary = useMemo(() => {
    if (!bestResult || batchPredictions.length === 0) return null;
    const confidences = batchPredictions
      .map((row) => Number(String(row.Confidence).replace('%', '')) / 100)
      .filter((value) => Number.isFinite(value));
    const avgConfidence = confidences.length ? confidences.reduce((sum, value) => sum + value, 0) / confidences.length : 0;
    const distributionMap = new Map<string, number>();
    batchPredictions.forEach((row) => {
      const label = String(row.Prediksi ?? 'Tanpa Label');
      distributionMap.set(label, (distributionMap.get(label) ?? 0) + 1);
    });
    let actualAccuracy: number | null = null;
    if (target && batchRows.some((row) => Object.prototype.hasOwnProperty.call(row, target))) {
      let validCount = 0;
      let correct = 0;
      batchRows.forEach((row, index) => {
        const actual = row[target];
        if (actual === null || actual === undefined || String(actual).trim() === '') return;
        validCount += 1;
        if (String(actual) === String(batchPredictions[index]?.Prediksi ?? '')) correct += 1;
      });
      actualAccuracy = validCount ? correct / validCount : null;
    }
    return {
      rowCount: batchPredictions.length,
      avgConfidence,
      actualAccuracy,
      distribution: Array.from(distributionMap.entries()).map(([name, value]) => ({ name, value })),
    };
  }, [batchPredictions, batchRows, bestResult, target]);

  async function handleBatchFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBatchError("");
    try {
      const parsed = await readWorkbook(file);
      const missing = effectiveFeatures.filter((feature) => !parsed.some((row) => Object.prototype.hasOwnProperty.call(row, feature)));
      if (missing.length) {
        setBatchRows([]);
        setBatchError(`File prediksi massal belum memiliki kolom fitur yang dibutuhkan: ${missing.join(", ")}. Gunakan template fitur dari dataset aktif.`);
        return;
      }
      setBatchRows(parsed);
    } catch (error) {
      setBatchError(error instanceof Error ? error.message : "File prediksi massal gagal dibaca.");
    } finally {
      event.target.value = "";
    }
  }

  function downloadBatchTemplate() {
    const header = effectiveFeatures.join(",");
    const sample = effectiveFeatures.map((feature) => {
      const column = profile?.columns.find((item) => item.name === feature);
      if (column?.kind === "numeric") return String(Math.round(column.mean ?? 0));
      return column?.uniqueValues[0] ?? "contoh";
    }).join(",");
    downloadFile("template-prediksi-massal.csv", `${header}\n${sample}`, "text/csv;charset=utf-8");
  }

  function applySmartPreparation() {
    const prepared = prepareRawRows(rows);
    const nextProfile = profileDataset(prepared.rows);
    const nextTarget = target || suggestTarget(nextProfile);
    setRows(prepared.rows);
    setTarget(nextTarget);
    setFeatures(suggestFeatures(nextProfile, nextTarget));
    setResults([]);
    setPredictionInput({});
    setBatchRows([]);
    setPreparationNotes(["Smart Preparation dijalankan ulang oleh user.", ...prepared.notes]);
    setModelNote(prepared.derivedColumns.length ? `Data olahan diperbarui: ${prepared.derivedColumns.join(", ")}.` : "Data olahan diperbarui.");
  }

  function downloadPreparedDataset() {
    downloadFile("data-olahan-datamine.csv", rowsToCsv(rows), "text/csv;charset=utf-8");
  }

  function removeDuplicates() {
    const seen = new Set<string>();
    setRows((current) => current.filter((row) => {
      const key = JSON.stringify(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }));
  }

  function dropMissingRows() {
    setRows((current) => current.filter((row) => Object.values(row).every((value) => value !== null && value !== undefined && String(value).trim() !== "")));
  }

  function scrollToSection(id: string) {
    const element = document.getElementById(id);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const appTabs: Array<[TabKey, string]> = [["workspace", "Workspace"], ["cleaning", "Data Prep"], ["training", "Model"], ["prediction", "Prediksi"], ["reports", "Laporan"], ["projects", "Projects"]];
  const landingLinks: Array<[string, string]> = [["beranda", "Beranda"], ["akses", "Portal"], ["fitur", "Fitur"], ["cara-kerja", "Cara Kerja"], ["algoritma", "Algoritma"]];

  return (
    <main className="liquid-page">
      <div className="aurora aurora-one" />
      <div className="aurora aurora-two" />
      <div className="aurora aurora-three" />

      <nav className="navbar glass">
        <button className="brand" onClick={() => rows.length ? setTab("workspace") : scrollToSection("beranda")}>
          <span className="brand-mark"><Database size={23} /></span>
          <span><strong>DataMine Studio Pro</strong><small>Supabase · Model Studio · Admin</small></span>
        </button>
        <div className="nav-links">
          {rows.length ? appTabs.map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
          )) : (
            <>
              {landingLinks.map(([id, label]) => (
                <button key={id} onClick={() => scrollToSection(id)}>{label}</button>
              ))}
              {!isSignedIn ? (
                <>
                  <a className="nav-auth-link" href="/login">Login</a>
                  <a className="nav-cta" href="/register">Daftar</a>
                </>
              ) : null}
            </>
          )}
        </div>
      </nav>

      {isSignedIn ? (
        <section className="session-strip glass-soft">
          <div>
            <span className={isCloudReady ? "badge success" : "badge warning"}><ShieldCheck size={15} /> {isCloudReady ? "Supabase Ready" : "Local Demo Mode"}</span>
            <strong>{currentUserEmail}</strong>
            <small>Role aktif: {currentUserRole}. Workspace member dan admin sekarang dipisah agar alurnya lebih rapi.</small>
          </div>
          <div className="session-actions">
            <button className="ghost-button small" onClick={refreshCloudData} disabled={cloudBusy}><RefreshCcw size={15} /> Sync</button>
            {currentUserRole !== "member" ? <a className="primary-button small" href="/admin"><ShieldCheck size={15} /> Admin Panel</a> : null}
            <button className="ghost-button small" onClick={handleSignOut}>Logout</button>
          </div>
        </section>
      ) : null}
      {authMessage ? <div className="alert info"><CheckCircle2 size={18} /> {authMessage}</div> : null}
      {modelNote ? <div className="alert info"><BarChart3 size={18} /> {modelNote}</div> : null}

      {!rows.length ? <EmptyUpload onDemo={loadDemo} onFile={handleFile} isSignedIn={isSignedIn} /> : null}

      {!rows.length && isSignedIn && cloudDatasets.length ? (
        <section className="glass card-pad cloud-loader-panel">
          <SectionTitle eyebrow="Dataset Cloud" title="Muat dataset yang sudah tersimpan" desc="Klik dataset untuk menjadikannya sumber workspace, lalu sistem otomatis membaca kolom, target, fitur, dan form prediksi." />
          <div className="list-stack">
            {cloudDatasets.map((dataset) => (
              <button key={dataset.id} className="list-item" onClick={() => loadCloudDataset(dataset.id)} disabled={cloudBusy}>
                <strong>{dataset.name}</strong>
                <span>{dataset.row_count} baris · {dataset.column_count} kolom · Quality {dataset.quality_score ?? "-"}/100 · klik untuk muat</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {uploadError ? <div className="alert danger"><AlertTriangle size={18} /> {uploadError}</div> : null}

      {rows.length > 0 && profile ? (
        <>
          {tab === "workspace" ? (
            <section className="panel-stack">
              <div className="workspace-head glass">
                <div>
                  <span className="badge"><Database size={16} /> Dataset aktif: {compact(fileName || "dataset-uploaded.xlsx")}</span>
                  <h1><span className="gradient-text">Workspace dinamis</span> mengikuti dataset yang diupload.</h1>
                  <p>Dataset tidak lagi hardcode olahraga. Semua kolom, target, grafik, dan form prediksi dibuat otomatis dari file user.</p>
                </div>
                <div className="hero-actions compact-actions">
                  <label className="primary-button"><UploadCloud size={18} /> Ganti Dataset<input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} hidden /></label>
                  <button className="ghost-button" onClick={saveActiveDatasetToCloud} disabled={!isSignedIn || !profile || cloudBusy}><Database size={18} /> Simpan ke Cloud</button>
                </div>
              </div>

              <div className="stat-grid">
                <StatCard icon={Database} label="Total Baris" value={numberFmt(profile.rowCount)} sub="data siap diproses" />
                <StatCard icon={Layers3} label="Total Kolom" value={numberFmt(profile.columnCount)} sub={`${profile.numericColumns} numerik · ${profile.categoricalColumns} kategorikal`} />
                <StatCard icon={Gauge} label="Quality Score" value={`${profile.qualityScore}/100`} sub={profile.missingValues ? `${profile.missingValues} missing value` : "dataset bersih"} />
                <StatCard icon={Target} label="Target Aktif" value={target || "Belum dipilih"} sub={`${getTargetDistribution(rows, target).length || 0} kelas target`} />
              </div>

              {preparationNotes.length ? (
                <div className="source-box glass-soft">
                  <strong>Smart Data Preparation aktif</strong>
                  <span>{preparationNotes.slice(0, 4).join(" · ")}</span>
                  <div className="source-actions"><button className="ghost-button small" onClick={() => setTab("cleaning")}>Buka Data Preparation</button><button className="ghost-button small" onClick={downloadPreparedDataset}><Download size={15} /> Download Data Olahan</button></div>
                </div>
              ) : null}

              <div className="split-grid">
                <div className="glass card-pad">
                  <SectionTitle eyebrow="Step 1" title="Profil Dataset" desc="Sistem otomatis mendeteksi tipe kolom, missing value, duplikat, dan kandidat target." />
                  <div className="column-grid">{profile.columns.map((column) => <ColumnBadge key={column.name} column={column} />)}</div>
                </div>
                <div className="glass card-pad">
                  <SectionTitle eyebrow="AI Insight" title="Rekomendasi Otomatis" />
                  <div className="insight-list">{profile.insights.map((item, index) => <div key={index}><CheckCircle2 size={16} /> {item}</div>)}</div>
                  {profile.warnings.length ? <div className="mini-warning"><AlertTriangle size={16} /> {profile.warnings[0]}</div> : <div className="mini-success"><CheckCircle2 size={16} /> Dataset terlihat siap dianalisis.</div>}
                </div>
              </div>

              <div className="glass card-pad">
                <SectionTitle eyebrow="Step 2" title="Pilih Target, Fitur, Algoritma, dan Evaluasi" desc="Semua pilihan ini menentukan proses training dan akurasi yang dihitung sistem." />
                <div className="control-grid">
                  <label>Target prediksi<select value={target} onChange={(event) => { setTarget(event.target.value); setFeatures(suggestFeatures(profile, event.target.value)); setResults([]); }}>{profile.columns.map((column) => <option key={column.name}>{column.name}</option>)}</select></label>
                  <label>Metode evaluasi<select value={evaluationMode} onChange={(event) => setEvaluationMode(event.target.value as EvaluationMode)}><option value="split">Stratified Split Validation</option><option value="kfold">Stratified K-Fold Cross Validation</option><option value="training">Training Set Evaluation</option></select></label>
                  {evaluationMode === "split" ? <label>Rasio testing<select value={testRatio} onChange={(event) => setTestRatio(Number(event.target.value))}><option value={0.5}>50:50</option><option value={0.3}>70:30</option><option value={0.2}>80:20</option><option value={0.1}>90:10</option></select></label> : null}
                  {evaluationMode === "kfold" ? <label>Jumlah fold<select value={folds} onChange={(event) => setFolds(Number(event.target.value))}><option value={5}>5-Fold</option><option value={10}>10-Fold</option></select></label> : null}
                </div>
                <div className="selector-block">
                  <h3>Fitur yang digunakan</h3>
                  <div className="chip-grid">{profile.columns.filter((column) => sanitizeFeatures(profile, target, [column.name]).includes(column.name)).map((column) => <button key={column.name} className={features.includes(column.name) ? "chip active" : "chip"} onClick={() => toggleFeature(column.name)}>{features.includes(column.name) ? "✓" : "+"} {column.name}<small>{column.kind}</small></button>)}</div>
                </div>
                <div className="selector-block">
                  <h3>Algoritma</h3>
                  <div className="chip-grid algorithms">{(["decision-tree", "random-forest", "naive-bayes", "gradient-boosted-tree"] as AlgorithmKey[]).map((algorithm) => <button key={algorithm} className={algorithms.includes(algorithm) ? "chip active" : "chip"} onClick={() => toggleAlgorithm(algorithm)}>{algorithms.includes(algorithm) ? "✓" : "+"} {algorithmName(algorithm)}</button>)}</div>
                  <button className="ghost-button small" onClick={() => setAlgorithms(["decision-tree", "random-forest", "naive-bayes", "gradient-boosted-tree"])}><Settings size={16} /> Bandingkan Semua</button>
                </div>
                <button className="primary-button run" onClick={runAnalysis} disabled={isRunning || !effectiveFeatures.length || !algorithms.length}>{isRunning ? <RefreshCcw className="spin" size={18} /> : <Play size={18} />} {isRunning ? "Menghitung..." : "Mulai Analisis"}</button>
              </div>

              <DatasetCharts rows={rows} profile={profile} target={target} />

              <div className="glass card-pad">
                <div className="table-head"><SectionTitle eyebrow="Dataset" title="Preview Data" /><div className="search-box"><Search size={16} /><input placeholder="Cari isi dataset..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} /></div></div>
                <DatasetPreview rows={filteredRows} />
              </div>
            </section>
          ) : null}

          {tab === "cleaning" ? (
            <section className="panel-stack">
              <div className="glass card-pad">
                <SectionTitle eyebrow="Smart Data Preparation" title="Olah data mentah menjadi data siap training" desc="Sistem membaca dataset mentah, membuat fitur turunan yang aman, menandai missing value/duplikat, memblokir fitur bocor, dan menyiapkan data olahan untuk model." />
                <div className="cleaning-grid">
                  <div className="clean-card"><Settings size={24} /><h3>Mode Otomatis</h3><p>Jalankan ulang feature engineering otomatis seperti IMT, fitur waktu, total transaksi, dan profiling kolom.</p><button className="ghost-button small" onClick={applySmartPreparation}>Jalankan Smart Prep</button></div>
                  <div className="clean-card"><AlertTriangle size={24} /><h3>Missing Value</h3><p>{profile.missingValues} nilai kosong ditemukan. Saat evaluasi, imputasi dihitung dari data training saja.</p><button className="ghost-button small" onClick={dropMissingRows}>Hapus baris kosong</button></div>
                  <div className="clean-card"><Database size={24} /><h3>Duplikat</h3><p>{profile.duplicateRows} baris duplikat terdeteksi.</p><button className="ghost-button small" onClick={removeDuplicates}>Hapus duplikat</button></div>
                  <div className="clean-card"><ShieldCheck size={24} /><h3>Leak Guard</h3><p>Kolom target, label turunan, ID/nama, dan Cabang Olahraga saat target Kelompok Olahraga otomatis diblokir sebagai fitur.</p><button className="ghost-button small" onClick={() => setFeatures(suggestFeatures(profile, target))}>Auto pilih fitur aman</button></div>
                  <div className="clean-card"><FileSpreadsheet size={24} /><h3>Data Olahan</h3><p>Download dataset yang sudah diprofilkan dan diberi fitur turunan otomatis.</p><button className="ghost-button small" onClick={downloadPreparedDataset}><Download size={15} /> Download CSV</button></div>
                  <div className="clean-card"><BarChart3 size={24} /><h3>Model Integrity</h3><p>Sistem menampilkan validasi kewajaran umum: leak guard, split, seed, preprocessing, dan catatan kenapa hasil bisa beda dari tools lain.</p><button className="ghost-button small" onClick={() => setTab("training")}>Lihat Model</button></div>
                </div>
              </div>
              <div className="glass card-pad">
                <SectionTitle eyebrow="Preparation Log" title="Catatan pengolahan otomatis" />
                <div className="insight-list">{preparationNotes.map((item, index) => <div key={index}><CheckCircle2 size={16} /> {item}</div>)}</div>
              </div>
              <div className="glass card-pad"><SectionTitle eyebrow="Column Health" title="Kualitas per Kolom" /><DatasetPreview rows={profile.columns.map((c) => ({ Kolom: c.name, Tipe: c.kind, Missing: c.missing, Unik: c.unique, Rekomendasi: c.warning ?? "Aman" }))} /></div>
              <div className="glass card-pad"><div className="table-head"><SectionTitle eyebrow="Processed Dataset" title="Preview Data Olahan" /><button className="ghost-button small" onClick={downloadPreparedDataset}><Download size={15} /> Download Data Olahan</button></div><DatasetPreview rows={rows} /></div>
            </section>
          ) : null}

          {tab === "training" ? (
            <section className="panel-stack">
              <div className="glass card-pad">
                <SectionTitle eyebrow="Model Training Center" title="Perbandingan algoritma dan evaluasi realtime" desc="Akurasi dihitung langsung dari dataset aktif, bukan angka tempelan." />
                <div className="source-box glass-soft"><strong>Status validasi perhitungan</strong><span>Split dan K-Fold stratified berdasarkan target, seed tetap 42, preprocessing/encoder/median fit hanya dari data training, dan data testing hanya dipakai untuk evaluasi. Hasil tetap dihitung dari dataset aktif user, bukan dari pembanding bawaan.</span></div>
                <div className="progress-steps"><span>Read Data</span><ChevronRight size={14} /><span>Preprocessing</span><ChevronRight size={14} /><span>Training</span><ChevronRight size={14} /><span>Evaluation</span><ChevronRight size={14} /><span>Report</span></div>
                <TrainingResults results={results} activeMetric={activeMetric} onMetricChange={setActiveMetric} />
              </div>
              <EvaluationIntegrityPanel results={results} target={target} features={effectiveFeatures} preparationNotes={preparationNotes} evaluationMode={evaluationMode} />
            </section>
          ) : null}

          {tab === "prediction" ? (
            <section className="panel-stack">
              <div className="glass card-pad">
                <SectionTitle eyebrow="Prediction Workspace" title="Prediksi data baru" desc="Form dibuat otomatis berdasarkan fitur dataset aktif. Jalankan atau hitung ulang model, lalu isi form untuk melihat hasil prediksi secara instan." />
                <div className="stat-grid prediction-stats-grid">
                  <StatCard icon={Database} label="Dataset aktif" value={fileName ? compact(fileName, 24) : "Belum ada"} sub={target ? `Target ${target}` : "Pilih target dulu"} />
                  <StatCard icon={Target} label="Fitur aktif" value={String(effectiveFeatures.length)} sub="Form otomatis mengikuti fitur ini" />
                  <StatCard icon={BarChart3} label="Model aktif" value={bestResult ? bestResult.algorithmName : "Belum dilatih"} sub={bestResult ? bestResult.evaluationLabel : "Jalankan training lebih dulu"} />
                  <StatCard icon={Gauge} label={`${metricLabel(activeMetric)} model`} value={bestResult ? formatPercent(metricValue(bestResult, activeMetric)) : "0%"} sub={bestResult ? `Accuracy ${formatPercent(bestResult.metrics.accuracy)} · F1 ${formatPercent(bestResult.metrics.f1)}` : "Belum ada metrik"} />
                </div>
                <div className="source-box glass-soft">
                  <strong>Sumber model aktif</strong>
                  <span>Dataset: {fileName || "belum ada"} · Target: {target || "belum dipilih"} · Fitur: {effectiveFeatures.length} · Algoritma aktif: {algorithms.map(algorithmName).join(", ") || "belum dipilih"}</span>
                  <div className="source-actions">
                    <button className="ghost-button small" onClick={() => setTab("workspace")}>Atur target/fitur</button>
                    <button className="primary-button small" onClick={runAnalysis} disabled={isRunning || !effectiveFeatures.length || !algorithms.length}>{bestResult ? "Hitung Ulang Model" : "Latih Model Sekarang"}</button>
                  </div>
                </div>
                {removedLeakageFeatures.length ? <div className="alert warning"><ShieldCheck size={18} /> Leak guard aktif: kolom {removedLeakageFeatures.join(", ")} tidak dipakai karena terdeteksi sebagai target/label turunan.</div> : null}
                {!bestResult ? <div className="empty-card glass-soft">Model belum tersedia. Klik <b>Latih Model Sekarang</b>; setelah itu form prediksi otomatis dibuat dari fitur dataset aktif.</div> : null}
                {bestResult ? <div className="dynamic-form">{effectiveFeatures.map((feature) => { const column = profile.columns.find((item) => item.name === feature); return <label key={feature}>{feature}<small>{column?.kind ?? "feature"}{column?.kind === "categorical" && column.uniqueValues.length ? ` · contoh: ${column.uniqueValues.slice(0, 4).join(", ")}` : ""}</small><input value={predictionInput[feature] ?? ""} onChange={(event) => setPredictionInput((current) => ({ ...current, [feature]: event.target.value }))} placeholder={`Isi ${feature}`} list={`list-${feature}`} />{column?.kind === "categorical" ? <datalist id={`list-${feature}`}>{column.uniqueValues.slice(0, 30).map((value) => <option value={value} key={value} />)}</datalist> : null}</label>; })}</div> : null}
                {prediction ? <div className="prediction-card glass-soft"><span>Hasil Prediksi</span><strong>{prediction.label}</strong><p>Confidence {formatPercent(prediction.confidence)} · Model aktif {bestResult?.algorithmName} · Dipilih by {metricLabel(activeMetric)}</p><div className="prob-list">{Object.entries(prediction.probabilities).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => <div key={label}><span>{label}</span><b>{formatPercent(value)}</b></div>)}</div><button className="ghost-button small" onClick={saveCurrentPrediction} disabled={!isSignedIn || cloudBusy}><Database size={15} /> Simpan Riwayat Prediksi</button></div> : null}
              </div>

              <div className="glass card-pad" id="massal">
                <SectionTitle eyebrow="Batch Prediction" title="Prediksi massal" desc="Upload file baru yang memiliki kolom fitur yang sama. Sistem akan memprediksi setiap baris dan menambahkan kolom Prediksi serta Confidence." />
                <div className="batch-steps glass-soft">
                  <div><b>1</b><span>Latih model dari dataset aktif.</span></div>
                  <div><b>2</b><span>Upload file baru yang hanya berisi kolom fitur yang sama.</span></div>
                  <div><b>3</b><span>Sistem menambahkan kolom Prediksi dan Confidence, lalu kamu bisa preview dan download hasilnya.</span></div>
                </div>
                <div className="source-box glass-soft"><strong>Kolom wajib untuk file prediksi massal</strong><span>{effectiveFeatures.length ? effectiveFeatures.join(", ") : "Pilih fitur dulu di Workspace"}</span></div>
                <div className="hero-actions compact-actions"><button className="ghost-button" onClick={downloadBatchTemplate} disabled={!effectiveFeatures.length}><Download size={17} /> Download Template</button><label className="primary-button"><UploadCloud size={18} /> Upload File Prediksi<input type="file" accept=".xlsx,.xls,.csv" onChange={handleBatchFile} hidden /></label></div>
                {batchError ? <div className="alert danger"><AlertTriangle size={18} /> {batchError}</div> : null}
                {!bestResult ? <div className="empty-card glass-soft">Prediksi massal butuh model aktif. Jalankan training terlebih dahulu.</div> : null}
                {batchSummary ? (
                  <>
                    <div className="stat-grid prediction-stats-grid">
                      <StatCard icon={FileSpreadsheet} label="Data terbaca" value={numberFmt(batchSummary.rowCount)} sub="Baris valid untuk prediksi" />
                      <StatCard icon={Gauge} label="Rata-rata confidence" value={formatPercent(batchSummary.avgConfidence)} sub="Rata-rata keyakinan model" />
                      <StatCard icon={CheckCircle2} label="Akurasi label aktual" value={batchSummary.actualAccuracy !== null ? formatPercent(batchSummary.actualAccuracy) : "N/A"} sub={batchSummary.actualAccuracy !== null ? `Dibandingkan dengan kolom ${target}` : `Upload juga kolom ${target} jika ingin mengukur akurasi`} />
                      <StatCard icon={Layers3} label="Jumlah kelas keluar" value={String(batchSummary.distribution.length)} sub="Distribusi hasil prediksi file baru" />
                    </div>
                    <div className="chart-grid two prediction-chart-grid">
                      <div className="chart-card glass-soft">
                        <h3>Distribusi hasil prediksi massal</h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <BarChart data={batchSummary.distribution} layout="vertical">
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.1)" />
                            <XAxis type="number" stroke="#cbd5e1" fontSize={12} />
                            <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={12} width={140} />
                            <Tooltip {...CHART_TOOLTIP_PROPS} />
                            <Bar dataKey="value" radius={[0, 10, 10, 0]} fill="#7dd3fc" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="chart-card glass-soft">
                        <h3>Preview hasil prediksi massal</h3>
                        <DatasetPreview rows={batchPredictions.slice(0, 8)} />
                      </div>
                    </div>
                    <button className="ghost-button" onClick={() => downloadFile("batch-prediction.csv", rowsToCsv(batchPredictions), "text/csv;charset=utf-8")}><Download size={17} /> Download Hasil</button>
                  </>
                ) : bestResult ? <div className="empty-card glass-soft">Belum ada file prediksi massal yang diupload.</div> : null}
              </div>
            </section>
          ) : null}

          {tab === "reports" ? (
            <section className="panel-stack">
              <div className="glass card-pad">
                <SectionTitle eyebrow="Report Builder" title="Laporan otomatis untuk dataset dan model" desc="Export laporan JSON/CSV sebagai bahan dokumentasi, presentasi, atau analisis lanjutan." />
                <div className="report-grid">
                  <button className="report-card" onClick={exportReport}><FileSpreadsheet size={28} /><strong>Export Full Report</strong><span>Dataset profile, target, fitur, model, metrik, dan feature importance.</span></button>
                  <button className="report-card" onClick={exportMetricsCsv}><BarChart3 size={28} /><strong>Export Metrics CSV</strong><span>Akurasi, precision, recall, F1-score, dan durasi model.</span></button>
                  <button className="report-card" onClick={() => downloadFile("cleaned-dataset.csv", rowsToCsv(rows), "text/csv;charset=utf-8")}><Download size={28} /><strong>Export Dataset</strong><span>Download dataset aktif yang sudah dibaca sistem.</span></button>
                </div>
                <div className="ai-summary glass-soft">
                  <LineChart size={24} />
                  <div><strong>Kesimpulan otomatis</strong><p>Dataset <b>{fileName}</b> memiliki {profile.rowCount} baris dan {profile.columnCount} kolom. Target aktif adalah <b>{target}</b>. {bestResult ? <>Model terbaik saat ini adalah <b>{bestResult.algorithmName}</b> dengan akurasi <b>{formatPercent(bestResult.metrics.accuracy)}</b>.</> : "Jalankan analisis untuk mendapatkan rekomendasi model terbaik."}</p></div>
                </div>
              </div>
            </section>
          ) : null}

          {tab === "projects" ? (
            <section className="panel-stack">
              <div className="workspace-head glass">
                <div>
                  <span className="badge"><GitBranch size={16} /> Project Workspace</span>
                  <h1><span className="gradient-text">Workspace tersimpan</span> untuk project, dataset, job, model, dan prediksi.</h1>
                  <p>Mode production menyimpan metadata ke Supabase dengan RLS. Jika env belum diisi, fitur tetap berjalan sebagai local demo.</p>
                </div>
                <button className="primary-button" onClick={saveActiveDatasetToCloud} disabled={!isSignedIn || !profile || cloudBusy}><Database size={18} /> Simpan Dataset Aktif</button>
              </div>
              <div className="split-grid">
                <div className="glass card-pad">
                  <SectionTitle eyebrow="Projects" title="Buat dan kelola project analisis" desc="Setiap project bisa menyimpan dataset, target, fitur, hasil evaluasi, prediksi, dan laporan." />
                  <div className="inline-form">
                    <input value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="Nama project" />
                    <button className="primary-button small" onClick={handleCreateProject} disabled={!isSignedIn || cloudBusy}>Buat Project</button>
                  </div>
                  <div className="list-stack">
                    {cloudProjects.length ? cloudProjects.map((project) => (
                      <button key={project.id} className={activeProjectId === project.id ? "list-item active" : "list-item"} onClick={() => setActiveProjectId(project.id)}>
                        <strong>{project.name}</strong>
                        <span>{project.status} · {new Date(project.updated_at).toLocaleString("id-ID")}</span>
                      </button>
                    )) : <div className="empty-card glass-soft">Belum ada project cloud. Login dan buat project pertama.</div>}
                  </div>
                </div>
                <div className="glass card-pad">
                  <SectionTitle eyebrow="Datasets" title="Dataset tersimpan" desc="Dataset upload disimpan sebagai metadata, column profile, dan baris JSON di Supabase." />
                  <div className="list-stack">
                    {cloudDatasets.length ? cloudDatasets.map((dataset) => (
                      <button key={dataset.id} className={activeDatasetId === dataset.id ? "list-item active" : "list-item"} onClick={() => loadCloudDataset(dataset.id)}>
                        <strong>{dataset.name}</strong>
                        <span>{dataset.row_count} baris · {dataset.column_count} kolom · Quality {dataset.quality_score ?? "-"}/100 · klik untuk muat ke workspace</span>
                      </button>
                    )) : <div className="empty-card glass-soft">Belum ada dataset tersimpan di cloud.</div>}
                  </div>
                </div>
              </div>
              <div className="glass card-pad">
                <SectionTitle eyebrow="Production Pipeline" title="Alur SaaS yang sudah disiapkan" />
                <div className="pipeline-grid">
                  {[
                    [UploadCloud, "Upload", "CSV/XLSX dibaca dan diprofilkan."],
                    [Database, "Persist", "Dataset, columns, rows, dan profile disimpan."],
                    [Activity, "Job", "Training disimpan sebagai analysis job."],
                    [BarChart3, "Model", "Metrik dan model result masuk registry."],
                    [Target, "Predict", "Prediksi tersimpan ke history."],
                    [ShieldCheck, "Audit", "Aksi penting masuk audit log."],
                  ].map(([Icon, title, desc]) => <div className="pipeline-card" key={String(title)}><Icon size={24} /><strong>{String(title)}</strong><span>{String(desc)}</span></div>)}
                </div>
              </div>
            </section>
          ) : null}

        </>
      ) : null}
    </main>
  );
}
