import React, { useState } from 'react';
import {
  Plus, Trash2, Edit2, KeyRound, RefreshCw, Printer, Download, CheckCircle, RotateCcw, FileText, ArrowLeft,
} from 'lucide-react';
import type {
  AuthSession,
  CbtBankSoal,
  CbtJadwal,
  CbtSoal,
  GarudaDatabase,
  JodohkanData,
} from '../../types/garuda';
import { apiFetch, exportRowsToExcel } from '../../lib/api';

interface CbtAdminViewProps {
  route: string;
  session: AuthSession;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

const JENIS_SOAL_LABEL: Record<number, string> = {
  1: 'Pilihan Ganda',
  2: 'PG Kompleks',
  3: 'Menjodohkan',
  4: 'Isian Singkat',
  5: 'Uraian / Esai',
};

export const CbtAdminView: React.FC<CbtAdminViewProps> = ({ route, db, onRefresh }) => {
  const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
  const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;

  const [msg, setMsg] = useState('');
  const [selectedBankId, setSelectedBankId] = useState<number | null>(null);
  const [selectedJadwalId, setSelectedJadwalId] = useState<number>(db.cbt_jadwal[0]?.id_jadwal || 1);
  const [cetakTab, setCetakTab] = useState<'kartu' | 'absen' | 'berita' | 'kop'>('kartu');
  const [koreksiSiswaId, setKoreksiSiswaId] = useState<number | null>(null);
  const [koreksiScores, setKoreksiScores] = useState<Record<string, string>>({});

  // Forms
  const [jenisForm, setJenisForm] = useState<{ id_jenis?: number; nama_jenis: string; kode_jenis: string }>({ nama_jenis: '', kode_jenis: '' });
  const [sesiForm, setSesiForm] = useState<{ id_sesi?: number; nama_sesi: string; kode_sesi: string; waktu_mulai: string; waktu_akhir: string }>({
    nama_sesi: '', kode_sesi: '', waktu_mulai: '07:30:00', waktu_akhir: '09:30:00',
  });
  const [ruangForm, setRuangForm] = useState<{ id_ruang?: number; nama_ruang: string; kode_ruang: string }>({ nama_ruang: '', kode_ruang: '' });
  const [bankModal, setBankModal] = useState<Partial<CbtBankSoal> | null>(null);
  const [soalModal, setSoalModal] = useState<Partial<CbtSoal> | null>(null);
  const [jadwalModal, setJadwalModal] = useState<Partial<CbtJadwal> | null>(null);
  const [customToken, setCustomToken] = useState(db.cbt_token.token);

  // Jodohkan editor state inside soalModal
  const [jodohKiri, setJodohKiri] = useState<string[]>(['Pernyataan 1', 'Pernyataan 2']);
  const [jodohKanan, setJodohKanan] = useState<string[]>(['Pasangan A', 'Pasangan B']);
  const [jodohMap, setJodohMap] = useState<Record<string, string[]>>({ '0': ['0'], '1': ['1'] });
  const [kompleksAns, setKompleksAns] = useState<string[]>(['A']);

  const notify = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3500);
  };

  // --- JENIS UJIAN ---
  if (route === 'cbtjenis') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">Jenis Ujian CBT</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/cbt/jenis', { method: 'POST', body: JSON.stringify(jenisForm) });
            setJenisForm({ nama_jenis: '', kode_jenis: '' });
            await onRefresh();
          }}
          className="flex flex-wrap gap-2"
        >
          <input type="text" required placeholder="Nama Jenis (mis. Penilaian Tengah Semester)" value={jenisForm.nama_jenis} onChange={(e) => setJenisForm({ ...jenisForm, nama_jenis: e.target.value })} className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Kode (PTS)" value={jenisForm.kode_jenis} onChange={(e) => setJenisForm({ ...jenisForm, kode_jenis: e.target.value.toUpperCase() })} className="w-36 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Simpan</button>
        </form>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Nama Jenis Ujian</th>
              <th className="py-2 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.cbt_jenis.map((j) => (
              <tr key={j.id_jenis}>
                <td className="py-2.5 font-mono text-xs font-semibold">{j.kode_jenis}</td>
                <td className="py-2.5 text-xs">{j.nama_jenis}</td>
                <td className="py-2.5 text-right space-x-1">
                  <button type="button" onClick={() => setJenisForm(j)} className="p-1 text-slate-600 hover:text-teal-700 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={async () => { await apiFetch(`/api/cbt/jenis/${j.id_jenis}`, { method: 'DELETE' }); await onRefresh(); }} className="p-1 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // --- SESI UJIAN ---
  if (route === 'cbtsesi') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">Sesi Pelaksanaan Ujian</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/cbt/sesi', { method: 'POST', body: JSON.stringify(sesiForm) });
            setSesiForm({ nama_sesi: '', kode_sesi: '', waktu_mulai: '07:30:00', waktu_akhir: '09:30:00' });
            await onRefresh();
          }}
          className="grid grid-cols-1 sm:grid-cols-5 gap-2"
        >
          <input type="text" required placeholder="Nama Sesi" value={sesiForm.nama_sesi} onChange={(e) => setSesiForm({ ...sesiForm, nama_sesi: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Kode (S1)" value={sesiForm.kode_sesi} onChange={(e) => setSesiForm({ ...sesiForm, kode_sesi: e.target.value.toUpperCase() })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required value={sesiForm.waktu_mulai} onChange={(e) => setSesiForm({ ...sesiForm, waktu_mulai: e.target.value })} className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
          <input type="text" required value={sesiForm.waktu_akhir} onChange={(e) => setSesiForm({ ...sesiForm, waktu_akhir: e.target.value })} className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Simpan Sesi</button>
        </form>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Nama Sesi</th>
              <th className="py-2 font-medium">Waktu</th>
              <th className="py-2 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.cbt_sesi.map((s) => (
              <tr key={s.id_sesi}>
                <td className="py-2.5 font-mono text-xs font-semibold">{s.kode_sesi}</td>
                <td className="py-2.5 text-xs">{s.nama_sesi}</td>
                <td className="py-2.5 font-mono text-xs tabular-nums">{s.waktu_mulai} - {s.waktu_akhir}</td>
                <td className="py-2.5 text-right space-x-1">
                  <button type="button" onClick={() => setSesiForm(s)} className="p-1 text-slate-600 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={async () => { await apiFetch(`/api/cbt/sesi/${s.id_sesi}`, { method: 'DELETE' }); await onRefresh(); }} className="p-1 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // --- RUANG UJIAN ---
  if (route === 'cbtruang') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">Ruang Ujian CBT</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/cbt/ruang', { method: 'POST', body: JSON.stringify(ruangForm) });
            setRuangForm({ nama_ruang: '', kode_ruang: '' });
            await onRefresh();
          }}
          className="flex flex-wrap gap-2"
        >
          <input type="text" required placeholder="Nama Ruang" value={ruangForm.nama_ruang} onChange={(e) => setRuangForm({ ...ruangForm, nama_ruang: e.target.value })} className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Kode Ruang (LAB-1)" value={ruangForm.kode_ruang} onChange={(e) => setRuangForm({ ...ruangForm, kode_ruang: e.target.value.toUpperCase() })} className="w-40 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Simpan</button>
        </form>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Nama Ruang</th>
              <th className="py-2 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.cbt_ruang.map((r) => (
              <tr key={r.id_ruang}>
                <td className="py-2.5 font-mono text-xs font-semibold">{r.kode_ruang}</td>
                <td className="py-2.5 text-xs">{r.nama_ruang}</td>
                <td className="py-2.5 text-right space-x-1">
                  <button type="button" onClick={() => setRuangForm(r)} className="p-1 text-slate-600 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={async () => { await apiFetch(`/api/cbt/ruang/${r.id_ruang}`, { method: 'DELETE' }); await onRefresh(); }} className="p-1 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // --- ATUR RUANG & SESI SISWA ---
  if (route === 'cbtsesisiswa') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <h2 className="font-display text-base font-semibold text-slate-900">Atur Ruang &amp; Sesi Peserta</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2 font-medium">NIS</th>
                <th className="py-2 font-medium">Nama Siswa</th>
                <th className="py-2 font-medium">Kelas</th>
                <th className="py-2 font-medium">Ruang Ujian</th>
                <th className="py-2 font-medium">Sesi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.master_siswa.map((s) => {
                const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
                const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
                const ss = db.cbt_sesi_siswa.find((x) => x.siswa_id === s.id_siswa && x.tp_id === activeTp);
                return (
                  <tr key={s.id_siswa}>
                    <td className="py-2.5 font-mono text-xs tabular-nums">{s.nis}</td>
                    <td className="py-2.5 text-xs font-medium text-slate-900">{s.nama}</td>
                    <td className="py-2.5 text-xs text-slate-600">{kls?.nama_kelas || '-'}</td>
                    <td className="py-2">
                      <select
                        value={ss?.ruang_id || 1}
                        onChange={async (e) => {
                          await apiFetch('/api/cbt/sesi-siswa', {
                            method: 'POST',
                            body: JSON.stringify({
                              items: [{ siswa_id: s.id_siswa, kelas_id: kls?.id_kelas || 1, ruang_id: Number(e.target.value), sesi_id: ss?.sesi_id || 1 }],
                            }),
                          });
                          await onRefresh();
                          notify(`Ruang ${s.nama} diperbarui.`);
                        }}
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded"
                      >
                        {db.cbt_ruang.map((r) => <option key={r.id_ruang} value={r.id_ruang}>{r.nama_ruang}</option>)}
                      </select>
                    </td>
                    <td className="py-2">
                      <select
                        value={ss?.sesi_id || 1}
                        onChange={async (e) => {
                          await apiFetch('/api/cbt/sesi-siswa', {
                            method: 'POST',
                            body: JSON.stringify({
                              items: [{ siswa_id: s.id_siswa, kelas_id: kls?.id_kelas || 1, ruang_id: ss?.ruang_id || 1, sesi_id: Number(e.target.value) }],
                            }),
                          });
                          await onRefresh();
                          notify(`Sesi ${s.nama} diperbarui.`);
                        }}
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded"
                      >
                        {db.cbt_sesi.map((se) => <option key={se.id_sesi} value={se.id_sesi}>{se.nama_sesi}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- NOMOR PESERTA ---
  if (route === 'cbtnomorpeserta') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">Nomor Peserta Ujian</h2>
          <button
            type="button"
            onClick={async () => {
              const items = db.master_siswa.map((s, idx) => {
                const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
                const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
                const ss = db.cbt_sesi_siswa.find((x) => x.siswa_id === s.id_siswa && x.tp_id === activeTp);
                return {
                  id_siswa: s.id_siswa,
                  nomor_peserta: `${String(ss?.ruang_id || 1).padStart(2, '0')}-${kls?.kode_kelas || '00'}-${String(idx + 1).padStart(3, '0')}`,
                };
              });
              await apiFetch('/api/cbt/nomor-peserta', { method: 'POST', body: JSON.stringify({ items }) });
              await onRefresh();
              notify('Nomor peserta otomatis berhasil digenerate.');
            }}
            className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            Generate Nomor Otomatis
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">NIS</th>
              <th className="py-2 font-medium">Nama Siswa</th>
              <th className="py-2 font-medium">Kelas</th>
              <th className="py-2 font-medium">Nomor Peserta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.master_siswa.map((s) => {
              const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
              const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
              const np = db.cbt_nomor_peserta.find((n) => n.id_siswa === s.id_siswa && n.id_tp === activeTp);
              return (
                <tr key={s.id_siswa}>
                  <td className="py-2.5 font-mono text-xs tabular-nums">{s.nis}</td>
                  <td className="py-2.5 text-xs font-medium">{s.nama}</td>
                  <td className="py-2.5 text-xs">{kls?.nama_kelas || '-'}</td>
                  <td className="py-2">
                    <input
                      type="text"
                      defaultValue={np?.nomor_peserta || ''}
                      onBlur={async (e) => {
                        await apiFetch('/api/cbt/nomor-peserta', {
                          method: 'POST',
                          body: JSON.stringify({ items: [{ id_siswa: s.id_siswa, nomor_peserta: e.target.value }] }),
                        });
                        await onRefresh();
                      }}
                      className="px-2.5 py-1 text-xs font-mono border border-slate-300 rounded w-40"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // --- BANK SOAL & EDITOR 5 TIPE SOAL ---
  if (route === 'cbtbanksoal') {
    const selectedBank = db.cbt_bank_soal.find((b) => b.id_bank === selectedBankId);
    if (selectedBank) {
      const bankSoals = db.cbt_soal.filter((s) => s.bank_id === selectedBank.id_bank);
      return (
        <div className="space-y-4">
          {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedBankId(null)}
                  className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">{selectedBank.bank_nama}</h2>
                  <p className="text-xs text-slate-500 font-mono">
                    {selectedBank.bank_kode} · {bankSoals.length} Butir Soal
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href="/garuda/format/format_soal_akm.docx" download className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5" /> Format AKM (.docx)
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setKompleksAns(['A']);
                    setJodohKiri(['Pernyataan 1', 'Pernyataan 2']);
                    setJodohKanan(['Pasangan A', 'Pasangan B']);
                    setJodohMap({ '0': ['0'], '1': ['1'] });
                    setSoalModal({
                      bank_id: selectedBank.id_bank,
                      jenis: 1,
                      soal: '',
                      opsi_a: '', opsi_b: '', opsi_c: '', opsi_d: '', opsi_e: '',
                      jawaban: 'A',
                      tampilkan: 1,
                    });
                  }}
                  className="px-3.5 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Buat Soal Baru
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {bankSoals.map((s, idx) => (
                <div key={s.id_soal} className="border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-medium text-slate-700">
                      <span className="font-mono font-bold text-slate-900">#{idx + 1}</span>
                      <span>·</span>
                      <span className="text-teal-700 font-semibold">{JENIS_SOAL_LABEL[s.jenis]}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (s.jenis === 2) {
                            try { setKompleksAns(JSON.parse(s.jawaban || '[]')); } catch { setKompleksAns(['A']); }
                          } else if (s.jenis === 3) {
                            try {
                              const jd = JSON.parse(s.jawaban || '{}') as JodohkanData;
                              setJodohKiri(jd.kiri || []);
                              setJodohKanan(jd.kanan || []);
                              setJodohMap(jd.jawaban || {});
                            } catch { /* ignore */ }
                          }
                          setSoalModal(s);
                        }}
                        className="p-1 text-slate-600 hover:text-teal-700 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/cbt/soal/${s.id_soal}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="p-1 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm text-slate-900" dangerouslySetInnerHTML={{ __html: s.soal }} />
                  {s.jenis === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700 pt-1">
                      {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => {
                        const val = s[`opsi_${opt.toLowerCase()}` as keyof CbtSoal] as string;
                        if (!val) return null;
                        const isAns = s.jawaban.toUpperCase() === opt;
                        return (
                          <div key={opt} className={`px-2.5 py-1.5 rounded border ${isAns ? 'border-teal-500 bg-teal-50 font-semibold text-teal-900' : 'border-slate-200'}`}>
                            {opt}. {val}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {s.jenis !== 1 && (
                    <div className="text-xs text-slate-600 font-mono bg-slate-50 px-3 py-1.5 rounded">
                      Kunci: {s.jawaban}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {soalModal && (
            <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 my-8">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {soalModal.id_soal ? 'Edit Butir Soal' : 'Tambah Butir Soal (5 Tipe AKM)'}
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = { ...soalModal };
                    if (payload.jenis === 2) payload.jawaban = JSON.stringify(kompleksAns);
                    if (payload.jenis === 3) {
                      payload.jawaban = JSON.stringify({ model: '1', type: '1', kiri: jodohKiri, kanan: jodohKanan, jawaban: jodohMap });
                    }
                    await apiFetch('/api/cbt/soal', { method: 'POST', body: JSON.stringify(payload) });
                    setSoalModal(null);
                    await onRefresh();
                    notify('Soal berhasil disimpan.');
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tipe Soal</label>
                    <select
                      value={soalModal.jenis || 1}
                      onChange={(e) => setSoalModal({ ...soalModal, jenis: Number(e.target.value) as 1 | 2 | 3 | 4 | 5 })}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    >
                      <option value={1}>1. Pilihan Ganda</option>
                      <option value={2}>2. Pilihan Ganda Kompleks (Multi Jawaban)</option>
                      <option value={3}>3. Menjodohkan</option>
                      <option value={4}>4. Isian Singkat</option>
                      <option value={5}>5. Uraian / Esai</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Pertanyaan / Stimulus Soal</label>
                    <textarea rows={3} required value={soalModal.soal || ''} onChange={(e) => setSoalModal({ ...soalModal, soal: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                  </div>

                  {(soalModal.jenis === 1 || soalModal.jenis === 2) && (
                    <div className="space-y-2">
                      {(['a', 'b', 'c', 'd', 'e'] as const).map((k) => {
                        const letter = k.toUpperCase();
                        return (
                          <div key={k} className="flex items-center gap-2">
                            {soalModal.jenis === 1 ? (
                              <input
                                type="radio"
                                name="kunci_pg"
                                checked={(soalModal.jawaban || 'A').toUpperCase() === letter}
                                onChange={() => setSoalModal({ ...soalModal, jawaban: letter })}
                              />
                            ) : (
                              <input
                                type="checkbox"
                                checked={kompleksAns.includes(letter)}
                                onChange={(e) => {
                                  const next = e.target.checked ? [...kompleksAns, letter] : kompleksAns.filter((x) => x !== letter);
                                  setKompleksAns(next);
                                }}
                              />
                            )}
                            <span className="w-6 text-xs font-mono font-bold">{letter}.</span>
                            <input
                              type="text"
                              value={(soalModal[`opsi_${k}` as keyof CbtSoal] as string) || ''}
                              onChange={(e) => setSoalModal({ ...soalModal, [`opsi_${k}`]: e.target.value })}
                              placeholder={`Pilihan ${letter}${k === 'e' ? ' (opsional)' : ''}`}
                              className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {soalModal.jenis === 3 && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                      <div className="text-xs font-semibold text-slate-800">Pasangan Pernyataan (Kiri ↔ Kanan)</div>
                      {jodohKiri.map((kiriVal, idx) => (
                        <div key={idx} className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={kiriVal}
                            onChange={(e) => {
                              const next = [...jodohKiri];
                              next[idx] = e.target.value;
                              setJodohKiri(next);
                            }}
                            className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
                          />
                          <input
                            type="text"
                            value={jodohKanan[idx] || ''}
                            onChange={(e) => {
                              const next = [...jodohKanan];
                              next[idx] = e.target.value;
                              setJodohKanan(next);
                              setJodohMap({ ...jodohMap, [String(idx)]: [String(idx)] });
                            }}
                            className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const idx = jodohKiri.length;
                          setJodohKiri([...jodohKiri, `Pernyataan ${idx + 1}`]);
                          setJodohKanan([...jodohKanan, `Pasangan ${idx + 1}`]);
                          setJodohMap({ ...jodohMap, [String(idx)]: [String(idx)] });
                        }}
                        className="text-xs text-teal-700 font-medium cursor-pointer"
                      >
                        + Tambah Baris Pasangan
                      </button>
                    </div>
                  )}

                  {(soalModal.jenis === 4 || soalModal.jenis === 5) && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {soalModal.jenis === 4 ? 'Kunci Jawaban Singkat (Auto-grade)' : 'Pedoman Jawaban Esai'}
                      </label>
                      <input type="text" value={soalModal.jawaban || ''} onChange={(e) => setSoalModal({ ...soalModal, jawaban: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                    <button type="button" onClick={() => setSoalModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                    <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan Soal</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Bank Soal CBT ({db.cbt_bank_soal.length})</h2>
              <p className="text-xs text-slate-500">Klik Kelola Soal pada bank soal untuk menambah atau mengedit 5 tipe soal AKM</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setBankModal({
                  bank_kode: '', bank_nama: '', bank_mapel_id: 8, bank_guru_id: 1, bank_level: '7',
                  bank_kelas: [1], kkm: 75, bobot_pg: 50, bobot_kompleks: 15, bobot_jodohkan: 15, bobot_isian: 10, bobot_esai: 10, opsi: 4, status: 1,
                })
              }
              className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Buat Bank Soal
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2.5 pr-3 font-medium">Kode</th>
                  <th className="py-2.5 pr-3 font-medium">Nama Bank Soal &amp; Mapel</th>
                  <th className="py-2.5 pr-3 font-medium">Guru</th>
                  <th className="py-2.5 pr-3 font-medium">Komposisi Soal</th>
                  <th className="py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.cbt_bank_soal.map((b) => {
                  const mapel = db.master_mapel.find((m) => m.id_mapel === b.bank_mapel_id);
                  const guru = db.master_guru.find((g) => g.id_guru === b.bank_guru_id);
                  const count = db.cbt_soal.filter((s) => s.bank_id === b.id_bank).length;
                  return (
                    <tr key={b.id_bank} className="hover:bg-slate-50">
                      <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-900">{b.bank_kode}</td>
                      <td className="py-3 pr-3">
                        <div className="text-xs font-semibold text-slate-900">{b.bank_nama}</div>
                        <div className="text-[11px] text-slate-500">{mapel?.nama_mapel} · Level {b.bank_level}</div>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-700">{guru?.nama_guru || '-'}</td>
                      <td className="py-3 pr-3 text-xs text-slate-600 tabular-nums">
                        {count} soal (PG:{b.jml_soal}, Komp:{b.jml_kompleks}, Jodoh:{b.jml_jodohkan}, Isian:{b.jml_isian}, Esai:{b.jml_esai})
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedBankId(b.id_bank)}
                          className="px-3 py-1 bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 text-xs font-medium rounded-md cursor-pointer"
                        >
                          Kelola Soal
                        </button>
                        <button type="button" onClick={() => setBankModal(b)} className="p-1.5 text-slate-600 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={async () => { await apiFetch(`/api/cbt/bank-soal/${b.id_bank}`, { method: 'DELETE' }); await onRefresh(); }} className="p-1.5 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {bankModal && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">
                {bankModal.id_bank ? 'Edit Bank Soal' : 'Buat Bank Soal Baru'}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/cbt/bank-soal', { method: 'POST', body: JSON.stringify(bankModal) });
                  setBankModal(null);
                  await onRefresh();
                  notify('Bank soal disimpan.');
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kode Bank Soal</label>
                    <input type="text" required value={bankModal.bank_kode || ''} onChange={(e) => setBankModal({ ...bankModal, bank_kode: e.target.value.toUpperCase() })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
                    <select value={bankModal.bank_mapel_id || 8} onChange={(e) => setBankModal({ ...bankModal, bank_mapel_id: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.master_mapel.filter((m) => m.status === 1).map((m) => <option key={m.id_mapel} value={m.id_mapel}>{m.nama_mapel}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Bank Soal</label>
                  <input type="text" required value={bankModal.bank_nama || ''} onChange={(e) => setBankModal({ ...bankModal, bank_nama: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Guru Pembuat</label>
                    <select value={bankModal.bank_guru_id || 1} onChange={(e) => setBankModal({ ...bankModal, bank_guru_id: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.master_guru.map((g) => <option key={g.id_guru} value={g.id_guru}>{g.nama_guru}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Level Kelas</label>
                    <select value={bankModal.bank_level || '7'} onChange={(e) => setBankModal({ ...bankModal, bank_level: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.level_kelas.map((l) => <option key={l.id_level} value={l.level}>{l.level}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Opsi PG</label>
                    <select value={bankModal.opsi || 4} onChange={(e) => setBankModal({ ...bankModal, opsi: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      <option value={3}>3 Opsi (A-C)</option>
                      <option value={4}>4 Opsi (A-D)</option>
                      <option value={5}>5 Opsi (A-E)</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button type="button" onClick={() => setBankModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                  <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan Bank Soal</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- JADWAL & ALOKASI ---
  if (route === 'cbtjadwal' || route === 'cbtalokasi') {
    return (
      <div className="space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Jadwal Ujian &amp; Alokasi Waktu</h2>
            <button
              type="button"
              onClick={() =>
                setJadwalModal({
                  id_bank: db.cbt_bank_soal[0]?.id_bank || 1,
                  id_jenis: 3,
                  tgl_mulai: '2026-12-22',
                  tgl_selesai: '2027-01-31',
                  durasi_ujian: 90,
                  acak_soal: 1,
                  acak_opsi: 1,
                  hasil_tampil: 1,
                  token: 1,
                  status: 1,
                  ulang: 0,
                  reset_login: 0,
                })
              }
              className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Jadwal
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 pr-3 font-medium">Bank Soal</th>
                  <th className="py-2 pr-3 font-medium">Jenis</th>
                  <th className="py-2 pr-3 font-medium">Tanggal</th>
                  <th className="py-2 pr-3 font-medium">Durasi</th>
                  <th className="py-2 pr-3 font-medium">Opsi Keamanan</th>
                  <th className="py-2 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.cbt_jadwal.map((j) => {
                  const bank = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
                  const jenis = db.cbt_jenis.find((jn) => jn.id_jenis === j.id_jenis);
                  return (
                    <tr key={j.id_jadwal}>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-slate-900">{bank?.bank_kode} · {bank?.bank_nama}</td>
                      <td className="py-2.5 pr-3 text-xs">{jenis?.kode_jenis}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs tabular-nums">{j.tgl_mulai} s/d {j.tgl_selesai}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs tabular-nums">{j.durasi_ujian} mnt</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {j.token ? 'Token' : 'Tanpa Token'} · {j.acak_soal ? 'Acak Soal' : 'Urut'} · {j.status ? 'Aktif' : 'Nonaktif'}
                      </td>
                      <td className="py-2.5 text-right space-x-1">
                        <button type="button" onClick={() => setJadwalModal(j)} className="p-1.5 text-slate-600 cursor-pointer"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={async () => { await apiFetch(`/api/cbt/jadwal/${j.id_jadwal}`, { method: 'DELETE' }); await onRefresh(); }} className="p-1.5 text-red-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {jadwalModal && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">Jadwal Ujian CBT</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/cbt/jadwal', { method: 'POST', body: JSON.stringify(jadwalModal) });
                  setJadwalModal(null);
                  await onRefresh();
                  notify('Jadwal ujian disimpan.');
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Bank Soal</label>
                    <select value={jadwalModal.id_bank || 1} onChange={(e) => setJadwalModal({ ...jadwalModal, id_bank: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.cbt_bank_soal.map((b) => <option key={b.id_bank} value={b.id_bank}>{b.bank_kode} - {b.bank_nama}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Ujian</label>
                    <select value={jadwalModal.id_jenis || 3} onChange={(e) => setJadwalModal({ ...jadwalModal, id_jenis: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.cbt_jenis.map((jn) => <option key={jn.id_jenis} value={jn.id_jenis}>{jn.kode_jenis} - {jn.nama_jenis}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tgl Mulai</label>
                    <input type="date" value={jadwalModal.tgl_mulai || ''} onChange={(e) => setJadwalModal({ ...jadwalModal, tgl_mulai: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tgl Selesai</label>
                    <input type="date" value={jadwalModal.tgl_selesai || ''} onChange={(e) => setJadwalModal({ ...jadwalModal, tgl_selesai: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Durasi (menit)</label>
                    <input type="number" value={jadwalModal.durasi_ujian || 90} onChange={(e) => setJadwalModal({ ...jadwalModal, durasi_ujian: Number(e.target.value) })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-2">
                  {[
                    ['token', 'Wajib Token'],
                    ['acak_soal', 'Acak Urutan Soal'],
                    ['acak_opsi', 'Acak Opsi Jawaban'],
                    ['hasil_tampil', 'Tampilkan Nilai ke Siswa'],
                    ['ulang', 'Izinkan Ujian Ulang'],
                    ['reset_login', 'Deteksi Pindah Tab'],
                  ].map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Number(jadwalModal[k as keyof CbtJadwal] ?? 0) === 1}
                        onChange={(e) => setJadwalModal({ ...jadwalModal, [k]: e.target.checked ? 1 : 0 })}
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button type="button" onClick={() => setJadwalModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                  <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan Jadwal</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- PENGAWAS ---
  if (route === 'cbtpengawas') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <h2 className="font-display text-base font-semibold text-slate-900">Atur Pengawas Ruang Ujian</h2>
        <div className="space-y-3">
          {db.cbt_jadwal.map((j) => {
            const bank = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
            const pws = db.cbt_pengawas.find((p) => p.id_jadwal === j.id_jadwal);
            return (
              <div key={j.id_jadwal} className="p-4 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-900">{bank?.bank_kode} · {bank?.bank_nama}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{j.tgl_mulai} s/d {j.tgl_selesai}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {db.master_guru.map((g) => {
                    const checked = pws?.id_guru.includes(g.id_guru) ?? false;
                    return (
                      <label key={g.id_guru} className="flex items-center gap-1.5 text-xs border border-slate-200 px-2.5 py-1 rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={async (e) => {
                            const prev = pws?.id_guru || [];
                            const next = e.target.checked ? [...prev, g.id_guru] : prev.filter((id) => id !== g.id_guru);
                            await apiFetch('/api/cbt/pengawas', {
                              method: 'POST',
                              body: JSON.stringify({ id_jadwal: j.id_jadwal, id_ruang: 1, id_sesi: 1, id_guru: next }),
                            });
                            await onRefresh();
                            notify('Pengawas diperbarui.');
                          }}
                        />
                        <span>{g.nama_guru}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- TOKEN UJIAN ---
  if (route === 'cbttoken') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl space-y-5">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex items-center gap-3">
          <KeyRound className="w-5 h-5 text-teal-700" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Token Ujian CBT</h2>
            <p className="text-xs text-slate-500">Bagikan token ini kepada pengawas atau peserta ujian aktif</p>
          </div>
        </div>
        <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 mb-1">Token Aktif Saat Ini</div>
            <div className="font-mono text-4xl font-bold tracking-widest text-teal-800 tabular-nums">
              {db.cbt_token.token}
            </div>
            <div className="text-xs text-slate-500 mt-2 tabular-nums">Terakhir diperbarui: {db.cbt_token.updated}</div>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await apiFetch<{ token: string }>('/api/cbt/token', { method: 'POST', body: JSON.stringify({ regenerate: true }) });
              setCustomToken(res.token);
              await onRefresh();
              notify('Token baru digenerate.');
            }}
            className="px-4 py-2.5 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Acak Token
          </button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/cbt/token', { method: 'POST', body: JSON.stringify({ customToken }) });
            await onRefresh();
            notify('Token kustom diterapkan.');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            maxLength={6}
            value={customToken}
            onChange={(e) => setCustomToken(e.target.value.toUpperCase())}
            className="flex-1 px-3 py-2 font-mono text-sm uppercase border border-slate-300 rounded-lg"
            placeholder="6 Karakter"
          />
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
            Set Token Manual
          </button>
        </form>
      </div>
    );
  }

  // --- CETAK & KOP ---
  if (route === 'cbtcetak') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              ['kartu', 'Kartu Peserta'],
              ['absen', 'Daftar Hadir'],
              ['berita', 'Berita Acara'],
              ['kop', 'Pengaturan Kop'],
            ].map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCetakTab(id as typeof cetakTab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  cetakTab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Cetak Dokumen
          </button>
        </div>

        {cetakTab === 'kartu' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {db.master_siswa.map((s) => {
              const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
              const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
              const np = db.cbt_nomor_peserta.find((n) => n.id_siswa === s.id_siswa && n.id_tp === activeTp);
              const ss = db.cbt_sesi_siswa.find((x) => x.siswa_id === s.id_siswa && x.tp_id === activeTp);
              const ruang = db.cbt_ruang.find((r) => r.id_ruang === ss?.ruang_id);
              const sesi = db.cbt_sesi.find((se) => se.id_sesi === ss?.sesi_id);
              return (
                <div key={s.id_siswa} className="bg-white border border-slate-300 rounded-lg p-4 space-y-3 text-xs">
                  <div className="flex items-center gap-3 pb-2 border-b border-slate-200">
                    <img src={db.setting.logo_kanan || '/garuda/img/garuda_circle.png'} alt="Logo" className="w-10 h-10 object-contain" referrerPolicy="no-referrer" />
                    <div className="text-center flex-1">
                      <div className="font-bold text-slate-900">{db.cbt_kop_kartu.header_1}</div>
                      <div className="font-bold text-slate-900">{db.cbt_kop_kartu.header_2}</div>
                      <div className="text-[11px] text-slate-600">{db.cbt_kop_kartu.header_3}</div>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <img src={s.foto || '/garuda/img/siswa.png'} alt={s.nama} className="w-16 h-20 object-cover border border-slate-200 rounded" referrerPolicy="no-referrer" />
                    <table className="flex-1 text-xs">
                      <tbody>
                        <tr><td className="text-slate-500 py-0.5 w-28">No. Peserta</td><td className="font-mono font-bold">: {np?.nomor_peserta || '-'}</td></tr>
                        <tr><td className="text-slate-500 py-0.5">Nama</td><td className="font-semibold">: {s.nama}</td></tr>
                        <tr><td className="text-slate-500 py-0.5">Kelas</td><td>: {kls?.nama_kelas || '-'}</td></tr>
                        <tr><td className="text-slate-500 py-0.5">Ruang / Sesi</td><td>: {ruang?.nama_ruang || '-'} / {sesi?.nama_sesi || '-'}</td></tr>
                        <tr><td className="text-slate-500 py-0.5">Username</td><td className="font-mono">: {s.username} (Pass: siswa123)</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {cetakTab === 'absen' && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <div className="font-bold text-sm">{db.cbt_kop_absensi.header_1}</div>
              <div className="font-bold text-base">{db.cbt_kop_absensi.header_2}</div>
              <div className="text-xs text-slate-600">{db.cbt_kop_absensi.header_3} · {db.cbt_kop_absensi.header_4}</div>
            </div>
            <table className="w-full text-xs border border-slate-300">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-left">
                  <th className="p-2 border-r border-slate-300 w-10">No</th>
                  <th className="p-2 border-r border-slate-300">No. Peserta</th>
                  <th className="p-2 border-r border-slate-300">Nama Siswa</th>
                  <th className="p-2 border-r border-slate-300">Kelas</th>
                  <th className="p-2">Tanda Tangan</th>
                </tr>
              </thead>
              <tbody>
                {db.master_siswa.map((s, idx) => {
                  const np = db.cbt_nomor_peserta.find((n) => n.id_siswa === s.id_siswa && n.id_tp === activeTp);
                  const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
                  const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
                  return (
                    <tr key={s.id_siswa} className="border-b border-slate-200">
                      <td className="p-2 border-r border-slate-300 tabular-nums">{idx + 1}</td>
                      <td className="p-2 border-r border-slate-300 font-mono">{np?.nomor_peserta || '-'}</td>
                      <td className="p-2 border-r border-slate-300 font-medium">{s.nama}</td>
                      <td className="p-2 border-r border-slate-300">{kls?.nama_kelas || '-'}</td>
                      <td className="p-2 text-slate-400">{idx + 1}. ..............</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {cetakTab === 'berita' && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-5 text-sm">
            <div className="text-center border-b-2 border-slate-900 pb-3">
              <div className="font-bold">{db.cbt_kop_berita.header_1}</div>
              <div className="font-bold text-base">{db.cbt_kop_berita.header_2}</div>
              <div className="text-xs text-slate-600">{db.cbt_kop_berita.header_3} · {db.cbt_kop_berita.header_4}</div>
            </div>
            <p className="leading-relaxed text-xs">
              Pada hari ini telah diselenggarakan Ujian Berbasis Komputer (CBT) di {db.setting.sekolah} dengan jumlah peserta terdaftar sebanyak <strong className="tabular-nums">{db.master_siswa.length}</strong> siswa. Pelaksanaan ujian berlangsung dengan tertib dan lancar.
            </p>
            <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-center">
              <div>
                <div>Pengawas Ruang,</div>
                <div className="mt-12 font-semibold underline">{db.cbt_kop_absensi.pengawas_1 || '....................'}</div>
              </div>
              <div>
                <div>Proktor CBT,</div>
                <div className="mt-12 font-semibold underline">{db.cbt_kop_absensi.proktor || '....................'}</div>
              </div>
            </div>
          </div>
        )}

        {cetakTab === 'kop' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900">Edit Header Kop Kartu &amp; Dokumen</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                await apiFetch('/api/cbt/kop', {
                  method: 'POST',
                  body: JSON.stringify({
                    jenis: 'kartu',
                    header_1: fd.get('h1'),
                    header_2: fd.get('h2'),
                    header_3: fd.get('h3'),
                    header_4: fd.get('h4'),
                  }),
                });
                await onRefresh();
                notify('Kop kartu disimpan.');
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input name="h1" defaultValue={db.cbt_kop_kartu.header_1} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input name="h2" defaultValue={db.cbt_kop_kartu.header_2} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input name="h3" defaultValue={db.cbt_kop_kartu.header_3} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input name="h4" defaultValue={db.cbt_kop_kartu.header_4} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" className="sm:col-span-2 px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
                Simpan Pengaturan Kop
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // --- STATUS SISWA REAL-TIME & RESET ---
  if (route === 'cbtstatus') {
    const durasiList = db.cbt_durasi_siswa.filter((d) => d.id_jadwal === selectedJadwalId);
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Status Pelaksanaan Ujian Siswa</h2>
            <p className="text-xs text-slate-500">Pantau peserta yang sedang mengerjakan atau selesai serta lakukan reset jika diperlukan</p>
          </div>
          <select value={selectedJadwalId} onChange={(e) => setSelectedJadwalId(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
            {db.cbt_jadwal.map((j) => {
              const bk = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
              return <option key={j.id_jadwal} value={j.id_jadwal}>{bk?.bank_kode} - {bk?.bank_nama}</option>;
            })}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2.5 pr-3 font-medium">Siswa</th>
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 pr-3 font-medium">Mulai</th>
                <th className="py-2.5 pr-3 font-medium">Lama Ujian</th>
                <th className="py-2.5 font-medium text-right">Tindakan Pengawas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.master_siswa.map((s) => {
                const dur = durasiList.find((d) => d.id_siswa === s.id_siswa);
                const statusTxt = !dur ? 'Belum Mulai' : dur.status === 1 ? 'Sedang Ujian' : 'Selesai';
                return (
                  <tr key={s.id_siswa} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 text-xs font-medium text-slate-900">{s.nama} <span className="text-slate-400 font-mono">({s.nis})</span></td>
                    <td className="py-2.5 pr-3 text-xs">
                      <span className={dur?.status === 2 ? 'text-teal-700 font-semibold' : dur?.status === 1 ? 'text-amber-700 font-semibold' : 'text-slate-400'}>
                        {statusTxt}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs tabular-nums text-slate-600">{dur?.mulai || '-'}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs tabular-nums text-slate-800">{dur?.lama_ujian || '00:00:00'}</td>
                    <td className="py-2.5 text-right space-x-1.5">
                      {dur && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/cbt/reset-siswa', { method: 'POST', body: JSON.stringify({ id_siswa: s.id_siswa, id_jadwal: selectedJadwalId, mode: 'izinkan' }) });
                              await onRefresh();
                              notify(`Siswa ${s.nama} diizinkan melanjutkan ujian.`);
                            }}
                            className="px-2.5 py-1 text-xs border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            Izinkan Lanjut
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/api/cbt/reset-siswa', { method: 'POST', body: JSON.stringify({ id_siswa: s.id_siswa, id_jadwal: selectedJadwalId, mode: 'ulangi' }) });
                              await onRefresh();
                              notify(`Ujian ${s.nama} direset untuk ulang.`);
                            }}
                            className="px-2.5 py-1 text-xs border border-red-200 text-red-700 hover:bg-red-50 rounded cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Reset Ulang
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- HASIL UJIAN & KOREKSI ESAI ---
  if (route === 'cbtnilai') {
    const nilaiList = db.cbt_nilai.filter((n) => n.id_jadwal === selectedJadwalId);
    const jadwal = db.cbt_jadwal.find((j) => j.id_jadwal === selectedJadwalId);
    const bank = db.cbt_bank_soal.find((b) => b.id_bank === jadwal?.id_bank);

    return (
      <div className="space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Hasil Ujian &amp; Koreksi Jawaban</h2>
              <p className="text-xs text-slate-500">Bobot: PG {bank?.bobot_pg}% · Kompleks {bank?.bobot_kompleks}% · Jodoh {bank?.bobot_jodohkan}% · Isian {bank?.bobot_isian}% · Esai {bank?.bobot_esai}%</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={selectedJadwalId} onChange={(e) => setSelectedJadwalId(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                {db.cbt_jadwal.map((j) => {
                  const bk = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
                  return <option key={j.id_jadwal} value={j.id_jadwal}>{bk?.bank_kode} - {bk?.bank_nama}</option>;
                })}
              </select>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    `hasil_ujian_${bank?.bank_kode || 'cbt'}.xlsx`,
                    'Nilai CBT',
                    nilaiList.map((n) => {
                      const s = db.master_siswa.find((x) => x.id_siswa === n.id_siswa);
                      const total = Number(n.pg_nilai) + Number(n.kompleks_nilai) + Number(n.jodohkan_nilai) + Number(n.isian_nilai) + Number(n.essai_nilai);
                      return { NIS: s?.nis, Nama: s?.nama, PG: n.pg_nilai, Kompleks: n.kompleks_nilai, Jodohkan: n.jodohkan_nilai, Isian: n.isian_nilai, Esai: n.essai_nilai, Total: total.toFixed(2) };
                    })
                  )
                }
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Excel
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 pr-3 font-medium">Siswa</th>
                  <th className="py-2 pr-3 font-medium text-right">PG</th>
                  <th className="py-2 pr-3 font-medium text-right">Kompleks</th>
                  <th className="py-2 pr-3 font-medium text-right">Jodohkan</th>
                  <th className="py-2 pr-3 font-medium text-right">Isian</th>
                  <th className="py-2 pr-3 font-medium text-right">Esai</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 font-medium text-right">Koreksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nilaiList.length === 0 ? (
                  <tr><td colSpan={8} className="py-6 text-center text-xs text-slate-500">Belum ada hasil ujian pada jadwal ini.</td></tr>
                ) : (
                  nilaiList.map((n) => {
                    const s = db.master_siswa.find((x) => x.id_siswa === n.id_siswa);
                    const total = Number(n.pg_nilai) + Number(n.kompleks_nilai) + Number(n.jodohkan_nilai) + Number(n.isian_nilai) + Number(n.essai_nilai);
                    return (
                      <tr key={n.id_nilai}>
                        <td className="py-2.5 pr-3 text-xs font-medium text-slate-900">{s?.nama || '-'}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{n.pg_nilai}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{n.kompleks_nilai}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{n.jodohkan_nilai}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{n.isian_nilai}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums">{n.essai_nilai}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs font-bold text-teal-800 tabular-nums">{total.toFixed(2)}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setKoreksiSiswaId(n.id_siswa);
                              const essaiItems = db.cbt_soal_siswa.filter((ss) => ss.id_siswa === n.id_siswa && ss.id_jadwal === selectedJadwalId && ss.jenis_soal === 5);
                              const init: Record<string, string> = {};
                              essaiItems.forEach((es) => { init[es.id_soal_siswa] = es.nilai_koreksi || '0'; });
                              setKoreksiScores(init);
                            }}
                            className="px-2.5 py-1 text-xs border border-teal-200 text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                          >
                            Koreksi Esai
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {koreksiSiswaId !== null && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">Koreksi Jawaban Esai</h3>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {db.cbt_soal_siswa
                  .filter((ss) => ss.id_siswa === koreksiSiswaId && ss.id_jadwal === selectedJadwalId && ss.jenis_soal === 5)
                  .map((ss, idx) => {
                    const soal = db.cbt_soal.find((s) => s.id_soal === ss.id_soal);
                    return (
                      <div key={ss.id_soal_siswa} className="p-3 border border-slate-200 rounded-lg space-y-2 text-xs">
                        <div className="font-semibold text-slate-800">Soal Esai #{idx + 1}</div>
                        <div className="text-slate-700" dangerouslySetInnerHTML={{ __html: soal?.soal || '' }} />
                        <div className="p-2 bg-slate-50 rounded border border-slate-200">
                          <span className="font-semibold">Jawaban Siswa:</span> {ss.jawaban_siswa || '(Kosong)'}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Pedoman: {soal?.jawaban}</span>
                          <div className="flex items-center gap-2">
                            <label className="font-medium">Skor (maks {bank?.bobot_esai || 20}):</label>
                            <input
                              type="number"
                              min={0}
                              max={bank?.bobot_esai || 100}
                              value={koreksiScores[ss.id_soal_siswa] ?? '0'}
                              onChange={(e) => setKoreksiScores({ ...koreksiScores, [ss.id_soal_siswa]: e.target.value })}
                              className="w-20 px-2 py-1 border border-slate-300 rounded font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setKoreksiSiswaId(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Tutup</button>
                <button
                  type="button"
                  onClick={async () => {
                    const updates = Object.entries(koreksiScores).map(([id_soal_siswa, nilai_koreksi]) => ({ id_soal_siswa, nilai_koreksi }));
                    await apiFetch('/api/cbt/koreksi', { method: 'POST', body: JSON.stringify({ id_siswa: koreksiSiswaId, id_jadwal: selectedJadwalId, updates }) });
                    setKoreksiSiswaId(null);
                    await onRefresh();
                    notify('Koreksi esai disimpan & total nilai diperbarui.');
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer"
                >
                  Simpan Koreksi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- ANALISIS SOAL ---
  if (route === 'cbtanalisis') {
    const jadwal = db.cbt_jadwal.find((j) => j.id_jadwal === selectedJadwalId);
    const soals = db.cbt_soal.filter((s) => s.bank_id === jadwal?.id_bank);
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">Analisis Butir Soal</h2>
          <select value={selectedJadwalId} onChange={(e) => setSelectedJadwalId(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
            {db.cbt_jadwal.map((j) => {
              const bk = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
              return <option key={j.id_jadwal} value={j.id_jadwal}>{bk?.bank_kode} - {bk?.bank_nama}</option>;
            })}
          </select>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">No</th>
              <th className="py-2 font-medium">Tipe</th>
              <th className="py-2 font-medium">Dijawab</th>
              <th className="py-2 font-medium">Benar</th>
              <th className="py-2 font-medium">Persentase Benar</th>
              <th className="py-2 font-medium">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {soals.map((s, idx) => {
              const attempts = db.cbt_soal_siswa.filter((ss) => ss.id_soal === s.id_soal && ss.id_jadwal === selectedJadwalId);
              const benar = attempts.filter((a) => Number(a.nilai_koreksi) > 0).length;
              const pct = attempts.length ? Math.round((benar / attempts.length) * 100) : 0;
              const kat = pct >= 70 ? 'Mudah' : pct >= 35 ? 'Sedang' : 'Sukar';
              return (
                <tr key={s.id_soal}>
                  <td className="py-2.5 font-mono text-xs tabular-nums">#{idx + 1}</td>
                  <td className="py-2.5 text-xs">{JENIS_SOAL_LABEL[s.jenis]}</td>
                  <td className="py-2.5 font-mono text-xs tabular-nums">{attempts.length}</td>
                  <td className="py-2.5 font-mono text-xs tabular-nums">{benar}</td>
                  <td className="py-2.5 font-mono text-xs font-semibold tabular-nums">{pct}%</td>
                  <td className="py-2.5 text-xs text-slate-600">{attempts.length ? kat : 'Belum ada data'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // --- REKAP NILAI UJIAN ---
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Rekap Nilai Ujian CBT</h2>
          <p className="text-xs text-slate-500">Arsipkan nilai jadwal ujian yang selesai ke tabel rekapitulasi permanen</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={selectedJadwalId} onChange={(e) => setSelectedJadwalId(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
            {db.cbt_jadwal.map((j) => {
              const bk = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
              return <option key={j.id_jadwal} value={j.id_jadwal}>{bk?.bank_kode} - {bk?.bank_nama}</option>;
            })}
          </select>
          <button
            type="button"
            onClick={async () => {
              await apiFetch(`/api/cbt/rekap/${selectedJadwalId}`, { method: 'POST' });
              await onRefresh();
              notify('Nilai ujian berhasil direkap ke arsip.');
            }}
            className="px-3.5 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle className="w-3.5 h-3.5" /> Rekap Nilai Sekarang
          </button>
        </div>
      </div>

      {db.cbt_rekap.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          <FileText className="w-6 h-6 text-slate-400 mx-auto mb-2" />
          Belum ada rekap ujian tersimpan. Klik "Rekap Nilai Sekarang" di atas.
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Mata Pelajaran</th>
              <th className="py-2 font-medium">Jenis / TP</th>
              <th className="py-2 font-medium">Kelas</th>
              <th className="py-2 font-medium text-right">Peserta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.cbt_rekap.map((r) => {
              const rows = db.cbt_rekap_nilai.filter((rn) => rn.id_jadwal === r.id_jadwal);
              return (
                <tr key={r.id_rekap}>
                  <td className="py-2.5 font-mono text-xs font-semibold">{r.bank_kode}</td>
                  <td className="py-2.5 text-xs">{r.nama_mapel}</td>
                  <td className="py-2.5 text-xs">{r.kode_jenis} · {r.tp} ({r.smt})</td>
                  <td className="py-2.5 text-xs">{r.nama_kelas}</td>
                  <td className="py-2.5 text-right font-mono text-xs tabular-nums">{rows.length} siswa</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};
