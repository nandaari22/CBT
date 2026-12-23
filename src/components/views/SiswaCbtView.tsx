import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle, Flag, ArrowLeft, ArrowRight, Grid, KeyRound, Play, ZoomIn, ZoomOut } from 'lucide-react';
import type { AuthSession, CbtBankSoal, CbtDurasiSiswa, CbtJadwal, GarudaDatabase, JodohkanData } from '../../types/garuda';
import { apiFetch } from '../../lib/api';

interface SiswaCbtViewProps {
  route: string;
  session: AuthSession;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

interface ExamQuestionItem {
  id_soal_siswa: string;
  id_soal: number;
  jenis_soal: 1 | 2 | 3 | 4 | 5;
  no_soal_alias: number;
  opsi_alias_a: string;
  opsi_alias_b: string;
  opsi_alias_c: string;
  opsi_alias_d: string;
  opsi_alias_e: string;
  jawaban_siswa: string;
  soal_end: number;
  soal_html: string;
  opsi_a: string;
  opsi_b: string;
  opsi_c: string;
  opsi_d: string;
  opsi_e: string;
  jodohkan_data: JodohkanData | null;
}

export const SiswaCbtView: React.FC<SiswaCbtViewProps> = ({ route, session, db, onRefresh }) => {
  const siswa = session.siswa;
  const [confirmJadwal, setConfirmJadwal] = useState<CbtJadwal | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [activeExam, setActiveExam] = useState<{
    jadwal: CbtJadwal;
    bank: CbtBankSoal;
    durasi: CbtDurasiSiswa;
    items: ExamQuestionItem[];
  } | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showNavGrid, setShowNavGrid] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [fontScale, setFontScale] = useState(1);

  const formatTime = (sec: number) => {
    const s = Math.max(0, sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return [h, m, r].map((v) => String(v).padStart(2, '0')).join(':');
  };

  useEffect(() => {
    if (!activeExam) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleFinishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExam?.jadwal.id_jadwal]);

  // Tab switch detection if reset_login === 1
  useEffect(() => {
    if (!activeExam || activeExam.jadwal.reset_login !== 1) return;
    const onVis = () => {
      if (document.hidden) {
        setConfirmError('Anda terdeteksi meninggalkan halaman ujian.');
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [activeExam]);

  const handleStartExam = async () => {
    if (!confirmJadwal || !siswa) return;
    setConfirmError('');
    try {
      const res = await apiFetch<{
        durasi: CbtDurasiSiswa;
        jadwal: CbtJadwal;
        bank: CbtBankSoal;
        items: ExamQuestionItem[];
      }>('/api/siswa/ujian/start', {
        method: 'POST',
        body: JSON.stringify({
          id_siswa: siswa.id_siswa,
          id_jadwal: confirmJadwal.id_jadwal,
          token: tokenInput.trim(),
        }),
      });
      setActiveExam(res);
      setCurrentIdx(0);
      setRemainingSeconds(res.jadwal.durasi_ujian * 60);
      setElapsedSeconds(0);
      setConfirmJadwal(null);
      setTokenInput('');
      await onRefresh();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Gagal memulai ujian.');
    }
  };

  const handleSaveAnswer = async (item: ExamQuestionItem, answer: string, ragu?: number) => {
    if (!activeExam || !siswa) return;
    const updated = activeExam.items.map((it) =>
      it.id_soal_siswa === item.id_soal_siswa
        ? { ...it, jawaban_siswa: answer, soal_end: ragu !== undefined ? ragu : it.soal_end }
        : it
    );
    setActiveExam({ ...activeExam, items: updated });
    await apiFetch('/api/siswa/ujian/answer', {
      method: 'POST',
      body: JSON.stringify({
        id_soal_siswa: item.id_soal_siswa,
        jawaban_siswa: answer,
        soal_end: ragu !== undefined ? ragu : item.soal_end,
        lama_ujian: formatTime(elapsedSeconds),
        id_siswa: siswa.id_siswa,
        id_jadwal: activeExam.jadwal.id_jadwal,
      }),
    });
  };

  const handleFinishExam = async () => {
    if (!activeExam || !siswa) return;
    await apiFetch('/api/siswa/ujian/finish', {
      method: 'POST',
      body: JSON.stringify({
        id_siswa: siswa.id_siswa,
        id_jadwal: activeExam.jadwal.id_jadwal,
        lama_ujian: formatTime(elapsedSeconds),
      }),
    });
    setActiveExam(null);
    await onRefresh();
  };

  // --- NILAI SISWA ---
  if (route === 'siswa/nilai' && siswa) {
    const myNilai = db.cbt_nilai.filter((n) => n.id_siswa === siswa.id_siswa);
    const myLogs = db.log_materi.filter((l) => l.id_siswa === siswa.id_siswa && l.nilai);
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Nilai Ujian CBT Saya</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2 font-medium">Mata Pelajaran / Ujian</th>
                <th className="py-2 font-medium text-right">PG</th>
                <th className="py-2 font-medium text-right">Kompleks</th>
                <th className="py-2 font-medium text-right">Jodohkan</th>
                <th className="py-2 font-medium text-right">Isian</th>
                <th className="py-2 font-medium text-right">Esai</th>
                <th className="py-2 font-medium text-right">Total Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myNilai.length === 0 ? (
                <tr><td colSpan={7} className="py-6 text-center text-xs text-slate-500">Belum ada hasil ujian yang dipublikasikan.</td></tr>
              ) : (
                myNilai.map((n) => {
                  const j = db.cbt_jadwal.find((x) => x.id_jadwal === n.id_jadwal);
                  const bk = db.cbt_bank_soal.find((b) => b.id_bank === j?.id_bank);
                  const mp = db.master_mapel.find((m) => m.id_mapel === bk?.bank_mapel_id);
                  const total = Number(n.pg_nilai) + Number(n.kompleks_nilai) + Number(n.jodohkan_nilai) + Number(n.isian_nilai) + Number(n.essai_nilai);
                  return (
                    <tr key={n.id_nilai}>
                      <td className="py-2.5 text-xs font-medium text-slate-900">{mp?.nama_mapel} ({bk?.bank_kode})</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{n.pg_nilai}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{n.kompleks_nilai}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{n.jodohkan_nilai}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{n.isian_nilai}</td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">{n.essai_nilai}</td>
                      <td className="py-2.5 text-right font-mono text-xs font-bold text-teal-800 tabular-nums">
                        {j?.hasil_tampil === 1 ? total.toFixed(2) : 'Disembunyikan'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Nilai Tugas Harian E-Learning</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2 font-medium">Aktivitas</th>
                <th className="py-2 font-medium">Catatan Guru</th>
                <th className="py-2 font-medium text-right">Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myLogs.map((l) => (
                <tr key={l.id_log}>
                  <td className="py-2.5 text-xs font-medium">{l.log_desc}</td>
                  <td className="py-2.5 text-xs text-slate-600">{l.catatan || '-'}</td>
                  <td className="py-2.5 text-right font-mono text-xs font-bold text-teal-800 tabular-nums">{l.nilai}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    );
  }

  // --- ACTIVE EXAM PLAYER ---
  if (activeExam) {
    const item = activeExam.items[currentIdx];
    const totalQ = activeExam.items.length;
    const answeredCount = activeExam.items.filter((it) => it.jawaban_siswa && it.jawaban_siswa !== '' && it.jawaban_siswa !== '[]').length;

    const optionOrder = [
      { key: 'A', alias: item.opsi_alias_a || 'A', text: item.opsi_a },
      { key: 'B', alias: item.opsi_alias_b || 'B', text: item.opsi_b },
      { key: 'C', alias: item.opsi_alias_c || 'C', text: item.opsi_c },
      { key: 'D', alias: item.opsi_alias_d || 'D', text: item.opsi_d },
      { key: 'E', alias: item.opsi_alias_e || 'E', text: item.opsi_e },
    ].filter((o) => o.text);

    return (
      <div className="space-y-4">
        {/* Top Exam Header */}
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 bg-teal-700 text-white font-mono text-xs font-bold rounded-md tabular-nums">
              Soal {currentIdx + 1} / {totalQ}
            </span>
            <span className="text-xs font-semibold text-slate-900">{activeExam.bank.bank_nama}</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-1">
              <button type="button" onClick={() => setFontScale((s) => Math.max(0.85, s - 0.1))} className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" aria-label="Perkecil teks"><ZoomOut className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => setFontScale((s) => Math.min(1.4, s + 0.1))} className="p-1 text-slate-600 hover:bg-slate-100 rounded cursor-pointer" aria-label="Perbesar teks"><ZoomIn className="w-3.5 h-3.5" /></button>
            </div>
            <div className="px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(remainingSeconds)}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowNavGrid(!showNavGrid)}
              className="px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Grid className="w-3.5 h-3.5" /> Daftar Soal ({answeredCount}/{totalQ})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Question Body */}
          <div className={`${showNavGrid ? 'lg:col-span-8' : 'lg:col-span-12'} bg-white border border-slate-200 rounded-xl p-6 space-y-6`}>
            <div
              className="text-slate-900 leading-relaxed select-none"
              style={{ fontSize: `${fontScale}rem` }}
              dangerouslySetInnerHTML={{ __html: item.soal_html }}
            />

            {/* TYPE 1: PILIHAN GANDA */}
            {item.jenis_soal === 1 && (
              <div className="space-y-2.5">
                {optionOrder.map((opt, idx) => {
                  const displayLetter = ['A', 'B', 'C', 'D', 'E'][idx];
                  const selected = item.jawaban_siswa.toUpperCase() === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSaveAnswer(item, opt.key)}
                      className={`w-full text-left p-3.5 rounded-lg border flex items-center gap-3 transition-colors cursor-pointer ${
                        selected ? 'border-teal-700 bg-teal-50 text-teal-950 font-medium' : 'border-slate-200 hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <span className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                        selected ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {displayLetter}
                      </span>
                      <span className="text-sm">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TYPE 2: PG KOMPLEKS */}
            {item.jenis_soal === 2 && (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-500">Pilih lebih dari satu jawaban yang benar:</p>
                {optionOrder.map((opt) => {
                  let selectedArr: string[] = [];
                  try { selectedArr = JSON.parse(item.jawaban_siswa || '[]'); } catch { selectedArr = []; }
                  const checked = selectedArr.includes(opt.key);
                  return (
                    <label
                      key={opt.key}
                      className={`w-full p-3.5 rounded-lg border flex items-center gap-3 cursor-pointer ${
                        checked ? 'border-teal-700 bg-teal-50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...selectedArr, opt.key]
                            : selectedArr.filter((x) => x !== opt.key);
                          handleSaveAnswer(item, JSON.stringify(next));
                        }}
                      />
                      <span className="text-sm text-slate-800">{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* TYPE 3: MENJODOHKAN */}
            {item.jenis_soal === 3 && item.jodohkan_data && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Pasangkan setiap pernyataan di sisi kiri dengan pasangan yang sesuai di sisi kanan:</p>
                {(() => {
                  let curMap: Record<string, string[]> = {};
                  try { curMap = JSON.parse(item.jawaban_siswa || '{}'); } catch { curMap = {}; }
                  return item.jodohkan_data.kiri.map((kiriLabel, kIdx) => (
                    <div key={kIdx} className="p-3 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900">{kiriLabel}</span>
                      <select
                        value={(curMap[String(kIdx)] || [''])[0]}
                        onChange={(e) => {
                          const nextMap = { ...curMap, [String(kIdx)]: e.target.value ? [e.target.value] : [] };
                          handleSaveAnswer(item, JSON.stringify(nextMap));
                        }}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="">-- Pilih Pasangan --</option>
                        {item.jodohkan_data!.kanan.map((kananLabel, rIdx) => (
                          <option key={rIdx} value={String(rIdx)}>{kananLabel}</option>
                        ))}
                      </select>
                    </div>
                  ));
                })()}
              </div>
            )}

            {/* TYPE 4: ISIAN SINGKAT */}
            {item.jenis_soal === 4 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Jawaban Singkat:</label>
                <input
                  type="text"
                  value={item.jawaban_siswa}
                  onChange={(e) => handleSaveAnswer(item, e.target.value)}
                  placeholder="Tulis jawaban singkat di sini..."
                  className="w-full max-w-md px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
              </div>
            )}

            {/* TYPE 5: URAIAN / ESAI */}
            {item.jenis_soal === 5 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Jawaban Uraian:</label>
                <textarea
                  rows={5}
                  value={item.jawaban_siswa}
                  onChange={(e) => handleSaveAnswer(item, e.target.value)}
                  placeholder="Tuliskan langkah penyelesaian dan jawaban uraian Anda..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-600 focus:outline-none"
                />
              </div>
            )}

            {/* Footer Controls */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Soal Sebelumnya
              </button>

              <button
                type="button"
                onClick={() => handleSaveAnswer(item, item.jawaban_siswa, item.soal_end === 1 ? 0 : 1)}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border flex items-center gap-1.5 cursor-pointer ${
                  item.soal_end === 1 ? 'bg-amber-100 border-amber-400 text-amber-900' : 'border-slate-300 text-slate-700'
                }`}
              >
                <Flag className="w-3.5 h-3.5" /> {item.soal_end === 1 ? 'Ragu-ragu (Aktif)' : 'Tandai Ragu-ragu'}
              </button>

              {currentIdx < totalQ - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(totalQ - 1, i + 1))}
                  className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  Soal Berikutnya <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishExam}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle className="w-4 h-4" /> Selesai Ujian
                </button>
              )}
            </div>
          </div>

          {showNavGrid && (
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="text-xs font-semibold text-slate-900">Navigasi Nomor Soal</div>
              <div className="grid grid-cols-5 gap-2">
                {activeExam.items.map((it, idx) => {
                  const answered = it.jawaban_siswa && it.jawaban_siswa !== '' && it.jawaban_siswa !== '[]';
                  const isCur = idx === currentIdx;
                  return (
                    <button
                      key={it.id_soal_siswa}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-10 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                        isCur
                          ? 'ring-2 ring-teal-700 border-teal-700 bg-teal-50 text-teal-900'
                          : it.soal_end === 1
                          ? 'bg-amber-100 border-amber-400 text-amber-900'
                          : answered
                          ? 'bg-teal-700 border-teal-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleFinishExam}
                className="w-full py-2.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Kumpulkan &amp; Selesai Ujian
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- DAFTAR UJIAN SISWA ---
  const myJadwal = db.cbt_jadwal.filter((j) => {
    if (j.status !== 1) return false;
    const bank = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
    if (!bank) return false;
    return !siswa?.id_kelas || bank.bank_kelas.includes(siswa.id_kelas);
  });

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Daftar Jadwal Ujian CBT</h2>
          <p className="text-xs text-slate-500">Pilih ujian aktif untuk melihat konfirmasi dan memulai pengerjaan</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myJadwal.map((j) => {
            const bank = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank)!;
            const mapel = db.master_mapel.find((m) => m.id_mapel === bank.bank_mapel_id);
            const jenis = db.cbt_jenis.find((jn) => jn.id_jenis === j.id_jenis);
            const dur = db.cbt_durasi_siswa.find((d) => d.id_siswa === siswa?.id_siswa && d.id_jadwal === j.id_jadwal);
            const done = dur?.status === 2 && j.ulang === 0;
            const totalQ = bank.tampil_pg + bank.tampil_kompleks + bank.tampil_jodohkan + bank.tampil_isian + bank.tampil_esai;

            return (
              <div key={j.id_jadwal} className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                    <span className="font-semibold text-teal-700">{jenis?.nama_jenis}</span>
                    <span className="font-mono tabular-nums">{j.durasi_ujian} Menit</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900">{mapel?.nama_mapel}</h3>
                  <p className="text-xs text-slate-600 mt-1">{bank.bank_nama}</p>
                  <div className="text-xs text-slate-500 mt-2 tabular-nums">
                    {totalQ} Soal · {j.token === 1 ? 'Memerlukan Token' : 'Tanpa Token'}
                  </div>
                </div>

                {done ? (
                  <div className="px-3 py-2 bg-slate-100 text-slate-600 text-xs font-medium rounded-lg text-center">
                    Ujian Sudah Diselesaikan ({dur?.lama_ujian})
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmError('');
                      setTokenInput('');
                      setConfirmJadwal(j);
                    }}
                    className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> {dur?.status === 1 ? 'Lanjutkan Ujian' : 'Kerjakan Ujian'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {confirmJadwal && (() => {
        const bank = db.cbt_bank_soal.find((b) => b.id_bank === confirmJadwal.id_bank)!;
        const mapel = db.master_mapel.find((m) => m.id_mapel === bank.bank_mapel_id);
        const totalQ = bank.tampil_pg + bank.tampil_kompleks + bank.tampil_jodohkan + bank.tampil_isian + bank.tampil_esai;
        return (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-slate-900 text-center">Konfirmasi Tes</h3>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between"><dt className="text-slate-500">Peserta</dt><dd className="font-semibold">{siswa?.nama}</dd></div>
                <div className="py-2 flex justify-between"><dt className="text-slate-500">Mata Pelajaran</dt><dd className="font-semibold">{mapel?.nama_mapel}</dd></div>
                <div className="py-2 flex justify-between"><dt className="text-slate-500">Durasi Ujian</dt><dd className="font-mono tabular-nums">{confirmJadwal.durasi_ujian} Menit</dd></div>
                <div className="py-2 flex justify-between"><dt className="text-slate-500">Jumlah Soal</dt><dd className="font-mono tabular-nums">{totalQ} Butir</dd></div>
              </dl>

              {confirmJadwal.token === 1 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-teal-700" /> Token Ujian (lihat token pengawas: <span className="font-mono font-bold">{db.cbt_token.token}</span>)
                  </label>
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value.toUpperCase())}
                    placeholder="Masukkan 6 karakter token"
                    className="w-full px-3 py-2 font-mono text-sm uppercase text-center tracking-widest border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {confirmError && (
                <div className="px-3 py-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                  {confirmError}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setConfirmJadwal(null)} className="flex-1 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                <button type="button" onClick={handleStartExam} className="flex-1 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Mulai Ujian</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
