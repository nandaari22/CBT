import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, User, GraduationCap, BookOpen } from 'lucide-react';
import type { AuthSession, MasterSmt, MasterTp, SchoolSetting } from '../types/garuda';
import { apiFetch, setAuthToken } from '../lib/api';

interface LoginViewProps {
  setting: SchoolSetting | null;
  tpActive?: MasterTp;
  smtActive?: MasterSmt;
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ setting, tpActive, smtActive, onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submitLogin(u: string, p: string) {
    setError('');
    setLoading(true);
    try {
      const session = await apiFetch<AuthSession>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: u, password: p }),
      });
      setAuthToken(session.token);
      onLoginSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLogin(username, password);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <img
              src={setting?.logo_kiri || '/garuda/img/garuda.svg'}
              alt="Logo GarudaCBT"
              className="w-8 h-8 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              {setting?.nama_aplikasi || 'GarudaCBT'}
            </span>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-2 whitespace-nowrap shrink-0">
            <span>{setting?.sekolah || 'SMP-SMA Garuda Nusantara'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              TP {tpActive?.tahun || '2022/2023'} · Semester {smtActive?.smt || 'Ganjil'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-teal-700 mb-2">
                Sistem Informasi Sekolah Terpadu · v{setting?.versi || '1.5.3'}
              </p>
              <h1 className="font-display text-3xl font-bold text-slate-900 tracking-tight mb-3 text-balance">
                Ujian Berbasis Komputer, E-Learning, dan Rapor Akademik
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Platform lengkap untuk pengelolaan data induk sekolah, pembelajaran daring, pelaksanaan ujian CBT dengan 5 tipe soal AKM, koreksi otomatis dan esai, analisis butir soal, hingga pencetakan rapor semester dan buku induk alumni.
              </p>
            </div>

            <div className="my-8 flex items-center justify-center bg-slate-50 border border-slate-200/80 rounded-lg p-6">
              <img
                src="/garuda/img/hero-img.png"
                alt="Ilustrasi GarudaCBT"
                className="max-h-56 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs">
              <div>
                <div className="font-semibold text-slate-900">5 Tipe Soal AKM</div>
                <div className="text-slate-500 mt-0.5">PG, Kompleks, Jodoh, Isian, Esai</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900">Portal 3 Peran</div>
                <div className="text-slate-500 mt-0.5">Admin, Guru/Wali, Siswa</div>
              </div>
              <div>
                <div className="font-semibold text-slate-900">E-Rapor &amp; Arsip</div>
                <div className="text-slate-500 mt-0.5">PTS, PAS, Ledger, DKN, Alumni</div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <img
                  src={setting?.logo_kanan || '/garuda/img/garuda_circle.png'}
                  alt="Emblem Sekolah"
                  className="w-11 h-11 rounded-lg object-contain border border-slate-200 p-1"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">Masuk Akun</h2>
                  <p className="text-xs text-slate-500">Gunakan username dan kata sandi Anda</p>
                </div>
              </div>

              {error && (
                <div className="mb-4 px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Username atau Email</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="admin / guru1 / siswa1"
                      required
                      className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      required
                      className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                      aria-label="Tampilkan password"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'Memproses...' : 'Masuk ke Portal'}</span>
                </button>
              </form>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200">
              <div className="text-xs font-medium text-slate-700 mb-3">Akses Cepat Demo (Klik untuk Masuk)</div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitLogin('admin', 'admin123')}
                  className="flex items-center justify-between px-3 py-2 text-left border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Administrator</div>
                      <div className="text-[11px] text-slate-500 font-mono">admin · admin123</div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-teal-700">Masuk</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitLogin('guru1', 'guru123')}
                  className="flex items-center justify-between px-3 py-2 text-left border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Guru &amp; Wali Kelas (Budi Santoso)</div>
                      <div className="text-[11px] text-slate-500 font-mono">guru1 · guru123</div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-teal-700">Masuk</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => submitLogin('siswa1', 'siswa123')}
                  className="flex items-center justify-between px-3 py-2 text-left border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <GraduationCap className="w-4 h-4 text-teal-700 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">Siswa (Ahmad Rizky · VII-A)</div>
                      <div className="text-[11px] text-slate-500 font-mono">siswa1 · siswa123</div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-teal-700">Masuk</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <span>GarudaCBT · MIT License</span>
          <span>{setting?.alamat || 'Jl. Pendidikan Raya No. 45'} · {setting?.kota || 'Bogor'}</span>
        </div>
      </footer>
    </div>
  );
};
