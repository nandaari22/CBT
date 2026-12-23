import React, { useMemo, useState } from 'react';
import {
  Save,
  Printer,
  Download,
  Upload,
  Plus,
  Check,
  BookOpen,
  Award,
  FileText,
  GraduationCap,
} from 'lucide-react';
import type {
  AuthSession,
  BukuInduk,
  GarudaDatabase,
  RaporAdminSetting,
} from '../../types/garuda';
import { apiFetch, calcPredikat, exportRowsToExcel, parseExcelFile } from '../../lib/api';

interface RaporViewProps {
  route: string;
  session: AuthSession;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

export const RaporView: React.FC<RaporViewProps> = ({ route, session, db, onRefresh }) => {
  const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
  const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;
  const tpLabel = db.master_tp.find((t) => t.id_tp === activeTp)?.tahun ?? '2022/2023';
  const smtLabel = db.master_smt.find((s) => s.id_smt === activeSmt)?.smt ?? 'Ganjil';

  const defaultKelasId =
    (session.role === 'guru' && session.guru?.jabatan?.id_kelas) ||
    db.master_kelas[0]?.id_kelas ||
    1;
  const defaultMapelId =
    (session.role === 'guru' && session.guru?.jabatan?.mapel_kelas?.[0]?.id_mapel) ||
    db.master_mapel.find((m) => m.status === 1)?.id_mapel ||
    8;

  const [selectedKelas, setSelectedKelas] = useState<number>(defaultKelasId);
  const [selectedMapel, setSelectedMapel] = useState<number>(defaultMapelId);
  const [selectedEkstra, setSelectedEkstra] = useState<number>(db.master_ekstra[0]?.id_ekstra ?? 1);
  const [nilaiTab, setNilaiTab] = useState<'harian' | 'pts' | 'akhir' | 'ekstra'>('harian');
  const [cetakTab, setCetakTab] = useState<'akhir' | 'pts' | 'ledger' | 'dkn'>('akhir');
  const [selectedSiswaPrint, setSelectedSiswaPrint] = useState<number>(0);
  const [showBgRapor, setShowBgRapor] = useState<boolean>(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Local states for admin rapor setting
  const currentSetting: RaporAdminSetting = db.rapor_admin_setting.find(
    (s) => s.id_tp === activeTp && s.id_smt === activeSmt
  ) ?? {
    id_setting: 1,
    id_tp: activeTp,
    id_smt: activeSmt,
    kkm_tunggal: 1,
    kkm: 75,
    bobot_ph: 40,
    bobot_pts: 30,
    bobot_pas: 30,
    bobot_absen: 0,
    tgl_rapor_akhir: '2022-12-23',
    tgl_rapor_kelas_akhir: '2023-06-16',
    tgl_rapor_pts: '2022-10-15',
    nip_kepsek: 1,
    nip_walikelas: 1,
  };
  const [settingForm, setSettingForm] = useState<RaporAdminSetting>(currentSetting);

  // KKM state
  const currentKkm = db.rapor_kkm.find(
    (k) => k.id_kelas === selectedKelas && k.id_mapel === selectedMapel && k.id_tp === activeTp && k.id_smt === activeSmt
  );
  const [kkmDraft, setKkmDraft] = useState<{
    kkm: number;
    bobot_ph: number;
    bobot_pts: number;
    bobot_pas: number;
    bobot_absen: number;
    beban_jam: number;
  } | null>(null);

  // KI/KD form
  const [kikdForm, setKikdForm] = useState<{ id_kikd?: number; aspek: 1 | 2; materi_kikd: string }>({
    aspek: 1,
    materi_kikd: '',
  });

  // Inline editing rows for nilai
  const [harianEdits, setHarianEdits] = useState<Record<number, Record<string, string>>>({});
  const [ptsEdits, setPtsEdits] = useState<Record<number, number>>({});
  const [pasEdits, setPasEdits] = useState<Record<number, number>>({});
  const [ekstraEdits, setEkstraEdits] = useState<Record<number, { nilai: number; deskripsi: string }>>({});

  // Wali input drafts
  const [sikapJenis, setSikapJenis] = useState<1 | 2>(1);
  const [sikapDrafts, setSikapDrafts] = useState<Record<number, { predikat: string; deskripsi: string }>>({});
  const [prestasiDrafts, setPrestasiDrafts] = useState<
    Record<number, { ranking: number; deskripsi: string; p1: string; p1_desk: string }>
  >({});
  const [fisikDrafts, setFisikDrafts] = useState<
    Record<number, { tinggi: number; berat: number; penglihatan: string; pendengaran: string; gigi: string }>
  >({});
  const [catatanDrafts, setCatatanDrafts] = useState<
    Record<number, { sakit: number; izin: number; alpa: number; deskripsi: string; naik: number }>
  >({});

  // Buku Induk modal/form
  const [bukuModal, setBukuModal] = useState<Partial<BukuInduk> | null>(null);

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const notifyError = (msg: string) => {
    setStatusMsg('');
    setErrorMsg(msg);
  };

  const kelasSiswaIds = useMemo(
    () =>
      db.kelas_siswa
        .filter((ks) => ks.id_kelas === selectedKelas && ks.id_tp === activeTp && ks.id_smt === activeSmt)
        .map((ks) => ks.id_siswa),
    [db.kelas_siswa, selectedKelas, activeTp, activeSmt]
  );

  const kelasSiswaList = useMemo(() => {
    const filtered = db.master_siswa.filter((s) => kelasSiswaIds.includes(s.id_siswa));
    return filtered.length > 0 ? filtered : db.master_siswa.slice(0, 8);
  }, [db.master_siswa, kelasSiswaIds]);

  const activeMapels = useMemo(
    () => db.master_mapel.filter((m) => m.status === 1),
    [db.master_mapel]
  );

  const effectiveKkm = useMemo(() => {
    if (currentSetting.kkm_tunggal === 1) return currentSetting.kkm;
    return currentKkm?.kkm ?? currentSetting.kkm;
  }, [currentSetting, currentKkm]);

  const effectiveBobot = useMemo(() => {
    if (currentSetting.kkm_tunggal === 1 || !currentKkm) {
      return {
        ph: currentSetting.bobot_ph,
        pts: currentSetting.bobot_pts,
        pas: currentSetting.bobot_pas,
      };
    }
    return {
      ph: currentKkm.bobot_ph,
      pts: currentKkm.bobot_pts,
      pas: currentKkm.bobot_pas,
    };
  }, [currentSetting, currentKkm]);

  const banner = (
    <>
      {statusMsg && (
        <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg no-print">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg no-print">
          {errorMsg}
        </div>
      )}
    </>
  );

  // --- 1. SETTING RAPOR (ADMIN) ---
  if (route === 'rapor') {
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6 max-w-4xl">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">Pengaturan Rapor Semester</h2>
          <p className="text-xs text-slate-500 mb-6">
            Konfigurasi KKM tunggal/per-mapel, bobot nilai akhir, serta tanggal pembagian rapor TP {tpLabel} Semester {smtLabel}.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/api/rapor/setting', {
                  method: 'POST',
                  body: JSON.stringify({ ...settingForm, id_tp: activeTp, id_smt: activeSmt }),
                });
                await onRefresh();
                notify('Pengaturan rapor berhasil disimpan.');
              } catch (err) {
                notifyError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
              }
            }}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode KKM</label>
                <select
                  value={settingForm.kkm_tunggal}
                  onChange={(e) => setSettingForm({ ...settingForm, kkm_tunggal: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value={1}>KKM Tunggal (Berlaku Semua Mapel)</option>
                  <option value={0}>KKM Multi (Diatur Per Kelas & Mapel)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nilai KKM Default</label>
                <input
                  type="number"
                  min={50}
                  max={95}
                  value={settingForm.kkm}
                  onChange={(e) => setSettingForm({ ...settingForm, kkm: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PH (%)</label>
                <input
                  type="number"
                  value={settingForm.bobot_ph}
                  onChange={(e) => setSettingForm({ ...settingForm, bobot_ph: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PTS (%)</label>
                <input
                  type="number"
                  value={settingForm.bobot_pts}
                  onChange={(e) => setSettingForm({ ...settingForm, bobot_pts: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PAS (%)</label>
                <input
                  type="number"
                  value={settingForm.bobot_pas}
                  onChange={(e) => setSettingForm({ ...settingForm, bobot_pas: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bobot Absensi (%)</label>
                <input
                  type="number"
                  value={settingForm.bobot_absen}
                  onChange={(e) => setSettingForm({ ...settingForm, bobot_absen: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Rapor PTS</label>
                <input
                  type="date"
                  value={settingForm.tgl_rapor_pts}
                  onChange={(e) => setSettingForm({ ...settingForm, tgl_rapor_pts: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Rapor Akhir</label>
                <input
                  type="date"
                  value={settingForm.tgl_rapor_akhir}
                  onChange={(e) => setSettingForm({ ...settingForm, tgl_rapor_akhir: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Kelulusan / Akhir Jenjang</label>
                <input
                  type="date"
                  value={settingForm.tgl_rapor_kelas_akhir}
                  onChange={(e) => setSettingForm({ ...settingForm, tgl_rapor_kelas_akhir: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingForm.nip_kepsek === 1}
                  onChange={(e) => setSettingForm({ ...settingForm, nip_kepsek: e.target.checked ? 1 : 0 })}
                />
                <span>Tampilkan NIP Kepala Sekolah di Rapor</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingForm.nip_walikelas === 1}
                  onChange={(e) => setSettingForm({ ...settingForm, nip_walikelas: e.target.checked ? 1 : 0 })}
                />
                <span>Tampilkan NIP Wali Kelas di Rapor</span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Rapor</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  // --- 2. KKM & BOBOT ---
  if (route === 'rapor/raporkkm') {
    const formVal = kkmDraft ?? {
      kkm: currentKkm?.kkm ?? currentSetting.kkm,
      bobot_ph: currentKkm?.bobot_ph ?? currentSetting.bobot_ph,
      bobot_pts: currentKkm?.bobot_pts ?? currentSetting.bobot_pts,
      bobot_pas: currentKkm?.bobot_pas ?? currentSetting.bobot_pas,
      bobot_absen: currentKkm?.bobot_absen ?? currentSetting.bobot_absen,
      beban_jam: currentKkm?.beban_jam ?? 4,
    };

    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">KKM dan Bobot Nilai Rapor</h2>
              <p className="text-xs text-slate-500">Atur Kriteria Ketuntasan Minimal dan proporsi nilai per kelas & mata pelajaran.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedKelas}
                onChange={(e) => {
                  setSelectedKelas(Number(e.target.value));
                  setKkmDraft(null);
                }}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {db.master_kelas.map((k) => (
                  <option key={k.id_kelas} value={k.id_kelas}>
                    Kelas {k.nama_kelas}
                  </option>
                ))}
              </select>
              <select
                value={selectedMapel}
                onChange={(e) => {
                  setSelectedMapel(Number(e.target.value));
                  setKkmDraft(null);
                }}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {activeMapels.map((m) => (
                  <option key={m.id_mapel} value={m.id_mapel}>
                    {m.nama_mapel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/rapor/kkm', {
                method: 'POST',
                body: JSON.stringify({
                  ...formVal,
                  id_kelas: selectedKelas,
                  id_mapel: selectedMapel,
                  id_tp: activeTp,
                  id_smt: activeSmt,
                  jenis: 1,
                }),
              });
              setKkmDraft(null);
              await onRefresh();
              notify('KKM dan bobot mapel tersimpan.');
            }}
            className="grid grid-cols-2 md:grid-cols-6 gap-4 items-end mb-6 pb-6 border-b border-slate-200"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">KKM</label>
              <input
                type="number"
                value={formVal.kkm}
                onChange={(e) => setKkmDraft({ ...formVal, kkm: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PH (%)</label>
              <input
                type="number"
                value={formVal.bobot_ph}
                onChange={(e) => setKkmDraft({ ...formVal, bobot_ph: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PTS (%)</label>
              <input
                type="number"
                value={formVal.bobot_pts}
                onChange={(e) => setKkmDraft({ ...formVal, bobot_pts: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bobot PAS (%)</label>
              <input
                type="number"
                value={formVal.bobot_pas}
                onChange={(e) => setKkmDraft({ ...formVal, bobot_pas: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Beban Jam</label>
              <input
                type="number"
                value={formVal.beban_jam}
                onChange={(e) => setKkmDraft({ ...formVal, beban_jam: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Simpan</span>
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Kelas</th>
                  <th className="py-2.5 px-3 font-semibold">Mata Pelajaran</th>
                  <th className="py-2.5 px-3 font-semibold">KKM</th>
                  <th className="py-2.5 px-3 font-semibold">PH / PTS / PAS</th>
                  <th className="py-2.5 px-3 font-semibold">Beban Jam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {db.rapor_kkm.map((row) => {
                  const kls = db.master_kelas.find((k) => k.id_kelas === row.id_kelas);
                  const mpl = db.master_mapel.find((m) => m.id_mapel === row.id_mapel);
                  return (
                    <tr key={row.id_kkm}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{kls?.nama_kelas || row.id_kelas}</td>
                      <td className="py-2.5 px-3 text-slate-700">{mpl?.nama_mapel || row.id_mapel}</td>
                      <td className="py-2.5 px-3 font-semibold text-teal-700">{row.kkm}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {row.bobot_ph}% / {row.bobot_pts}% / {row.bobot_pas}%
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{row.beban_jam} JP</td>
                    </tr>
                  );
                })}
                {db.rapor_kkm.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Belum ada KKM khusus tersimpan. Menggunakan KKM default {currentSetting.kkm}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- 3. INDIKATOR KI/KD ---
  if (route === 'rapor/raporkikd') {
    const kikds = db.rapor_kikd.filter((k) => k.id_mapel_kelas === selectedMapel);
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Indikator KI / KD Deskripsi Rapor</h2>
              <p className="text-xs text-slate-500">Kompetensi Dasar Pengetahuan (KI-3) dan Keterampilan (KI-4) per mata pelajaran.</p>
            </div>
            <select
              value={selectedMapel}
              onChange={(e) => setSelectedMapel(Number(e.target.value))}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {activeMapels.map((m) => (
                <option key={m.id_mapel} value={m.id_mapel}>
                  {m.nama_mapel}
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!kikdForm.materi_kikd.trim()) return;
              await apiFetch('/api/rapor/kikd', {
                method: 'POST',
                body: JSON.stringify({
                  ...kikdForm,
                  id_mapel_kelas: selectedMapel,
                  id_tp: activeTp,
                  id_smt: activeSmt,
                }),
              });
              setKikdForm({ aspek: 1, materi_kikd: '' });
              await onRefresh();
              notify('Indikator KI/KD disimpan.');
            }}
            className="flex flex-wrap gap-3 mb-6 pb-6 border-b border-slate-200"
          >
            <select
              value={kikdForm.aspek}
              onChange={(e) => setKikdForm({ ...kikdForm, aspek: Number(e.target.value) as 1 | 2 })}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              <option value={1}>KI-3 Pengetahuan</option>
              <option value={2}>KI-4 Keterampilan</option>
            </select>
            <input
              type="text"
              placeholder="Contoh: Memahami operasi himpunan dan relasi fungsi"
              value={kikdForm.materi_kikd}
              onChange={(e) => setKikdForm({ ...kikdForm, materi_kikd: e.target.value })}
              className="flex-1 min-w-[260px] px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah KI/KD</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((aspek) => (
              <div key={aspek} className="border border-slate-200 rounded-lg p-4">
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  {aspek === 1 ? 'KI-3 Pengetahuan' : 'KI-4 Keterampilan'}
                </h3>
                <ul className="space-y-2 text-xs text-slate-700">
                  {kikds
                    .filter((k) => k.aspek === aspek)
                    .map((k, idx) => (
                      <li key={k.id_kikd} className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 last:border-0">
                        <span>
                          <span className="font-mono text-slate-400 mr-1.5">{aspek === 1 ? '3.' : '4.'}{idx + 1}</span>
                          {k.materi_kikd}
                        </span>
                      </li>
                    ))}
                  {kikds.filter((k) => k.aspek === aspek).length === 0 && (
                    <li className="text-slate-400">Belum ada indikator untuk aspek ini.</li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // --- 4. INPUT NILAI MAPEL (HARIAN, PTS, PAS/AKHIR, EKSTRA) ---
  if (route === 'rapor/rapornilai' || route === 'rapor/rapornilaiguru') {
    const mapelObj = db.master_mapel.find((m) => m.id_mapel === selectedMapel);
    const ekstraObj = db.master_ekstra.find((e) => e.id_ekstra === selectedEkstra);

    const handleImportExcel = async (file: File) => {
      const rows = await parseExcelFile(file);
      let count = 0;
      for (const r of rows) {
        const namaKey = String(r.nama || r.Nama || r.nis || r.NIS || '').toLowerCase();
        const siswa = kelasSiswaList.find(
          (s) => s.nama.toLowerCase() === namaKey || s.nis === String(r.nis || r.NIS || '')
        );
        if (!siswa) continue;
        if (nilaiTab === 'pts') {
          const val = Number(r.nilai ?? r.Nilai ?? r.pts ?? r.PTS ?? 0);
          await apiFetch('/api/rapor/nilai', {
            method: 'POST',
            body: JSON.stringify({
              type: 'pts',
              item: {
                id_siswa: siswa.id_siswa,
                id_mapel: selectedMapel,
                id_kelas: selectedKelas,
                id_tp: activeTp,
                id_smt: activeSmt,
                nilai: val,
                predikat: calcPredikat(val, effectiveKkm),
              },
            }),
          });
          count++;
        } else if (nilaiTab === 'akhir') {
          const val = Number(r.nilai ?? r.Nilai ?? r.pas ?? r.PAS ?? 0);
          await apiFetch('/api/rapor/nilai', {
            method: 'POST',
            body: JSON.stringify({
              type: 'akhir',
              item: {
                id_siswa: siswa.id_siswa,
                id_mapel: selectedMapel,
                id_kelas: selectedKelas,
                id_tp: activeTp,
                id_smt: activeSmt,
                nilai: val,
                akhir: val,
                predikat: calcPredikat(val, effectiveKkm),
              },
            }),
          });
          count++;
        }
      }
      await onRefresh();
      notify(`${count} baris nilai berhasil diimpor dari Excel.`);
    };

    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Input Nilai Rapor</h2>
              <p className="text-xs text-slate-500">
                KKM Aktif: <span className="font-semibold text-slate-800 tabular-nums">{effectiveKkm}</span> · Bobot PH {effectiveBobot.ph}% / PTS {effectiveBobot.pts}% / PAS {effectiveBobot.pas}%
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(Number(e.target.value))}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {db.master_kelas.map((k) => (
                  <option key={k.id_kelas} value={k.id_kelas}>
                    Kelas {k.nama_kelas}
                  </option>
                ))}
              </select>
              {nilaiTab === 'ekstra' ? (
                <select
                  value={selectedEkstra}
                  onChange={(e) => setSelectedEkstra(Number(e.target.value))}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {db.master_ekstra.map((ek) => (
                    <option key={ek.id_ekstra} value={ek.id_ekstra}>
                      {ek.nama_ekstra}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={selectedMapel}
                  onChange={(e) => setSelectedMapel(Number(e.target.value))}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  {activeMapels.map((m) => (
                    <option key={m.id_mapel} value={m.id_mapel}>
                      {m.nama_mapel}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'harian', label: 'Nilai Harian (PH)' },
                  { id: 'pts', label: 'Nilai PTS' },
                  { id: 'akhir', label: 'Nilai PAS & Akhir' },
                  { id: 'ekstra', label: 'Ekstrakurikuler' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNilaiTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                    nilaiTab === t.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/garuda/format/template_${nilaiTab === 'akhir' ? 'pas' : nilaiTab}.xlsx`}
                download
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template Excel</span>
              </a>
              {(nilaiTab === 'pts' || nilaiTab === 'akhir') && (
                <label className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Excel</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImportExcel(f);
                    }}
                  />
                </label>
              )}
              <button
                type="button"
                onClick={() => {
                  const rows = kelasSiswaList.map((s) => {
                    const nh = db.rapor_nilai_harian.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel);
                    const npts = db.rapor_nilai_pts.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel);
                    const npas = db.rapor_nilai_akhir.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel);
                    return {
                      NIS: s.nis,
                      Nama: s.nama,
                      Mapel: mapelObj?.nama_mapel || '',
                      PH_Rata: nh?.p_rata_rata || '-',
                      PTS: npts?.nilai ?? '-',
                      PAS: npas?.nilai ?? '-',
                      Nilai_Akhir: npas?.akhir ?? '-',
                      Predikat: npas?.predikat ?? '-',
                    };
                  });
                  exportRowsToExcel(`nilai_${mapelObj?.kode || 'mapel'}.xlsx`, 'Nilai Rapor', rows);
                }}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Nilai</span>
              </button>
            </div>
          </div>

          {nilaiTab === 'harian' && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Siswa</th>
                      <th className="py-2.5 px-2 font-semibold">P1</th>
                      <th className="py-2.5 px-2 font-semibold">P2</th>
                      <th className="py-2.5 px-2 font-semibold">P3</th>
                      <th className="py-2.5 px-2 font-semibold">P4</th>
                      <th className="py-2.5 px-2 font-semibold">K1</th>
                      <th className="py-2.5 px-2 font-semibold">K2</th>
                      <th className="py-2.5 px-3 font-semibold">Rata P / Pred</th>
                      <th className="py-2.5 px-3 font-semibold">Rata K / Pred</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Simpan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {kelasSiswaList.map((s) => {
                      const existing = db.rapor_nilai_harian.find(
                        (n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel && n.id_tp === activeTp && n.id_smt === activeSmt
                      );
                      const d = harianEdits[s.id_siswa] ?? {
                        p1: existing?.p1 ?? '',
                        p2: existing?.p2 ?? '',
                        p3: existing?.p3 ?? '',
                        p4: existing?.p4 ?? '',
                        k1: existing?.k1 ?? '',
                        k2: existing?.k2 ?? '',
                      };
                      const pNums = [d.p1, d.p2, d.p3, d.p4].map(Number).filter((v) => !Number.isNaN(v) && v > 0);
                      const kNums = [d.k1, d.k2].map(Number).filter((v) => !Number.isNaN(v) && v > 0);
                      const pAvg = pNums.length ? Math.round(pNums.reduce((a, b) => a + b, 0) / pNums.length) : 0;
                      const kAvg = kNums.length ? Math.round(kNums.reduce((a, b) => a + b, 0) / kNums.length) : 0;
                      const pPred = pAvg > 0 ? calcPredikat(pAvg, effectiveKkm) : '-';
                      const kPred = kAvg > 0 ? calcPredikat(kAvg, effectiveKkm) : '-';

                      return (
                        <tr key={s.id_siswa}>
                          <td className="py-2 px-3">
                            <div className="font-medium text-slate-900">{s.nama}</div>
                            <div className="text-[11px] text-slate-400">{s.nis}</div>
                          </td>
                          {(['p1', 'p2', 'p3', 'p4', 'k1', 'k2'] as const).map((field) => (
                            <td key={field} className="py-2 px-1.5">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={d[field] ?? ''}
                                onChange={(e) =>
                                  setHarianEdits((prev) => ({
                                    ...prev,
                                    [s.id_siswa]: { ...d, [field]: e.target.value },
                                  }))
                                }
                                className="w-14 px-2 py-1 text-xs border border-slate-200 rounded text-center"
                              />
                            </td>
                          ))}
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {pAvg || '-'} ({pPred})
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {kAvg || '-'} ({kPred})
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch('/api/rapor/nilai', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    type: 'harian',
                                    item: {
                                      id_siswa: s.id_siswa,
                                      id_mapel: selectedMapel,
                                      id_kelas: selectedKelas,
                                      id_tp: activeTp,
                                      id_smt: activeSmt,
                                      p1: d.p1, p2: d.p2, p3: d.p3, p4: d.p4,
                                      p5: '', p6: '', p7: '', p8: '',
                                      p_rata_rata: String(pAvg),
                                      p_predikat: pPred,
                                      p_deskripsi: existing?.p_deskripsi || `Baik dalam penguasaan materi ${mapelObj?.nama_mapel || ''}`,
                                      k1: d.k1, k2: d.k2,
                                      k3: '', k4: '', k5: '', k6: '', k7: '', k8: '',
                                      k_rata_rata: String(kAvg),
                                      k_predikat: kPred,
                                      k_deskripsi: existing?.k_deskripsi || `Terampil mempraktikkan kompetensi ${mapelObj?.nama_mapel || ''}`,
                                      jml: pNums.length,
                                    },
                                  }),
                                });
                                await onRefresh();
                                notify(`Nilai harian ${s.nama} tersimpan.`);
                              }}
                              className="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                            >
                              Simpan
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {nilaiTab === 'pts' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">NIS</th>
                    <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">Nilai PTS</th>
                    <th className="py-2.5 px-3 font-semibold">Predikat</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {kelasSiswaList.map((s) => {
                    const existing = db.rapor_nilai_pts.find(
                      (n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel && n.id_tp === activeTp && n.id_smt === activeSmt
                    );
                    const val = ptsEdits[s.id_siswa] ?? existing?.nilai ?? 0;
                    const pred = val > 0 ? calcPredikat(val, effectiveKkm) : '-';
                    return (
                      <tr key={s.id_siswa}>
                        <td className="py-2.5 px-3 text-slate-500">{s.nis}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{s.nama}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={val}
                            onChange={(e) => setPtsEdits((p) => ({ ...p, [s.id_siswa]: Number(e.target.value) }))}
                            className="w-24 px-2.5 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-teal-700">{pred}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/rapor/nilai', {
                                method: 'POST',
                                body: JSON.stringify({
                                  type: 'pts',
                                  item: {
                                    id_siswa: s.id_siswa,
                                    id_mapel: selectedMapel,
                                    id_kelas: selectedKelas,
                                    id_tp: activeTp,
                                    id_smt: activeSmt,
                                    nilai: val,
                                    predikat: pred,
                                  },
                                }),
                              });
                              await onRefresh();
                              notify(`Nilai PTS ${s.nama} tersimpan.`);
                            }}
                            className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                          >
                            Simpan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {nilaiTab === 'akhir' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">Rata PH ({effectiveBobot.ph}%)</th>
                    <th className="py-2.5 px-3 font-semibold">PTS ({effectiveBobot.pts}%)</th>
                    <th className="py-2.5 px-3 font-semibold">Nilai PAS ({effectiveBobot.pas}%)</th>
                    <th className="py-2.5 px-3 font-semibold">Nilai Akhir</th>
                    <th className="py-2.5 px-3 font-semibold">Predikat</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {kelasSiswaList.map((s) => {
                    const nh = db.rapor_nilai_harian.find(
                      (n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel && n.id_tp === activeTp && n.id_smt === activeSmt
                    );
                    const npts = db.rapor_nilai_pts.find(
                      (n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel && n.id_tp === activeTp && n.id_smt === activeSmt
                    );
                    const existing = db.rapor_nilai_akhir.find(
                      (n) => n.id_siswa === s.id_siswa && n.id_mapel === selectedMapel && n.id_tp === activeTp && n.id_smt === activeSmt
                    );
                    const pasVal = pasEdits[s.id_siswa] ?? existing?.nilai ?? 0;
                    const phVal = Number(nh?.p_rata_rata || 0);
                    const ptsVal = Number(npts?.nilai || 0);
                    const totalBobot = effectiveBobot.ph + effectiveBobot.pts + effectiveBobot.pas || 100;
                    const computedAkhir = Math.round(
                      (phVal * effectiveBobot.ph + ptsVal * effectiveBobot.pts + pasVal * effectiveBobot.pas) /
                        totalBobot
                    );
                    const pred = computedAkhir > 0 ? calcPredikat(computedAkhir, effectiveKkm) : '-';

                    return (
                      <tr key={s.id_siswa}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{s.nama}</td>
                        <td className="py-2.5 px-3 text-slate-600">{phVal || '-'}</td>
                        <td className="py-2.5 px-3 text-slate-600">{ptsVal || '-'}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={pasVal}
                            onChange={(e) => setPasEdits((p) => ({ ...p, [s.id_siswa]: Number(e.target.value) }))}
                            className="w-24 px-2.5 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{computedAkhir}</td>
                        <td className="py-2.5 px-3 font-semibold text-teal-700">{pred}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/rapor/nilai', {
                                method: 'POST',
                                body: JSON.stringify({
                                  type: 'akhir',
                                  item: {
                                    id_siswa: s.id_siswa,
                                    id_mapel: selectedMapel,
                                    id_kelas: selectedKelas,
                                    id_tp: activeTp,
                                    id_smt: activeSmt,
                                    nilai: pasVal,
                                    akhir: computedAkhir,
                                    predikat: pred,
                                  },
                                }),
                              });
                              await onRefresh();
                              notify(`Nilai PAS & Akhir ${s.nama} tersimpan.`);
                            }}
                            className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                          >
                            Simpan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {nilaiTab === 'ekstra' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">Ekstrakurikuler</th>
                    <th className="py-2.5 px-3 font-semibold">Nilai</th>
                    <th className="py-2.5 px-3 font-semibold">Predikat</th>
                    <th className="py-2.5 px-3 font-semibold">Deskripsi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {kelasSiswaList.map((s) => {
                    const existing = db.rapor_nilai_ekstra.find(
                      (e) => e.id_siswa === s.id_siswa && e.id_ekstra === selectedEkstra && e.id_tp === activeTp && e.id_smt === activeSmt
                    );
                    const draft = ekstraEdits[s.id_siswa] ?? {
                      nilai: existing?.nilai ?? 85,
                      deskripsi: existing?.deskripsi ?? `Aktif mengikuti kegiatan ${ekstraObj?.nama_ekstra || 'ekstrakurikuler'}.`,
                    };
                    const pred = calcPredikat(draft.nilai, effectiveKkm);
                    return (
                      <tr key={s.id_siswa}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{s.nama}</td>
                        <td className="py-2.5 px-3 text-slate-600">{ekstraObj?.nama_ekstra}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.nilai}
                            onChange={(e) =>
                              setEkstraEdits((p) => ({
                                ...p,
                                [s.id_siswa]: { ...draft, nilai: Number(e.target.value) },
                              }))
                            }
                            className="w-20 px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-teal-700">{pred}</td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={draft.deskripsi}
                            onChange={(e) =>
                              setEkstraEdits((p) => ({
                                ...p,
                                [s.id_siswa]: { ...draft, deskripsi: e.target.value },
                              }))
                            }
                            className="w-full min-w-[200px] px-2.5 py-1 border border-slate-200 rounded text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/rapor/nilai', {
                                method: 'POST',
                                body: JSON.stringify({
                                  type: 'ekstra',
                                  item: {
                                    id_siswa: s.id_siswa,
                                    id_ekstra: selectedEkstra,
                                    id_kelas: selectedKelas,
                                    id_tp: activeTp,
                                    id_smt: activeSmt,
                                    nilai: draft.nilai,
                                    predikat: pred,
                                    deskripsi: draft.deskripsi,
                                  },
                                }),
                              });
                              await onRefresh();
                              notify(`Nilai ekstra ${s.nama} tersimpan.`);
                            }}
                            className="px-3 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                          >
                            Simpan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- 5. WALI KELAS: SIKAP SPIRITUAL & SOSIAL ---
  if (route === 'rapor/raporsikap') {
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Penilaian Sikap Spiritual & Sosial</h2>
              <p className="text-xs text-slate-500">Input predikat dan deskripsi sikap untuk rapor akhir semester.</p>
            </div>
            <div className="flex gap-2">
              <select
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(Number(e.target.value))}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {db.master_kelas.map((k) => (
                  <option key={k.id_kelas} value={k.id_kelas}>
                    Kelas {k.nama_kelas}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSikapJenis(1)}
                className={`px-3 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                  sikapJenis === 1 ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Sikap Spiritual
              </button>
              <button
                type="button"
                onClick={() => setSikapJenis(2)}
                className={`px-3 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                  sikapJenis === 2 ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Sikap Sosial
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Siswa</th>
                  <th className="py-2.5 px-3 font-semibold">Predikat</th>
                  <th className="py-2.5 px-3 font-semibold">Deskripsi Sikap</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kelasSiswaList.map((s) => {
                  const existing = db.rapor_nilai_sikap.find(
                    (sk) => sk.id_siswa === s.id_siswa && sk.jenis === sikapJenis && sk.id_tp === activeTp && sk.id_smt === activeSmt
                  );
                  const draft = sikapDrafts[s.id_siswa] ?? {
                    predikat: existing?.nilai?.predikat ?? 'Baik',
                    deskripsi:
                      existing?.deskripsi ??
                      (sikapJenis === 1
                        ? 'Menjalankan ibadah dengan tertib, berdoa sebelum belajar, dan bersyukur atas nikmat Tuhan.'
                        : 'Jujur, disiplin, bertanggung jawab, dan santun dalam berkomunikasi di kelas.'),
                  };
                  return (
                    <tr key={s.id_siswa}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        <div>{s.nama}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">{s.nis}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={draft.predikat}
                          onChange={(e) =>
                            setSikapDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, predikat: e.target.value } }))
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded text-xs bg-white"
                        >
                          <option value="Sangat Baik">Sangat Baik</option>
                          <option value="Baik">Baik</option>
                          <option value="Cukup">Cukup</option>
                          <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={draft.deskripsi}
                          onChange={(e) =>
                            setSikapDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, deskripsi: e.target.value } }))
                          }
                          className="w-full min-w-[280px] px-2.5 py-1.5 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch('/api/rapor/wali-input', {
                              method: 'POST',
                              body: JSON.stringify({
                                kind: 'sikap',
                                item: {
                                  id_siswa: s.id_siswa,
                                  id_kelas: selectedKelas,
                                  id_tp: activeTp,
                                  id_smt: activeSmt,
                                  jenis: sikapJenis,
                                  nilai: { predikat: draft.predikat, sl1: '', sl2: '', pb: '' },
                                  deskripsi: draft.deskripsi,
                                },
                              }),
                            });
                            await onRefresh();
                            notify(`Sikap ${s.nama} tersimpan.`);
                          }}
                          className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- 6. WALI KELAS: PRESTASI & FISIK ---
  if (route === 'rapor/raporprestasi') {
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Ranking, Prestasi & Kondisi Fisik Siswa</h2>
              <p className="text-xs text-slate-500">Data peringkat kelas, prestasi non-akademik, tinggi badan, berat badan, dan kesehatan.</p>
            </div>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(Number(e.target.value))}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {db.master_kelas.map((k) => (
                <option key={k.id_kelas} value={k.id_kelas}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Siswa</th>
                  <th className="py-2.5 px-2 font-semibold">Rank</th>
                  <th className="py-2.5 px-3 font-semibold">Prestasi</th>
                  <th className="py-2.5 px-2 font-semibold">Tinggi (cm)</th>
                  <th className="py-2.5 px-2 font-semibold">Berat (kg)</th>
                  <th className="py-2.5 px-3 font-semibold">Penglihatan / Gigi</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {kelasSiswaList.map((s, idx) => {
                  const pr = db.rapor_prestasi.find((p) => p.id_siswa === s.id_siswa && p.id_tp === activeTp && p.id_smt === activeSmt);
                  const fs = db.rapor_fisik.find((f) => f.id_siswa === s.id_siswa && f.id_tp === activeTp && f.id_smt === activeSmt);

                  const pDraft = prestasiDrafts[s.id_siswa] ?? {
                    ranking: pr?.ranking ?? idx + 1,
                    deskripsi: pr?.deskripsi ?? '',
                    p1: pr?.p1 ?? '',
                    p1_desk: pr?.p1_desk ?? '',
                  };
                  const fDraft = fisikDrafts[s.id_siswa] ?? {
                    tinggi: fs?.tinggi ?? 155,
                    berat: fs?.berat ?? 46,
                    penglihatan: fs?.kondisi?.penglihatan ?? 'Baik',
                    pendengaran: fs?.kondisi?.pendengaran ?? 'Baik',
                    gigi: fs?.kondisi?.gigi ?? 'Baik',
                  };

                  return (
                    <tr key={s.id_siswa}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{s.nama}</td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          value={pDraft.ranking}
                          onChange={(e) =>
                            setPrestasiDrafts((prev) => ({
                              ...prev,
                              [s.id_siswa]: { ...pDraft, ranking: Number(e.target.value) },
                            }))
                          }
                          className="w-14 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          placeholder="Prestasi / Lomba"
                          value={pDraft.p1}
                          onChange={(e) =>
                            setPrestasiDrafts((prev) => ({
                              ...prev,
                              [s.id_siswa]: { ...pDraft, p1: e.target.value },
                            }))
                          }
                          className="w-40 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          value={fDraft.tinggi}
                          onChange={(e) =>
                            setFisikDrafts((prev) => ({
                              ...prev,
                              [s.id_siswa]: { ...fDraft, tinggi: Number(e.target.value) },
                            }))
                          }
                          className="w-16 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          value={fDraft.berat}
                          onChange={(e) =>
                            setFisikDrafts((prev) => ({
                              ...prev,
                              [s.id_siswa]: { ...fDraft, berat: Number(e.target.value) },
                            }))
                          }
                          className="w-16 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={fDraft.penglihatan}
                            onChange={(e) =>
                              setFisikDrafts((prev) => ({
                                ...prev,
                                [s.id_siswa]: { ...fDraft, penglihatan: e.target.value },
                              }))
                            }
                            className="w-20 px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                          <input
                            type="text"
                            value={fDraft.gigi}
                            onChange={(e) =>
                              setFisikDrafts((prev) => ({
                                ...prev,
                                [s.id_siswa]: { ...fDraft, gigi: e.target.value },
                              }))
                            }
                            className="w-20 px-2 py-1 border border-slate-200 rounded text-xs"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch('/api/rapor/wali-input', {
                              method: 'POST',
                              body: JSON.stringify({
                                kind: 'prestasi',
                                item: {
                                  id_kelas: selectedKelas,
                                  id_siswa: s.id_siswa,
                                  id_tp: activeTp,
                                  id_smt: activeSmt,
                                  ranking: pDraft.ranking,
                                  deskripsi: pDraft.deskripsi,
                                  p1: pDraft.p1,
                                  p1_desk: pDraft.p1_desk,
                                  p2: '',
                                  p2_desk: '',
                                  p3: '',
                                  p3_desk: '',
                                },
                              }),
                            });
                            await apiFetch('/api/rapor/wali-input', {
                              method: 'POST',
                              body: JSON.stringify({
                                kind: 'fisik',
                                item: {
                                  id_kelas: selectedKelas,
                                  id_siswa: s.id_siswa,
                                  id_tp: activeTp,
                                  id_smt: activeSmt,
                                  kondisi: {
                                    penglihatan: fDraft.penglihatan,
                                    pendengaran: fDraft.pendengaran,
                                    gigi: fDraft.gigi,
                                    lain: 'Baik',
                                  },
                                  tinggi: fDraft.tinggi,
                                  berat: fDraft.berat,
                                },
                              }),
                            });
                            await onRefresh();
                            notify(`Prestasi & data fisik ${s.nama} tersimpan.`);
                          }}
                          className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- 7. WALI KELAS: KEHADIRAN, CATATAN & KENAIKAN ---
  if (route === 'rapor/raporcatatan') {
    return (
      <div className="space-y-6">
        {banner}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">Kehadiran, Catatan Wali & Kenaikan Kelas</h2>
              <p className="text-xs text-slate-500">Rekap ketidakhadiran (S/I/A), catatan pembinaan wali kelas, dan keputusan kenaikan kelas.</p>
            </div>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(Number(e.target.value))}
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {db.master_kelas.map((k) => (
                <option key={k.id_kelas} value={k.id_kelas}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Siswa</th>
                  <th className="py-2.5 px-2 font-semibold">Sakit</th>
                  <th className="py-2.5 px-2 font-semibold">Izin</th>
                  <th className="py-2.5 px-2 font-semibold">Alpa</th>
                  <th className="py-2.5 px-3 font-semibold">Catatan Wali Kelas</th>
                  <th className="py-2.5 px-3 font-semibold">Status Kenaikan</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {kelasSiswaList.map((s) => {
                  const cw = db.rapor_catatan_wali.find(
                    (c) => c.id_siswa === s.id_siswa && c.id_tp === activeTp && c.id_smt === activeSmt
                  );
                  const nk = db.rapor_naik.find((n) => n.id_siswa === s.id_siswa && n.id_tp === activeTp && n.id_smt === activeSmt);
                  const draft = catatanDrafts[s.id_siswa] ?? {
                    sakit: cw?.nilai?.sakit ?? 0,
                    izin: cw?.nilai?.izin ?? 0,
                    alpa: cw?.nilai?.alpa ?? 0,
                    deskripsi: cw?.deskripsi ?? 'Pertahankan prestasi belajar dan kedisiplinan di sekolah.',
                    naik: nk?.naik ?? 1,
                  };
                  return (
                    <tr key={s.id_siswa}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{s.nama}</td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={draft.sakit}
                          onChange={(e) =>
                            setCatatanDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, sakit: Number(e.target.value) } }))
                          }
                          className="w-14 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={draft.izin}
                          onChange={(e) =>
                            setCatatanDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, izin: Number(e.target.value) } }))
                          }
                          className="w-14 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={draft.alpa}
                          onChange={(e) =>
                            setCatatanDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, alpa: Number(e.target.value) } }))
                          }
                          className="w-14 px-2 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={draft.deskripsi}
                          onChange={(e) =>
                            setCatatanDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, deskripsi: e.target.value } }))
                          }
                          className="w-full min-w-[220px] px-2.5 py-1 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={draft.naik}
                          onChange={(e) =>
                            setCatatanDrafts((p) => ({ ...p, [s.id_siswa]: { ...draft, naik: Number(e.target.value) } }))
                          }
                          className="px-2.5 py-1 border border-slate-200 rounded text-xs bg-white"
                        >
                          <option value={1}>Naik Kelas / Lulus</option>
                          <option value={0}>Tinggal Kelas</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch('/api/rapor/wali-input', {
                              method: 'POST',
                              body: JSON.stringify({
                                kind: 'catatan',
                                item: {
                                  id_tp: activeTp,
                                  id_smt: activeSmt,
                                  id_kelas: selectedKelas,
                                  id_siswa: s.id_siswa,
                                  nilai: { sakit: draft.sakit, izin: draft.izin, alpa: draft.alpa },
                                  deskripsi: draft.deskripsi,
                                },
                              }),
                            });
                            await apiFetch('/api/rapor/wali-input', {
                              method: 'POST',
                              body: JSON.stringify({
                                kind: 'naik',
                                item: {
                                  id_tp: activeTp,
                                  id_smt: activeSmt,
                                  id_siswa: s.id_siswa,
                                  naik: draft.naik,
                                },
                              }),
                            });
                            await onRefresh();
                            notify(`Catatan wali & kenaikan ${s.nama} tersimpan.`);
                          }}
                          className="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-xs cursor-pointer"
                        >
                          Simpan
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- 8. CETAK RAPOR, LEDGER & DKN ---
  if (route === 'rapor/cetak') {
    const kelasObj = db.master_kelas.find((k) => k.id_kelas === selectedKelas);
    const waliGuru = db.master_guru.find((g) => g.id_guru === kelasObj?.guru_id);
    const targetSiswa = kelasSiswaList.find((s) => s.id_siswa === selectedSiswaPrint) || kelasSiswaList[0];

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'akhir', label: 'Rapor Akhir Semester' },
                { id: 'pts', label: 'Rapor PTS' },
                { id: 'ledger', label: 'Ledger Nilai Kelas' },
                { id: 'dkn', label: 'Daftar Kumpulan Nilai (DKN)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCetakTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                  cetakTab === t.id ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedKelas}
              onChange={(e) => {
                setSelectedKelas(Number(e.target.value));
                setSelectedSiswaPrint(0);
              }}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
            >
              {db.master_kelas.map((k) => (
                <option key={k.id_kelas} value={k.id_kelas}>
                  Kelas {k.nama_kelas}
                </option>
              ))}
            </select>
            {(cetakTab === 'akhir' || cetakTab === 'pts') && (
              <select
                value={targetSiswa?.id_siswa ?? 0}
                onChange={(e) => setSelectedSiswaPrint(Number(e.target.value))}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {kelasSiswaList.map((s) => (
                  <option key={s.id_siswa} value={s.id_siswa}>
                    {s.nama} ({s.nis})
                  </option>
                ))}
              </select>
            )}
            <label className="flex items-center gap-1.5 text-xs text-slate-600 px-2 cursor-pointer">
              <input type="checkbox" checked={showBgRapor} onChange={(e) => setShowBgRapor(e.target.checked)} />
              <span>Bingkai Rapor</span>
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Dokumen</span>
            </button>
          </div>
        </div>

        {(cetakTab === 'akhir' || cetakTab === 'pts') && targetSiswa && (
          <div
            className="bg-white border border-slate-300 rounded-xl p-8 max-w-4xl mx-auto relative overflow-hidden print:border-0 print:rounded-none"
            style={
              showBgRapor
                ? {
                    backgroundImage: 'url(/garuda/img/bg_rapor.png)',
                    backgroundSize: '100% 100%',
                    backgroundRepeat: 'no-repeat',
                  }
                : undefined
            }
          >
            <div className="text-center border-b-2 border-slate-800 pb-4 mb-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {cetakTab === 'pts' ? 'LAPORAN PENILAIAN TENGAH SEMESTER' : 'LAPORAN HASIL BELAJAR PESERTA DIDIK (RAPOR)'}
              </div>
              <div className="font-display text-xl font-bold text-slate-900 mt-1">{db.setting.sekolah}</div>
              <div className="text-xs text-slate-600 mt-0.5">
                {db.setting.alamat}, {db.setting.kota} · NPSN {db.setting.npsn}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs mb-6">
              <div className="space-y-1">
                <div><span className="text-slate-500 inline-block w-28">Nama Siswa</span>: <strong>{targetSiswa.nama}</strong></div>
                <div><span className="text-slate-500 inline-block w-28">NIS / NISN</span>: <span className="tabular-nums">{targetSiswa.nis} / {targetSiswa.nisn}</span></div>
              </div>
              <div className="space-y-1">
                <div><span className="text-slate-500 inline-block w-28">Kelas</span>: <strong>{kelasObj?.nama_kelas || '-'}</strong></div>
                <div><span className="text-slate-500 inline-block w-28">Tahun / Semester</span>: <span className="tabular-nums">{tpLabel} · {smtLabel}</span></div>
              </div>
            </div>

            {cetakTab === 'akhir' && (
              <div className="mb-5 space-y-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase">A. Sikap Spiritual dan Sosial</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {[1, 2].map((j) => {
                    const sk = db.rapor_nilai_sikap.find(
                      (x) => x.id_siswa === targetSiswa.id_siswa && x.jenis === j && x.id_tp === activeTp && x.id_smt === activeSmt
                    );
                    return (
                      <div key={j} className="border border-slate-300 p-3 rounded bg-white/90">
                        <div className="font-semibold text-slate-800">
                          {j === 1 ? '1. Sikap Spiritual' : '2. Sikap Sosial'} — {sk?.nilai?.predikat || 'Baik'}
                        </div>
                        <p className="text-slate-600 mt-1">
                          {sk?.deskripsi || 'Menunjukkan sikap terpuji selama kegiatan belajar.'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mb-5">
              <h3 className="text-xs font-bold text-slate-900 uppercase mb-2">
                {cetakTab === 'pts' ? 'Capaian Kompetensi Tengah Semester' : 'B. Pengetahuan dan Keterampilan'}
              </h3>
              <table className="w-full text-xs border-collapse border border-slate-300 bg-white/95 tabular-nums">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 py-2 px-2.5 text-center w-10">No</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-left">Mata Pelajaran</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-center w-16">KKM</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-center w-20">Nilai</th>
                    <th className="border border-slate-300 py-2 px-2.5 text-center w-20">Predikat</th>
                    {cetakTab === 'akhir' && (
                      <th className="border border-slate-300 py-2 px-2.5 text-left">Deskripsi Capaian</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {activeMapels.slice(0, 12).map((m, idx) => {
                    const nh = db.rapor_nilai_harian.find(
                      (n) => n.id_siswa === targetSiswa.id_siswa && n.id_mapel === m.id_mapel
                    );
                    const npts = db.rapor_nilai_pts.find(
                      (n) => n.id_siswa === targetSiswa.id_siswa && n.id_mapel === m.id_mapel
                    );
                    const nakhir = db.rapor_nilai_akhir.find(
                      (n) => n.id_siswa === targetSiswa.id_siswa && n.id_mapel === m.id_mapel
                    );
                    const nilaiAngka =
                      cetakTab === 'pts'
                        ? npts?.nilai ?? (Number(nh?.p_rata_rata) || 82)
                        : nakhir?.akhir ?? (Number(nh?.p_rata_rata) || 84);
                    const pred = calcPredikat(nilaiAngka, effectiveKkm);
                    return (
                      <tr key={m.id_mapel}>
                        <td className="border border-slate-300 py-1.5 px-2.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-300 py-1.5 px-2.5 font-medium">{m.nama_mapel}</td>
                        <td className="border border-slate-300 py-1.5 px-2.5 text-center">{effectiveKkm}</td>
                        <td className="border border-slate-300 py-1.5 px-2.5 text-center font-semibold">{nilaiAngka}</td>
                        <td className="border border-slate-300 py-1.5 px-2.5 text-center font-semibold">{pred}</td>
                        {cetakTab === 'akhir' && (
                          <td className="border border-slate-300 py-1.5 px-2.5 text-slate-600">
                            {nh?.p_deskripsi || `Menguasai kompetensi dasar ${m.nama_mapel} dengan predikat ${pred}.`}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {cetakTab === 'akhir' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-xs">
                <div className="border border-slate-300 p-3 rounded bg-white/95">
                  <div className="font-bold text-slate-800 mb-1.5">C. Ketidakhadiran</div>
                  {(() => {
                    const cw = db.rapor_catatan_wali.find((c) => c.id_siswa === targetSiswa.id_siswa);
                    return (
                      <div className="space-y-0.5 tabular-nums">
                        <div>Sakit: {cw?.nilai?.sakit ?? 0} hari</div>
                        <div>Izin: {cw?.nilai?.izin ?? 0} hari</div>
                        <div>Tanpa Keterangan: {cw?.nilai?.alpa ?? 0} hari</div>
                      </div>
                    );
                  })()}
                </div>
                <div className="border border-slate-300 p-3 rounded bg-white/95">
                  <div className="font-bold text-slate-800 mb-1.5">D. Catatan Wali Kelas & Keputusan</div>
                  <p className="text-slate-600">
                    {db.rapor_catatan_wali.find((c) => c.id_siswa === targetSiswa.id_siswa)?.deskripsi ||
                      'Pertahankan semangat belajar dan akhlak mulia.'}
                  </p>
                  <div className="font-semibold text-slate-900 mt-1.5">
                    Keputusan:{' '}
                    {(db.rapor_naik.find((n) => n.id_siswa === targetSiswa.id_siswa)?.naik ?? 1) === 1
                      ? 'Naik Kelas / Lulus'
                      : 'Tinggal Kelas'}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 text-xs text-center pt-6">
              <div>
                <div>Mengetahui,</div>
                <div>Orang Tua / Wali</div>
                <div className="h-16" />
                <div className="font-semibold underline">____________________</div>
              </div>
              <div>
                <div>Mengetahui,</div>
                <div>Kepala Sekolah</div>
                <div className="h-16" />
                <div className="font-semibold underline">{db.setting.kepsek}</div>
                {currentSetting.nip_kepsek === 1 && <div className="text-[11px] text-slate-500">NIP. {db.setting.nip}</div>}
              </div>
              <div>
                <div>
                  {db.setting.kota},{' '}
                  {cetakTab === 'pts' ? currentSetting.tgl_rapor_pts : currentSetting.tgl_rapor_akhir}
                </div>
                <div>Wali Kelas {kelasObj?.nama_kelas}</div>
                <div className="h-16" />
                <div className="font-semibold underline">{waliGuru?.nama_guru || 'Wali Kelas'}</div>
                {currentSetting.nip_walikelas === 1 && waliGuru?.nip && (
                  <div className="text-[11px] text-slate-500">NIP. {waliGuru.nip}</div>
                )}
              </div>
            </div>
          </div>
        )}

        {(cetakTab === 'ledger' || cetakTab === 'dkn') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {cetakTab === 'ledger' ? `Ledger Nilai Kelas ${kelasObj?.nama_kelas}` : `Daftar Kumpulan Nilai (DKN) — Kelas ${kelasObj?.nama_kelas}`}
                </h3>
                <p className="text-xs text-slate-500">
                  TP {tpLabel} · Semester {smtLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const rows = kelasSiswaList.map((s) => {
                    const row: Record<string, unknown> = { NIS: s.nis, Nama: s.nama };
                    let sum = 0;
                    activeMapels.slice(0, 10).forEach((m) => {
                      const val =
                        db.rapor_nilai_akhir.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === m.id_mapel)?.akhir ??
                        (Number(db.rapor_nilai_harian.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === m.id_mapel)?.p_rata_rata) || 82);
                      row[m.kode] = val;
                      sum += val;
                    });
                    row.Total = sum;
                    row.Rata_Rata = (sum / 10).toFixed(2);
                    return row;
                  });
                  exportRowsToExcel(`${cetakTab}_${kelasObj?.nama_kelas || 'kelas'}.xlsx`, cetakTab.toUpperCase(), rows);
                }}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 no-print cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>
            </div>

            <table className="w-full text-xs text-left border-collapse border border-slate-200 tabular-nums">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="border border-slate-200 py-2 px-2.5">No</th>
                  <th className="border border-slate-200 py-2 px-2.5">NIS</th>
                  <th className="border border-slate-200 py-2 px-2.5">Nama Siswa</th>
                  {activeMapels.slice(0, 10).map((m) => (
                    <th key={m.id_mapel} className="border border-slate-200 py-2 px-2 text-center">
                      {m.kode}
                    </th>
                  ))}
                  <th className="border border-slate-200 py-2 px-2.5 text-center">Jumlah</th>
                  <th className="border border-slate-200 py-2 px-2.5 text-center">Rata-rata</th>
                </tr>
              </thead>
              <tbody>
                {kelasSiswaList.map((s, idx) => {
                  const scores = activeMapels.slice(0, 10).map((m) => {
                    const na = db.rapor_nilai_akhir.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === m.id_mapel);
                    const nh = db.rapor_nilai_harian.find((n) => n.id_siswa === s.id_siswa && n.id_mapel === m.id_mapel);
                    return na?.akhir ?? (Number(nh?.p_rata_rata) || 82);
                  });
                  const total = scores.reduce((a, b) => a + b, 0);
                  const avg = (total / scores.length).toFixed(1);
                  return (
                    <tr key={s.id_siswa}>
                      <td className="border border-slate-200 py-2 px-2.5 text-center">{idx + 1}</td>
                      <td className="border border-slate-200 py-2 px-2.5 text-slate-500">{s.nis}</td>
                      <td className="border border-slate-200 py-2 px-2.5 font-medium text-slate-900">{s.nama}</td>
                      {scores.map((sc, i) => (
                        <td key={i} className="border border-slate-200 py-2 px-2 text-center">
                          {sc}
                        </td>
                      ))}
                      <td className="border border-slate-200 py-2 px-2.5 text-center font-semibold">{total}</td>
                      <td className="border border-slate-200 py-2 px-2.5 text-center font-bold text-teal-700">{avg}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // --- 9. BUKU INDUK & ARSIP RAPOR (bukurapor & dataalumni) ---
  const isAlumniView = route === 'dataalumni';
  const records = isAlumniView
    ? db.buku_induk.filter((b) => b.status === 2)
    : db.buku_induk;

  return (
    <div className="space-y-6">
      {banner}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {isAlumniView ? 'Data Alumni & Lulusan' : 'Buku Induk & Kumpulan Nilai Rapor'}
            </h2>
            <p className="text-xs text-slate-500">
              {isAlumniView
                ? 'Arsip siswa lulusan beserta nomor ijazah dan tahun kelulusan.'
                : 'Registrasi induk siswa aktif, pindahan, maupun lulusan lintas tahun pelajaran.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAlumniView && (
              <a
                href="/garuda/format/format_alumni.xlsx"
                download
                className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Format Alumni</span>
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                exportRowsToExcel(
                  isAlumniView ? 'data_alumni.xlsx' : 'buku_induk.xlsx',
                  isAlumniView ? 'Alumni' : 'Buku Induk',
                  records.map((r) => ({
                    NIS: r.nis,
                    NISN: r.nisn,
                    Nama: r.nama,
                    JK: r.jenis_kelamin,
                    Tahun_Masuk: r.tahun_masuk,
                    Tahun_Lulus: r.tahun_lulus,
                    No_Ijazah: r.no_ijazah,
                    Status: r.status === 2 ? 'Lulus' : r.status === 1 ? 'Aktif' : 'Lainnya',
                  }))
                )
              }
              className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
            {session.role === 'admin' && (
              <button
                type="button"
                onClick={() =>
                  setBukuModal({
                    nama: '',
                    nis: '',
                    nisn: '',
                    jenis_kelamin: 'L',
                    tempat_lahir: '',
                    tanggal_lahir: '',
                    agama: 'Islam',
                    tahun_masuk: '2020',
                    tahun_lulus: isAlumniView ? '2023' : '',
                    no_ijazah: '',
                    status: isAlumniView ? 2 : 1,
                    kelas_awal: 7,
                    sekolah_asal: '',
                    nama_ayah: '',
                    nama_ibu: '',
                    alamat: '',
                    hp: '',
                    status_keluarga: 'Anak Kandung',
                    anak_ke: 1,
                    uid: `induk-${Date.now()}`,
                  })
                }
                className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAlumniView ? 'Tambah Alumni' : 'Tambah Data Induk'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">NIS / NISN</th>
                <th className="py-2.5 px-3 font-semibold">Nama Lengkap</th>
                <th className="py-2.5 px-3 font-semibold">JK</th>
                <th className="py-2.5 px-3 font-semibold">Th. Masuk / Lulus</th>
                <th className="py-2.5 px-3 font-semibold">No. Ijazah</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                {session.role === 'admin' && <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {records.map((r) => (
                <tr key={r.id_siswa}>
                  <td className="py-2.5 px-3 text-slate-500">
                    {r.nis} / {r.nisn}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900">{r.nama}</td>
                  <td className="py-2.5 px-3">{r.jenis_kelamin}</td>
                  <td className="py-2.5 px-3">
                    {r.tahun_masuk || '-'} / {r.tahun_lulus || '-'}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{r.no_ijazah || '-'}</td>
                  <td className="py-2.5 px-3 font-medium text-slate-800">
                    {r.status === 2 ? 'Lulus (Alumni)' : r.status === 1 ? 'Aktif' : r.status === 3 ? 'Pindah' : 'Keluar'}
                  </td>
                  {session.role === 'admin' && (
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setBukuModal(r)}
                        className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Belum ada data pada daftar ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {bukuModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-lg w-full">
            <h3 className="font-display text-base font-semibold text-slate-900 mb-4">
              {bukuModal.id_siswa ? 'Perbarui Buku Induk' : 'Tambah Data Buku Induk / Alumni'}
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/buku-induk', { method: 'POST', body: JSON.stringify(bukuModal) });
                setBukuModal(null);
                await onRefresh();
                notify('Data buku induk berhasil disimpan.');
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    required
                    type="text"
                    value={bukuModal.nama || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, nama: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
                  <input
                    required
                    type="text"
                    value={bukuModal.nis || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, nis: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    value={bukuModal.nisn || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, nisn: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Masuk</label>
                  <input
                    type="text"
                    value={bukuModal.tahun_masuk || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, tahun_masuk: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Lulus</label>
                  <input
                    type="text"
                    value={bukuModal.tahun_lulus || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, tahun_lulus: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Ijazah</label>
                  <input
                    type="text"
                    value={bukuModal.no_ijazah || ''}
                    onChange={(e) => setBukuModal({ ...bukuModal, no_ijazah: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={bukuModal.status ?? 1}
                    onChange={(e) => setBukuModal({ ...bukuModal, status: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    <option value={1}>Aktif</option>
                    <option value={2}>Lulus / Alumni</option>
                    <option value={3}>Pindah</option>
                    <option value={4}>Keluar</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setBukuModal(null)}
                  className="px-4 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white rounded-lg cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
