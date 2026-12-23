import React, { useEffect, useState } from 'react';
import {
  Save,
  UserPlus,
  Download,
  Upload,
  RotateCcw,
  Database,
  KeyRound,
  Trash2,
  FileCode2,
} from 'lucide-react';
import type { GarudaDatabase, SchoolSetting } from '../../types/garuda';
import { apiFetch } from '../../lib/api';

interface SettingsAdminViewProps {
  route: string;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

interface MasterSqlInfo {
  tableCount: number;
  tables: string[];
  sqlPreview: string;
  totalSqlBytes: number;
}

export const SettingsAdminView: React.FC<SettingsAdminViewProps> = ({ route, db, onRefresh }) => {
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [settingForm, setSettingForm] = useState<SchoolSetting>(db.setting);
  const [runningText, setRunningText] = useState<string>(db.running_text[0]?.text ?? '');

  // User management
  const [newAdmin, setNewAdmin] = useState({ username: '', nama_lengkap: '', email: '', password: '' });
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  // DB Manager
  const [confirmReset, setConfirmReset] = useState(false);
  const [clearTableTarget, setClearTableTarget] = useState<string>('log');
  const [sqlInfo, setSqlInfo] = useState<MasterSqlInfo | null>(null);
  const [dbTab, setDbTab] = useState<'ops' | 'sql' | 'logs'>('ops');

  useEffect(() => {
    setSettingForm(db.setting);
    setRunningText(db.running_text[0]?.text ?? '');
  }, [db.setting, db.running_text]);

  useEffect(() => {
    if (route === 'dbmanager' && !sqlInfo) {
      apiFetch<MasterSqlInfo>('/api/master-sql')
        .then(setSqlInfo)
        .catch(() => {});
    }
  }, [route, sqlInfo]);

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const notifyError = (msg: string) => {
    setStatusMsg('');
    setErrorMsg(msg);
  };

  const banner = (
    <>
      {statusMsg && (
        <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
          {errorMsg}
        </div>
      )}
    </>
  );

  // --- 1. PROFILE SEKOLAH (settings) ---
  if (route === 'settings') {
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6 max-w-5xl">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">Profil Sekolah & Identitas Aplikasi</h2>
          <p className="text-xs text-slate-500 mb-6">
            Identitas sekolah digunakan untuk kop kartu peserta ujian, berita acara, daftar hadir, dan rapor.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify(settingForm) });
                await apiFetch('/api/running-text', { method: 'POST', body: JSON.stringify({ text: runningText }) });
                await onRefresh();
                notify('Profil sekolah dan running text berhasil diperbarui.');
              } catch (err) {
                notifyError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
              }
            }}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Aplikasi</label>
                <input
                  type="text"
                  value={settingForm.nama_aplikasi}
                  onChange={(e) => setSettingForm({ ...settingForm, nama_aplikasi: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah</label>
                <input
                  type="text"
                  value={settingForm.sekolah}
                  onChange={(e) => setSettingForm({ ...settingForm, sekolah: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jenjang</label>
                <select
                  value={settingForm.jenjang}
                  onChange={(e) => setSettingForm({ ...settingForm, jenjang: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value={1}>SD / MI</option>
                  <option value={2}>SMP / MTs</option>
                  <option value={3}>SMA / MA / SMK</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kode Sekolah</label>
                <input
                  type="text"
                  value={settingForm.kode_sekolah}
                  onChange={(e) => setSettingForm({ ...settingForm, kode_sekolah: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
                <input
                  type="text"
                  value={settingForm.npsn}
                  onChange={(e) => setSettingForm({ ...settingForm, npsn: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kota / Kabupaten</label>
                <input
                  type="text"
                  value={settingForm.kota}
                  onChange={(e) => setSettingForm({ ...settingForm, kota: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kepala Sekolah</label>
                <input
                  type="text"
                  value={settingForm.kepsek}
                  onChange={(e) => setSettingForm({ ...settingForm, kepsek: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NIP Kepala Sekolah</label>
                <input
                  type="text"
                  value={settingForm.nip}
                  onChange={(e) => setSettingForm({ ...settingForm, nip: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Sekolah</label>
                <input
                  type="text"
                  value={settingForm.alamat}
                  onChange={(e) => setSettingForm({ ...settingForm, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email & Website</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settingForm.email}
                    onChange={(e) => setSettingForm({ ...settingForm, email: e.target.value })}
                    className="w-1/2 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={settingForm.web}
                    onChange={(e) => setSettingForm({ ...settingForm, web: e.target.value })}
                    className="w-1/2 px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Running Text Pengumuman</label>
              <input
                type="text"
                value={runningText}
                onChange={(e) => setRunningText(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                placeholder="Teks berjalan di bagian atas dashboard..."
              />
            </div>

            <div className="flex items-center gap-6 pt-1">
              <div className="flex items-center gap-3">
                <img
                  src={settingForm.logo_kiri || '/garuda/img/garuda.svg'}
                  alt="Logo Kiri"
                  className="w-10 h-10 object-contain border border-slate-200 rounded p-1"
                  referrerPolicy="no-referrer"
                />
                <span className="text-xs text-slate-500">Logo Utama ({settingForm.logo_kiri})</span>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingForm.cbt_only === 1}
                  onChange={(e) => setSettingForm({ ...settingForm, cbt_only: e.target.checked ? 1 : 0 })}
                />
                <span>Mode CBT Only (Sembunyikan menu E-Learning & Rapor secara default)</span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Sekolah</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  // --- 2. USER MANAGEMENT (useradmin, userguru, usersiswa) ---
  if (route === 'useradmin' || route === 'userguru' || route === 'usersiswa') {
    const targetGroupId = route === 'useradmin' ? 1 : route === 'userguru' ? 2 : 3;
    const roleLabel = route === 'useradmin' ? 'Administrator' : route === 'userguru' ? 'Guru' : 'Siswa';
    const userIds = db.users_groups.filter((g) => g.group_id === targetGroupId).map((g) => g.user_id);
    const filteredUsers = db.users.filter((u) => userIds.includes(u.id));

    return (
      <div className="space-y-6">
        {banner}
        {route === 'useradmin' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 mb-3">Tambah Akun Administrator</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newAdmin.username || !newAdmin.nama_lengkap) return;
                await apiFetch('/api/users/create-admin', {
                  method: 'POST',
                  body: JSON.stringify(newAdmin),
                });
                setNewAdmin({ username: '', nama_lengkap: '', email: '', password: '' });
                await onRefresh();
                notify('Administrator baru berhasil dibuat.');
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3"
            >
              <input
                required
                type="text"
                placeholder="Username"
                value={newAdmin.username}
                onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                required
                type="text"
                placeholder="Nama Lengkap"
                value={newAdmin.nama_lengkap}
                onChange={(e) => setNewAdmin({ ...newAdmin, nama_lengkap: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                type="email"
                placeholder="Email"
                value={newAdmin.email}
                onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <input
                required
                type="password"
                placeholder="Password"
                value={newAdmin.password}
                onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Tambah Admin</span>
              </button>
            </form>
          </section>
        )}

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">Manajemen Akun {roleLabel}</h2>
          <p className="text-xs text-slate-500 mb-4">Total {filteredUsers.length} akun terdaftar.</p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Username</th>
                  <th className="py-2.5 px-3 font-semibold">Nama</th>
                  <th className="py-2.5 px-3 font-semibold">Email</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900">{u.username}</td>
                    <td className="py-2.5 px-3 text-slate-800">
                      {u.first_name} {u.last_name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{u.email}</td>
                    <td className="py-2.5 px-3 font-medium">
                      <span className={u.active === 1 ? 'text-emerald-700' : 'text-red-600'}>
                        {u.active === 1 ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/users/toggle-active/${u.id}`, { method: 'POST' });
                          await onRefresh();
                          notify(`Status akun ${u.username} diubah.`);
                        }}
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer"
                      >
                        {u.active === 1 ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(u.id);
                          setResetPasswordVal('');
                        }}
                        className="text-xs font-medium text-teal-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Reset Password</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {resetTargetId !== null && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-sm w-full">
              <h3 className="font-display text-base font-semibold text-slate-900 mb-3">Reset Password Akun</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!resetPasswordVal) return;
                  await apiFetch(`/api/users/reset-password/${resetTargetId}`, {
                    method: 'POST',
                    body: JSON.stringify({ password: resetPasswordVal }),
                  });
                  setResetTargetId(null);
                  notify('Password akun berhasil direset.');
                }}
                className="space-y-3"
              >
                <input
                  required
                  type="password"
                  placeholder="Masukkan password baru"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetTargetId(null)}
                    className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer"
                  >
                    Simpan Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- 3. DATABASE MANAGER & SQL EXPLORER (dbmanager) ---
  const clearableTables: Array<{ key: keyof GarudaDatabase; label: string }> = [
    { key: 'log', label: 'Log Aktivitas Sistem (log)' },
    { key: 'log_ujian', label: 'Log Ujian Siswa (log_ujian)' },
    { key: 'log_materi', label: 'Log Materi/Tugas (log_materi)' },
    { key: 'cbt_durasi_siswa', label: 'Durasi Ujian Siswa (cbt_durasi_siswa)' },
    { key: 'cbt_soal_siswa', label: 'Jawaban Soal Siswa (cbt_soal_siswa)' },
    { key: 'cbt_nilai', label: 'Nilai Ujian Siswa (cbt_nilai)' },
    { key: 'post', label: 'Pengumuman (post)' },
  ];

  const triggerAuthenticatedDownload = async (endpoint: string, filename: string) => {
    try {
      const token = localStorage.getItem('garudacbt_token') || '';
      const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Gagal mengunduh berkas backup.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Berkas ${filename} berhasil diunduh.`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Gagal download.');
    }
  };

  return (
    <div className="space-y-6">
      {banner}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDbTab('ops')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            dbTab === 'ops' ? 'bg-teal-700 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Backup, Restore & Reset
        </button>
        <button
          type="button"
          onClick={() => setDbTab('sql')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer flex items-center gap-1.5 ${
            dbTab === 'sql' ? 'bg-teal-700 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          <span>Master SQL & 76 Skema Tabel</span>
        </button>
        <button
          type="button"
          onClick={() => setDbTab('logs')}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
            dbTab === 'logs' ? 'bg-teal-700 text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Log Aktivitas ({db.log.length})
        </button>
      </div>

      {dbTab === 'ops' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900">
              <Database className="w-5 h-5 text-teal-700" />
              <h2 className="font-display text-base font-semibold">Backup & Restore Database</h2>
            </div>
            <p className="text-xs text-slate-500">
              Unduh seluruh data sekolah, bank soal, jadwal, nilai, dan rapor dalam format JSON atau dump SQL MySQL/MariaDB.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => triggerAuthenticatedDownload('/api/db/backup', 'garudacbt-backup.json')}
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => triggerAuthenticatedDownload('/api/db/backup-sql', 'garudacbt-backup.sql')}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export SQL</span>
              </button>
              <label className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Restore JSON</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      const parsed = JSON.parse(text);
                      await apiFetch('/api/db/restore', { method: 'POST', body: JSON.stringify(parsed) });
                      await onRefresh();
                      notify('Database berhasil dipulihkan dari berkas backup JSON.');
                    } catch (err) {
                      notifyError(err instanceof Error ? err.message : 'Gagal restore backup.');
                    }
                  }}
                />
              </label>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Pemeliharaan & Reset Data</h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={clearTableTarget}
                onChange={(e) => setClearTableTarget(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {clearableTables.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={async () => {
                  await apiFetch('/api/db/clear-table', {
                    method: 'POST',
                    body: JSON.stringify({ table: clearTableTarget }),
                  });
                  await onRefresh();
                  notify(`Tabel ${clearTableTarget} berhasil dikosongkan.`);
                }}
                className="px-3.5 py-2 border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Kosongkan Tabel</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-200">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Database ke Data Awal</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <span className="text-xs text-red-800 font-medium">
                    Yakin mereset seluruh data kembali ke seed awal?
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch('/api/db/reset', { method: 'POST' });
                      setConfirmReset(false);
                      await onRefresh();
                      notify('Database berhasil direset ke kondisi awal.');
                    }}
                    className="px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded cursor-pointer"
                  >
                    Ya, Reset Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs rounded cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {dbTab === 'sql' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Master Schema GarudaCBT (`data/sql/master.sql`)
              </h2>
              <p className="text-xs text-slate-500">
                {sqlInfo
                  ? `${sqlInfo.tableCount} tabel terdefinisi · Total ${(sqlInfo.totalSqlBytes / 1024).toFixed(1)} KB SQL`
                  : 'Memuat metadata skema...'}
              </p>
            </div>
          </div>

          {sqlInfo && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2 text-[11px] font-mono">
                {sqlInfo.tables.map((tbl) => (
                  <div key={tbl} className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-slate-700 truncate">
                    {tbl}
                  </div>
                ))}
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">Pratinjau DDL `master.sql`</div>
                <pre className="p-4 bg-slate-900 text-slate-100 text-[11px] font-mono rounded-lg overflow-x-auto max-h-96 leading-relaxed">
                  {sqlInfo.sqlPreview}
                </pre>
              </div>
            </>
          )}
        </section>
      )}

      {dbTab === 'logs' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Log Aktivitas Sistem Terbaru</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Waktu</th>
                  <th className="py-2.5 px-3 font-semibold">Role</th>
                  <th className="py-2.5 px-3 font-semibold">Aktivitas</th>
                  <th className="py-2.5 px-3 font-semibold">IP / Perangkat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {db.log.map((l) => (
                  <tr key={l.id_log}>
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{l.log_time}</td>
                    <td className="py-2 px-3 font-medium text-slate-800 uppercase">{l.name_group}</td>
                    <td className="py-2 px-3 text-slate-700">{l.log_desc}</td>
                    <td className="py-2 px-3 text-slate-500">
                      {l.address} · {l.device}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
