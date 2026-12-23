import React, { useState } from 'react';
import { Plus, Trash2, Edit2, Send, CheckCircle, Download, BookOpen, ClipboardList, MessageSquare } from 'lucide-react';
import type { AuthSession, GarudaDatabase, KelasMateri } from '../../types/garuda';
import { apiFetch, exportRowsToExcel } from '../../lib/api';

interface ELearningViewProps {
  route: string;
  session: AuthSession;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

export const ELearningView: React.FC<ELearningViewProps> = ({ route, session, db, onRefresh }) => {
  const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
  const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;

  const [selectedKelas, setSelectedKelas] = useState<number>(
    session.siswa?.id_kelas || session.guru?.jabatan?.id_kelas || db.master_kelas[0]?.id_kelas || 1
  );
  const [selectedMapel, setSelectedMapel] = useState<number>(8);
  const [msg, setMsg] = useState('');

  // Materi/Tugas modal
  const [materiModal, setMateriModal] = useState<Partial<KelasMateri> | null>(null);
  // Jadwal Materi form
  const [kjmForm, setKjmForm] = useState({
    id_materi: db.kelas_materi[0]?.id_materi || 1,
    id_kelas: db.master_kelas[0]?.id_kelas || 1,
    jadwal_materi: '2026-12-23',
  });
  // Pengumuman form
  const [postText, setPostText] = useState('');
  const [postKepada, setPostKepada] = useState('all');
  const [runningTextInput, setRunningTextInput] = useState(db.running_text[0]?.text || '');
  const [commentText, setCommentText] = useState<Record<number, string>>({});
  // Catatan form
  const [catatanForm, setCatatanForm] = useState({ id_siswa: '', level: '1', text: '' });
  // Student submission text
  const [submitText, setSubmitText] = useState<Record<string, string>>({});

  const notify = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  // --- PENGUMUMAN ---
  if (route === 'pengumuman') {
    return (
      <div className="space-y-6">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        {session.role === 'admin' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Running Text Beranda</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/running-text', { method: 'POST', body: JSON.stringify({ text: runningTextInput }) });
                await onRefresh();
                notify('Running text diperbarui.');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={runningTextInput}
                onChange={(e) => setRunningTextInput(e.target.value)}
                className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                placeholder="Teks pengumuman berjalan..."
              />
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
                Simpan Teks
              </button>
            </form>
          </section>
        )}

        {session.role !== 'siswa' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900">Buat Pengumuman Baru</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!postText.trim()) return;
                await apiFetch('/api/pengumuman', { method: 'POST', body: JSON.stringify({ text: postText.trim(), kepada: postKepada }) });
                setPostText('');
                await onRefresh();
                notify('Pengumuman dipublikasikan.');
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                placeholder="Tulis informasi atau pengumuman sekolah..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                required
              />
              <div className="flex items-center justify-between">
                <select
                  value={postKepada}
                  onChange={(e) => setPostKepada(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="all">Semua Pengguna (Guru &amp; Siswa)</option>
                  <option value="guru">Khusus Guru</option>
                  <option value="siswa">Khusus Siswa</option>
                </select>
                <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer">
                  <Send className="w-3.5 h-3.5" /> Publikasikan
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="space-y-4">
          {db.post.map((p) => {
            const author = db.users_profile.find((u) => u.id_user === p.dari);
            const comments = db.post_comments.filter((c) => c.id_post === p.id_post);
            return (
              <div key={p.id_post} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{author?.nama_lengkap || 'Administrator'}</div>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {p.tanggal} · Ditujukan ke: {p.kepada}
                    </div>
                  </div>
                  {session.role !== 'siswa' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/pengumuman/${p.id_post}`, { method: 'DELETE' });
                        await onRefresh();
                      }}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">{p.text}</p>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  {comments.map((c) => {
                    const user = db.users.find((u) => u.id === c.dari);
                    return (
                      <div key={c.id_comment} className="px-3 py-2 bg-slate-50 rounded-lg text-xs">
                        <span className="font-semibold text-slate-900">{user ? `${user.first_name} ${user.last_name}`.trim() : 'User'}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-500 tabular-nums">{c.tanggal}</span>
                        <p className="text-slate-700 mt-1">{c.text}</p>
                      </div>
                    );
                  })}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const txt = commentText[p.id_post] || '';
                      if (!txt.trim()) return;
                      await apiFetch('/api/pengumuman/comment', { method: 'POST', body: JSON.stringify({ id_post: p.id_post, text: txt.trim() }) });
                      setCommentText({ ...commentText, [p.id_post]: '' });
                      await onRefresh();
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={commentText[p.id_post] || ''}
                      onChange={(e) => setCommentText({ ...commentText, [p.id_post]: e.target.value })}
                      placeholder="Tulis komentar..."
                      className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <button type="submit" className="px-3 py-1.5 text-xs font-medium bg-slate-800 text-white rounded-lg cursor-pointer">
                      Kirim
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // --- GURU PROFILE ---
  if (route === 'guruview') {
    const guru = session.guru || db.master_guru[0];
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-200">
          <img src={guru?.foto || '/garuda/img/guru.png'} alt={guru?.nama_guru} className="w-16 h-16 rounded-full object-cover border border-slate-200" referrerPolicy="no-referrer" />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">{guru?.nama_guru}</h2>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">NIP {guru?.nip} · Kode {guru?.kode_guru} · {guru?.tgs_tambahan}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-lg space-y-2">
            <div className="font-semibold text-slate-900 mb-2">Identitas Kepegawaian</div>
            <div className="flex justify-between"><span className="text-slate-500">NUPTK</span><span className="font-mono">{guru?.nuptk || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Status Pegawai</span><span>{guru?.status_pegawai || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Jenis PTK</span><span>{guru?.jenis_ptk || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Email</span><span>{guru?.email || '-'}</span></div>
          </div>
          <div className="p-4 bg-slate-50 rounded-lg space-y-2">
            <div className="font-semibold text-slate-900 mb-2">Alamat &amp; Kontak</div>
            <div className="flex justify-between"><span className="text-slate-500">No. HP</span><span className="font-mono">{guru?.no_hp || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Alamat</span><span>{guru?.alamat_jalan || '-'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Kecamatan / Kab</span><span>{guru?.kecamatan}, {guru?.kabupaten}</span></div>
          </div>
        </div>
      </div>
    );
  }

  // --- JADWAL PELAJARAN (ADMIN/GURU/SISWA) ---
  if (route === 'kelasjadwal' || route === 'siswa/jadwal') {
    const kelasId = session.role === 'siswa' ? (session.siswa?.id_kelas || 1) : selectedKelas;
    const kbm = db.kelas_jadwal_kbm.find((k) => k.id_kelas === kelasId && k.id_tp === activeTp && k.id_smt === activeSmt) || {
      id_kbm: 0, id_tp: activeTp, id_smt: activeSmt, id_kelas: kelasId, kbm_jam_pel: 40, kbm_jam_mulai: '07:00', kbm_jml_mapel_hari: 7, istirahat: [{ ist: 4, dur: 20 }],
    };
    const days = db.hari.slice(0, 6);
    const jamList = Array.from({ length: kbm.kbm_jml_mapel_hari || 7 }, (_, i) => i + 1);

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Jadwal Pelajaran Mingguan</h2>
            <p className="text-xs text-slate-500 tabular-nums">Mulai KBM {kbm.kbm_jam_mulai} · Durasi {kbm.kbm_jam_pel} menit/jam pelajaran</p>
          </div>
          {session.role !== 'siswa' && (
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(Number(e.target.value))}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            >
              {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
            </select>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2.5 pr-3 font-medium">Jam Ke</th>
                {days.map((d) => <th key={d.id_hri} className="py-2.5 px-2 font-medium">{d.nama_hri}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jamList.map((jam) => {
                const isIst = kbm.istirahat?.some((i) => i.ist === jam);
                return (
                  <tr key={jam} className={isIst ? 'bg-slate-50' : ''}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-700 tabular-nums">Jam {jam}</td>
                    {days.map((d) => {
                      if (isIst) {
                        return <td key={d.id_hri} className="py-2.5 px-2 text-slate-400 font-medium">ISTIRAHAT</td>;
                      }
                      const slot = db.kelas_jadwal_mapel.find(
                        (s) => s.id_kelas === kelasId && s.id_hari === d.id_hri && s.jam_ke === jam
                      );
                      const mapel = db.master_mapel.find((m) => m.id_mapel === slot?.id_mapel);
                      if (session.role === 'siswa') {
                        return <td key={d.id_hri} className="py-2.5 px-2 text-slate-800">{mapel?.kode || '-'}</td>;
                      }
                      return (
                        <td key={d.id_hri} className="py-1.5 px-1">
                          <select
                            value={slot?.id_mapel || 0}
                            onChange={async (e) => {
                              await apiFetch('/api/kelas/jadwal', {
                                method: 'POST',
                                body: JSON.stringify({
                                  slots: [{ id_tp: activeTp, id_smt: activeSmt, id_kelas: kelasId, id_hari: d.id_hri, jam_ke: jam, id_mapel: Number(e.target.value) }],
                                }),
                              });
                              await onRefresh();
                              notify('Jadwal diperbarui.');
                            }}
                            className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                          >
                            <option value={0}>--</option>
                            {db.master_mapel.filter((m) => m.status === 1).map((m) => (
                              <option key={m.id_mapel} value={m.id_mapel}>{m.kode} - {m.nama_mapel}</option>
                            ))}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- MATERI & TUGAS (ADMIN / GURU / SISWA) ---
  if (
    route === 'kelasmateri/materi' ||
    route === 'kelasmateri/tugas' ||
    route === 'siswa/materi' ||
    route === 'siswa/tugas'
  ) {
    const isTugas = route.endsWith('tugas');
    const jenisTarget = isTugas ? 2 : 1;
    const items = db.kelas_materi.filter((m) => {
      if (m.jenis !== jenisTarget) return false;
      if (session.role === 'siswa') {
        return m.materi_kelas.includes(session.siswa?.id_kelas || 0);
      }
      return true;
    });

    return (
      <div className="space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {isTugas ? 'Daftar Tugas Pembelajaran' : 'Daftar Materi Belajar'}
              </h2>
              <p className="text-xs text-slate-500">
                {session.role === 'siswa' ? 'Pelajari materi dan kumpulkan jawaban tugas tepat waktu' : 'Kelola konten materi dan penugasan siswa per kelas'}
              </p>
            </div>
            {session.role !== 'siswa' && (
              <button
                type="button"
                onClick={() =>
                  setMateriModal({
                    judul_materi: '',
                    isi_materi: '',
                    id_mapel: 8,
                    materi_kelas: [1],
                    jenis: jenisTarget as 1 | 2,
                    status: 1,
                    id_guru: session.guru?.id_guru || 1,
                  })
                }
                className="px-3.5 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah {isTugas ? 'Tugas' : 'Materi'}
              </button>
            )}
          </div>

          <div className="space-y-4">
            {items.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Belum ada {isTugas ? 'tugas' : 'materi'} tersedia.</p>
            ) : (
              items.map((item) => {
                const guru = db.master_guru.find((g) => g.id_guru === item.id_guru);
                const mapel = db.master_mapel.find((m) => m.id_mapel === item.id_mapel);
                const kjm = db.kelas_jadwal_materi.find((k) => k.id_materi === item.id_materi);
                const logKey = kjm?.id_kjm || `materi-${item.id_materi}`;
                const myLog = session.siswa
                  ? db.log_materi.find((l) => l.id_siswa === session.siswa?.id_siswa && (l.id_materi === logKey || l.id_materi === `kjm-${item.id_materi}-${session.siswa?.id_kelas}`))
                  : null;

                return (
                  <div key={item.id_materi} className="border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                          {isTugas ? <ClipboardList className="w-3.5 h-3.5 text-teal-700" /> : <BookOpen className="w-3.5 h-3.5 text-teal-700" />}
                          <span className="font-semibold text-teal-800">{mapel?.nama_mapel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{guru?.nama_guru}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.tgl_mulai}</span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-slate-900">{item.judul_materi}</h3>
                      </div>
                      {session.role !== 'siswa' && (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => setMateriModal(item)} className="p-1.5 text-slate-600 hover:text-teal-700 cursor-pointer">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/kelas/materi/${item.id_materi}`, { method: 'DELETE' });
                              await onRefresh();
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="text-sm text-slate-700 leading-relaxed prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: item.isi_materi }} />

                    {session.role === 'siswa' && session.siswa && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        {myLog ? (
                          <div className="p-3 bg-teal-50/60 border border-teal-200 rounded-lg text-xs space-y-1">
                            <div className="flex items-center justify-between font-semibold text-teal-900">
                              <span className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5" /> {isTugas ? 'Tugas Terkumpul' : 'Sudah Dipelajari'}</span>
                              {myLog.nilai && <span className="font-mono tabular-nums">Nilai: {myLog.nilai}</span>}
                            </div>
                            {myLog.text && <p className="text-slate-700">Jawaban: {myLog.text}</p>}
                            {myLog.catatan && <p className="text-slate-600">Catatan Guru: {myLog.catatan}</p>}
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2">
                            {isTugas && (
                              <input
                                type="text"
                                value={submitText[logKey] || ''}
                                onChange={(e) => setSubmitText({ ...submitText, [logKey]: e.target.value })}
                                placeholder="Tulis ringkasan / jawaban tugas..."
                                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch('/api/kelas/log-materi', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    id_siswa: session.siswa!.id_siswa,
                                    id_materi: logKey,
                                    id_mapel: item.id_mapel,
                                    log_type: isTugas ? 2 : 1,
                                    log_desc: isTugas ? `Mengumpulkan tugas ${item.judul_materi}` : `Membaca materi ${item.judul_materi}`,
                                    text: submitText[logKey] || 'Sudah dibaca dan dipahami.',
                                  }),
                                });
                                await onRefresh();
                                notify(isTugas ? 'Tugas berhasil dikumpulkan.' : 'Materi ditandai selesai dipelajari.');
                              }}
                              className="px-4 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {isTugas ? 'Kumpulkan Tugas' : 'Tandai Sudah Dipelajari'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {materiModal && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">
                {materiModal.id_materi ? 'Edit Konten' : `Tambah ${isTugas ? 'Tugas' : 'Materi'}`}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/kelas/materi', { method: 'POST', body: JSON.stringify(materiModal) });
                  setMateriModal(null);
                  await onRefresh();
                  notify('Konten pembelajaran disimpan.');
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
                  <select value={materiModal.id_mapel || 8} onChange={(e) => setMateriModal({ ...materiModal, id_mapel: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                    {db.master_mapel.filter((m) => m.status === 1).map((m) => <option key={m.id_mapel} value={m.id_mapel}>{m.nama_mapel}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Judul</label>
                  <input type="text" required value={materiModal.judul_materi || ''} onChange={(e) => setMateriModal({ ...materiModal, judul_materi: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Isi / Instruksi (HTML diperbolehkan)</label>
                  <textarea rows={4} required value={materiModal.isi_materi || ''} onChange={(e) => setMateriModal({ ...materiModal, isi_materi: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelas Target</label>
                  <div className="flex flex-wrap gap-2">
                    {db.master_kelas.map((k) => {
                      const checked = (materiModal.materi_kelas || []).includes(k.id_kelas);
                      return (
                        <label key={k.id_kelas} className="flex items-center gap-1.5 text-xs border border-slate-200 px-2.5 py-1 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const prev = materiModal.materi_kelas || [];
                              const next = e.target.checked ? [...prev, k.id_kelas] : prev.filter((id) => id !== k.id_kelas);
                              setMateriModal({ ...materiModal, materi_kelas: next });
                            }}
                          />
                          <span>{k.nama_kelas}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button type="button" onClick={() => setMateriModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                  <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- JADWAL MATERI / TUGAS ---
  if (route === 'kelasmaterijadwal') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <h2 className="font-display text-base font-semibold text-slate-900">Jadwal Materi &amp; Tugas</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const mat = db.kelas_materi.find((m) => m.id_materi === Number(kjmForm.id_materi));
            if (!mat) return;
            await apiFetch('/api/kelas/jadwal-materi', {
              method: 'POST',
              body: JSON.stringify({ ...kjmForm, id_mapel: mat.id_mapel, jenis: mat.jenis }),
            });
            await onRefresh();
            notify('Jadwal materi/tugas ditambahkan.');
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg"
        >
          <select value={kjmForm.id_materi} onChange={(e) => setKjmForm({ ...kjmForm, id_materi: Number(e.target.value) })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
            {db.kelas_materi.map((m) => <option key={m.id_materi} value={m.id_materi}>[{m.jenis === 2 ? 'Tugas' : 'Materi'}] {m.judul_materi}</option>)}
          </select>
          <select value={kjmForm.id_kelas} onChange={(e) => setKjmForm({ ...kjmForm, id_kelas: Number(e.target.value) })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
            {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
          </select>
          <input type="date" value={kjmForm.jadwal_materi} onChange={(e) => setKjmForm({ ...kjmForm, jadwal_materi: e.target.value })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Jadwalkan</button>
        </form>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Tanggal</th>
              <th className="py-2 font-medium">Jenis</th>
              <th className="py-2 font-medium">Judul</th>
              <th className="py-2 font-medium">Kelas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.kelas_jadwal_materi.map((k) => {
              const mat = db.kelas_materi.find((m) => m.id_materi === k.id_materi);
              const kls = db.master_kelas.find((c) => c.id_kelas === k.id_kelas);
              return (
                <tr key={k.id_kjm}>
                  <td className="py-2.5 font-mono text-xs tabular-nums">{k.jadwal_materi}</td>
                  <td className="py-2.5 text-xs">{k.jenis === 2 ? 'Tugas' : 'Materi'}</td>
                  <td className="py-2.5 text-xs font-medium text-slate-900">{mat?.judul_materi || '-'}</td>
                  <td className="py-2.5 text-xs text-slate-600">{kls?.nama_kelas || '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // --- NILAI HARIAN / STATUS E-LEARNING / REKAP / ABSENSI ---
  if (
    route === 'kelasstatus' ||
    route === 'kelasabsensiharian' ||
    route === 'kelasabsensibulanan' ||
    route === 'kelasnilai' ||
    route === 'siswa/absensi'
  ) {
    const siswaInKelas = db.kelas_siswa
      .filter((ks) => ks.id_kelas === selectedKelas && ks.id_tp === activeTp)
      .map((ks) => db.master_siswa.find((s) => s.id_siswa === ks.id_siswa))
      .filter(Boolean);

    const rows = session.role === 'siswa' && session.siswa ? [session.siswa] : siswaInKelas;

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {route === 'kelasabsensiharian'
                ? 'Kehadiran Harian Siswa'
                : route === 'kelasabsensibulanan' || route === 'siswa/absensi'
                ? 'Rekap Kehadiran Bulanan'
                : route === 'kelasnilai'
                ? 'Rekap Nilai E-Learning'
                : 'Nilai Harian & Status Tugas'}
            </h2>
            <p className="text-xs text-slate-500">Data aktivitas pembelajaran, kehadiran, dan penilaian tugas harian</p>
          </div>
          <div className="flex items-center gap-2">
            {session.role !== 'siswa' && (
              <>
                <select value={selectedKelas} onChange={(e) => setSelectedKelas(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                  {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
                </select>
                <select value={selectedMapel} onChange={(e) => setSelectedMapel(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                  {db.master_mapel.filter((m) => m.status === 1).map((m) => <option key={m.id_mapel} value={m.id_mapel}>{m.nama_mapel}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    exportRowsToExcel(
                      'rekap_elearning.xlsx',
                      'E-Learning',
                      rows.map((s) => {
                        const logs = db.log_materi.filter((l) => l.id_siswa === s!.id_siswa && l.id_mapel === selectedMapel);
                        const avg = logs.length ? (logs.reduce((a, b) => a + Number(b.nilai || 0), 0) / logs.length).toFixed(1) : '0';
                        return { NIS: s!.nis, Nama: s!.nama, Aktivitas: logs.length, RataNilai: avg };
                      })
                    )
                  }
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </button>
              </>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2.5 pr-3 font-medium">NIS</th>
                <th className="py-2.5 pr-3 font-medium">Nama Siswa</th>
                <th className="py-2.5 pr-3 font-medium">Log Materi/Tugas</th>
                <th className="py-2.5 pr-3 font-medium">Nilai</th>
                <th className="py-2.5 font-medium">Catatan / Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => {
                if (!s) return null;
                const logs = db.log_materi.filter((l) => l.id_siswa === s.id_siswa && (session.role === 'siswa' ? true : l.id_mapel === selectedMapel));
                const latest = logs[logs.length - 1];
                return (
                  <tr key={s.id_siswa} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs tabular-nums text-slate-600">{s.nis}</td>
                    <td className="py-2.5 pr-3 text-xs font-medium text-slate-900">{s.nama}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600 tabular-nums">
                      {logs.length} aktivitas {latest ? `· ${latest.log_desc}` : ''}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold tabular-nums">
                      {latest?.nilai || '-'}
                    </td>
                    <td className="py-2.5 text-xs">
                      {session.role === 'siswa' ? (
                        <span className="text-slate-600">{latest?.catatan || 'Hadir / Aktif'}</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={latest?.nilai || ''}
                            placeholder="Nilai"
                            className="w-20 px-2 py-1 text-xs border border-slate-300 rounded font-mono"
                            onBlur={async (e) => {
                              if (!e.target.value) return;
                              await apiFetch('/api/kelas/log-materi', {
                                method: 'POST',
                                body: JSON.stringify({
                                  id_siswa: s.id_siswa,
                                  id_materi: latest?.id_materi || `kjm-1-${selectedKelas}`,
                                  id_mapel: selectedMapel,
                                  nilai: e.target.value,
                                  log_desc: latest?.log_desc || 'Penilaian Harian',
                                }),
                              });
                              await onRefresh();
                              notify(`Nilai ${s.nama} tersimpan.`);
                            }}
                          />
                        </div>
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

  // --- WALI KELAS: SISWA, STRUKTUR ORGANISASI, CATATAN ---
  if (route === 'walisiswa') {
    const siswaList = db.kelas_siswa
      .filter((ks) => ks.id_kelas === selectedKelas && ks.id_tp === activeTp)
      .map((ks) => db.master_siswa.find((s) => s.id_siswa === ks.id_siswa))
      .filter(Boolean);
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">Daftar Siswa Kelas Perwalian</h2>
          <select value={selectedKelas} onChange={(e) => setSelectedKelas(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
            {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
          </select>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">NIS / NISN</th>
              <th className="py-2 font-medium">Nama</th>
              <th className="py-2 font-medium">L/P</th>
              <th className="py-2 font-medium">No. HP</th>
              <th className="py-2 font-medium">Orang Tua</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {siswaList.map((s) => s && (
              <tr key={s.id_siswa}>
                <td className="py-2.5 font-mono text-xs tabular-nums">{s.nis} / {s.nisn}</td>
                <td className="py-2.5 text-xs font-medium text-slate-900">{s.nama}</td>
                <td className="py-2.5 text-xs">{s.jenis_kelamin}</td>
                <td className="py-2.5 font-mono text-xs">{s.hp || '-'}</td>
                <td className="py-2.5 text-xs text-slate-600">{s.nama_ayah || '-'} / {s.nama_ibu || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (route === 'walistruktur') {
    const siswaList = db.kelas_siswa
      .filter((ks) => ks.id_kelas === selectedKelas && ks.id_tp === activeTp)
      .map((ks) => db.master_siswa.find((s) => s.id_siswa === ks.id_siswa))
      .filter(Boolean);
    const struktur = db.kelas_struktur.find((st) => st.id_kelas === selectedKelas) || {
      id_kelas: selectedKelas,
      ketua: null, wakil_ketua: null, sekretaris_1: null, sekretaris_2: null, bendahara_1: null, bendahara_2: null,
      sie_ekstrakurikuler: null, sie_upacara: null, sie_olahraga: null, sie_keagamaan: null, sie_keamanan: null,
      sie_ketertiban: null, sie_kebersihan: null, sie_keindahan: null, sie_kesehatan: null, sie_kekeluargaan: null, sie_humas: null,
    };
    const fields: Array<[keyof typeof struktur, string]> = [
      ['ketua', 'Ketua Kelas'], ['wakil_ketua', 'Wakil Ketua'], ['sekretaris_1', 'Sekretaris 1'],
      ['bendahara_1', 'Bendahara 1'], ['sie_kebersihan', 'Seksi Kebersihan'], ['sie_keamanan', 'Seksi Keamanan'],
      ['sie_keagamaan', 'Seksi Keagamaan'], ['sie_olahraga', 'Seksi Olahraga'],
    ];
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">Struktur Organisasi Kelas</h2>
          <select value={selectedKelas} onChange={(e) => setSelectedKelas(Number(e.target.value))} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
            {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>Kelas {k.nama_kelas}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {fields.map(([key, label]) => (
            <div key={key} className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-slate-700">{label}</span>
              <select
                value={struktur[key] ?? ''}
                onChange={async (e) => {
                  await apiFetch('/api/kelas/struktur', {
                    method: 'POST',
                    body: JSON.stringify({ ...struktur, [key]: e.target.value ? Number(e.target.value) : null }),
                  });
                  await onRefresh();
                  notify('Struktur kelas disimpan.');
                }}
                className="px-2.5 py-1 text-xs border border-slate-300 rounded-md"
              >
                <option value="">-- Belum dipilih --</option>
                {siswaList.map((s) => s && <option key={s.id_siswa} value={s.id_siswa}>{s.nama}</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // --- CATATAN GURU / WALI / SISWA ---
  const isWaliScope = route === 'walicatatan';
  const catatanList = isWaliScope
    ? db.kelas_catatan_wali
    : route === 'siswa/catatan'
    ? [
        ...db.kelas_catatan_mapel.filter((c) => c.id_siswa === session.siswa?.id_siswa || c.type === 1),
        ...db.kelas_catatan_wali.filter((c) => c.id_siswa === session.siswa?.id_siswa || c.type === 1),
      ]
    : db.kelas_catatan_mapel;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      {msg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{msg}</div>}
      <h2 className="font-display text-base font-semibold text-slate-900">
        {isWaliScope ? 'Catatan Wali Kelas' : 'Catatan Guru & Pembinaan Siswa'}
      </h2>

      {session.role !== 'siswa' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!catatanForm.text.trim()) return;
            await apiFetch('/api/kelas/catatan', {
              method: 'POST',
              body: JSON.stringify({
                scope: isWaliScope ? 'wali' : 'mapel',
                id_kelas: selectedKelas,
                id_mapel: selectedMapel,
                id_guru: session.guru?.id_guru || 1,
                id_siswa: catatanForm.id_siswa ? Number(catatanForm.id_siswa) : null,
                type: catatanForm.id_siswa ? 2 : 1,
                level: catatanForm.level,
                text: catatanForm.text.trim(),
              }),
            });
            setCatatanForm({ id_siswa: '', level: '1', text: '' });
            await onRefresh();
            notify('Catatan berhasil ditambahkan.');
          }}
          className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 bg-slate-50 border border-slate-200 rounded-lg"
        >
          <select value={catatanForm.id_siswa} onChange={(e) => setCatatanForm({ ...catatanForm, id_siswa: e.target.value })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
            <option value="">Semua Siswa Kelas</option>
            {db.master_siswa.map((s) => <option key={s.id_siswa} value={s.id_siswa}>{s.nama}</option>)}
          </select>
          <select value={catatanForm.level} onChange={(e) => setCatatanForm({ ...catatanForm, level: e.target.value })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
            <option value="1">Saran / Motivasi</option>
            <option value="2">Teguran</option>
            <option value="3">Peringatan</option>
            <option value="4">Prestasi / Apresiasi</option>
          </select>
          <input type="text" required placeholder="Tulis catatan..." value={catatanForm.text} onChange={(e) => setCatatanForm({ ...catatanForm, text: e.target.value })} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg" />
          <button type="submit" className="px-4 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Kirim Catatan</button>
        </form>
      )}

      <div className="space-y-3">
        {catatanList.map((c, idx) => {
          const s = c.id_siswa ? db.master_siswa.find((x) => x.id_siswa === c.id_siswa) : null;
          return (
            <div key={idx} className="p-4 border border-slate-200 rounded-lg flex items-start gap-3">
              <MessageSquare className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
              <div className="flex-1 text-xs">
                <div className="flex items-center justify-between text-slate-500 mb-1">
                  <span className="font-semibold text-slate-900">{s ? s.nama : 'Seluruh Siswa Kelas'}</span>
                  <span className="tabular-nums">{c.tgl}</span>
                </div>
                <p className="text-slate-700 text-sm">{c.text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
