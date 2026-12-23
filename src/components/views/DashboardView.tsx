import React from 'react';
import { Users, School, UserCheck, FolderOpen, KeyRound, Calendar, ArrowRight, RefreshCw } from 'lucide-react';
import type { AuthSession, GarudaDatabase } from '../../types/garuda';
import { apiFetch } from '../../lib/api';

interface DashboardViewProps {
  session: AuthSession;
  db: GarudaDatabase;
  onNavigate: (route: string) => void;
  onRefresh: () => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ session, db, onNavigate, onRefresh }) => {
  const activeTp = db.master_tp.find((t) => t.active === 1);
  const activeSmt = db.master_smt.find((s) => s.active === 1);

  const handleRegenerateToken = async () => {
    await apiFetch('/api/cbt/token', {
      method: 'POST',
      body: JSON.stringify({ regenerate: true }),
    });
    await onRefresh();
  };

  // --- SISWA DASHBOARD ---
  if (session.role === 'siswa') {
    const siswa = session.siswa;
    const kbm = db.kelas_jadwal_kbm.find(
      (k) => k.id_kelas === siswa?.id_kelas && k.id_tp === activeTp?.id_tp && k.id_smt === activeSmt?.id_smt
    );
    const todayIdx = new Date().getDay() === 0 ? 7 : new Date().getDay();
    const todayMapel = db.kelas_jadwal_mapel
      .filter((m) => m.id_kelas === siswa?.id_kelas && m.id_hari === (todayIdx > 5 ? 1 : todayIdx))
      .sort((a, b) => a.jam_ke - b.jam_ke);

    const siswaMenu = [
      { title: 'Ujian CBT', route: 'siswa/cbt', icon: '/garuda/app-img/ic_exam.png' },
      { title: 'Jadwal Pelajaran', route: 'siswa/jadwal', icon: '/garuda/app-img/ic_online_class.png' },
      { title: 'Materi Belajar', route: 'siswa/materi', icon: '/garuda/app-img/ic_ebook.png' },
      { title: 'Tugas Sekolah', route: 'siswa/tugas', icon: '/garuda/app-img/ic_clipboard.png' },
      { title: 'Nilai & Hasil', route: 'siswa/nilai', icon: '/garuda/app-img/ic_award.png' },
      { title: 'Kehadiran', route: 'siswa/absensi', icon: '/garuda/app-img/ic_document.png' },
      { title: 'Catatan Guru', route: 'siswa/catatan', icon: '/garuda/app-img/ic_question.png' },
    ];

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={siswa?.foto || '/garuda/img/siswa.png'}
              alt={siswa?.nama}
              className="w-14 h-14 rounded-full object-cover border border-slate-200"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">{siswa?.nama}</h1>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                <span>NIS {siswa?.nis}</span>
                <span aria-hidden="true">·</span>
                <span>Kelas {siswa?.nama_kelas}</span>
                <span aria-hidden="true">·</span>
                <span>No. Peserta {siswa?.nomor_peserta || '-'}</span>
                {siswa?.ruang && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{siswa.ruang.nama_ruang} ({siswa.sesi?.nama_sesi})</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('siswa/cbt')}
            className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Buka Ruang Ujian CBT</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Menu Utama Grid */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Menu Utama Siswa</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {siswaMenu.map((m) => (
              <button
                key={m.route}
                type="button"
                onClick={() => onNavigate(m.route)}
                className="p-4 border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-xl flex flex-col items-center gap-2.5 transition-colors cursor-pointer"
              >
                <img src={m.icon} alt={m.title} className="w-12 h-12 object-contain" referrerPolicy="no-referrer" />
                <span className="text-xs font-medium text-slate-800 text-center">{m.title}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Pengumuman Terbaru</h2>
            <div className="space-y-4">
              {db.post.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada pengumuman.</p>
              ) : (
                db.post.slice(0, 5).map((p) => {
                  const author = db.users_profile.find((u) => u.id_user === p.dari);
                  return (
                    <div key={p.id_post} className="pb-4 border-b border-slate-100 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                        <span className="font-semibold text-slate-800">{author?.nama_lengkap || 'Admin'}</span>
                        <span className="tabular-nums">{p.tanggal}</span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{p.text}</p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900">Jadwal Pelajaran</h2>
              <button
                type="button"
                onClick={() => onNavigate('siswa/jadwal')}
                className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>
            {todayMapel.length === 0 ? (
              <p className="text-sm text-slate-500">Jadwal pelajaran belum diatur untuk kelas Anda.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {todayMapel.map((slot) => {
                  const mapel = db.master_mapel.find((m) => m.id_mapel === slot.id_mapel);
                  return (
                    <div key={slot.id_jadwal} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        Jam ke-{slot.jam_ke} ({kbm?.kbm_jam_mulai || '07:00'})
                      </span>
                      <span className="font-medium text-slate-900">{mapel?.nama_mapel || '-'}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // --- ADMIN & GURU DASHBOARD ---
  const activeJadwal = db.cbt_jadwal.filter((j) => j.status === 1);
  const siswaUjianCount = db.cbt_durasi_siswa.filter((d) => d.status === 1).length;
  const siswaSelesaiCount = db.cbt_durasi_siswa.filter((d) => d.status === 2).length;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate(session.role === 'admin' ? 'datasiswa' : 'walisiswa')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Total Siswa</span>
            <Users className="w-4 h-4 text-teal-700" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {db.master_siswa.length}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {db.master_kelas.length} Rombongan Belajar
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate(session.role === 'admin' ? 'dataguru' : 'guruview')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Tenaga Pendidik</span>
            <UserCheck className="w-4 h-4 text-teal-700" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {db.master_guru.length}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {db.master_mapel.filter((m) => m.status === 1).length} Mapel Aktif
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cbtbanksoal')}
          className="bg-white border border-slate-200 hover:border-teal-600 rounded-xl p-5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Bank Soal &amp; Butir</span>
            <FolderOpen className="w-4 h-4 text-teal-700" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {db.cbt_bank_soal.length}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {db.cbt_soal.length} Total Soal Terdaftar
          </div>
        </button>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Token Ujian Aktif</span>
            <KeyRound className="w-4 h-4 text-teal-700" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xl font-bold tracking-widest text-teal-800 tabular-nums">
              {db.cbt_token.token}
            </span>
            <button
              type="button"
              onClick={handleRegenerateToken}
              className="p-2 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg border border-slate-200 cursor-pointer"
              title="Acak Token Baru"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Diperbarui: {db.cbt_token.updated}
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Jadwal Ujian CBT Berlangsung
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {siswaUjianCount} sedang mengerjakan · {siswaSelesaiCount} selesai
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cbtstatus')}
              className="px-3 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 bg-teal-50 hover:bg-teal-100 rounded-lg cursor-pointer"
            >
              Monitor Status Siswa
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2.5 pr-4 font-medium">Kode Bank</th>
                  <th className="py-2.5 pr-4 font-medium">Mata Pelajaran</th>
                  <th className="py-2.5 pr-4 font-medium">Jenis</th>
                  <th className="py-2.5 pr-4 font-medium">Periode</th>
                  <th className="py-2.5 font-medium text-right">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeJadwal.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                      Belum ada jadwal ujian aktif.
                    </td>
                  </tr>
                ) : (
                  activeJadwal.map((j) => {
                    const bank = db.cbt_bank_soal.find((b) => b.id_bank === j.id_bank);
                    const mapel = db.master_mapel.find((m) => m.id_mapel === bank?.bank_mapel_id);
                    const jenis = db.cbt_jenis.find((jn) => jn.id_jenis === j.id_jenis);
                    return (
                      <tr key={j.id_jadwal} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">
                          {bank?.bank_kode || '-'}
                        </td>
                        <td className="py-3 pr-4 text-slate-800">{mapel?.nama_mapel || '-'}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{jenis?.kode_jenis || '-'}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600 tabular-nums">
                          {j.tgl_mulai} s/d {j.tgl_selesai}
                        </td>
                        <td className="py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {j.durasi_ujian} menit
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Informasi Sekolah</h2>
            <School className="w-4 h-4 text-slate-400" />
          </div>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
              <dt className="text-slate-500">Nama Sekolah</dt>
              <dd className="font-medium text-slate-900 text-right">{db.setting.sekolah}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
              <dt className="text-slate-500">NPSN</dt>
              <dd className="font-mono text-slate-900 tabular-nums">{db.setting.npsn}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
              <dt className="text-slate-500">Kepala Sekolah</dt>
              <dd className="font-medium text-slate-900 text-right">{db.setting.kepsek}</dd>
            </div>
            <div className="flex justify-between gap-4 py-1 border-b border-slate-100">
              <dt className="text-slate-500">Tahun Pelajaran</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {activeTp?.tahun} ({activeSmt?.smt})
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-1">
              <dt className="text-slate-500">Materi &amp; Tugas</dt>
              <dd className="font-medium text-slate-900 tabular-nums">{db.kelas_materi.length} Konten</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Pengumuman & Log Aktivitas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Pengumuman</h2>
            <button
              type="button"
              onClick={() => onNavigate('pengumuman')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              Kelola Pengumuman
            </button>
          </div>
          <div className="space-y-3">
            {db.post.slice(0, 4).map((p) => {
              const author = db.users_profile.find((u) => u.id_user === p.dari);
              return (
                <div key={p.id_post} className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span className="font-semibold text-slate-800">{author?.nama_lengkap || 'Admin'}</span>
                    <span className="tabular-nums">{p.tanggal}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{p.text}</p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Log Aktivitas Terbaru</h2>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="divide-y divide-slate-100">
            {db.log.slice(0, 6).map((l) => (
              <div key={l.id_log} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{l.log_desc}</span>
                  <span className="text-slate-400 ml-2">({l.name_group})</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {l.log_time}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
