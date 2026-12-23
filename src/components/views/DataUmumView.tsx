import React, { useState } from 'react';
import { Plus, Trash2, Edit2, Download, Upload, Check, Search } from 'lucide-react';
import type { GarudaDatabase, MasterGuru, MasterKelas, MasterMapel, MasterSiswa } from '../../types/garuda';
import { apiFetch, exportRowsToExcel, parseExcelFile } from '../../lib/api';

interface DataUmumViewProps {
  route: string;
  db: GarudaDatabase;
  onRefresh: () => Promise<void>;
}

export const DataUmumView: React.FC<DataUmumViewProps> = ({ route, db, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Form states
  const [tpTahun, setTpTahun] = useState('');
  const [mapelForm, setMapelForm] = useState<Partial<MasterMapel>>({
    nama_mapel: '', kode: '', kelompok: 'A', jenjang: 1, urutan: 1, status: 1,
  });
  const [jurForm, setJurForm] = useState<{ id_jurusan?: number; nama_jurusan: string; kode_jurusan: string }>({
    nama_jurusan: '', kode_jurusan: '',
  });
  const [ekstraForm, setEkstraForm] = useState<{ id_ekstra?: number; nama_ekstra: string; kode_ekstra: string }>({
    nama_ekstra: '', kode_ekstra: '',
  });
  const [siswaModal, setSiswaModal] = useState<Partial<MasterSiswa> & { id_kelas?: number } | null>(null);
  const [kelasModal, setKelasModal] = useState<Partial<MasterKelas> | null>(null);
  const [guruModal, setGuruModal] = useState<(Partial<MasterGuru> & { id_jabatan?: number; id_kelas_wali?: number }) | null>(null);

  const activeTp = db.master_tp.find((t) => t.active === 1)?.id_tp ?? 3;
  const activeSmt = db.master_smt.find((s) => s.active === 1)?.id_smt ?? 1;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  // --- TAHUN PELAJARAN & SEMESTER ---
  if (route === 'datatahun') {
    return (
      <div className="space-y-6">
        {statusMsg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{statusMsg}</div>}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Tahun Pelajaran</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!tpTahun.trim()) return;
                await apiFetch('/api/tp', { method: 'POST', body: JSON.stringify({ tahun: tpTahun.trim(), active: 0 }) });
                setTpTahun('');
                await onRefresh();
                notify('Tahun pelajaran berhasil ditambahkan.');
              }}
              className="flex gap-2 mb-4"
            >
              <input
                type="text"
                value={tpTahun}
                onChange={(e) => setTpTahun(e.target.value)}
                placeholder="Contoh: 2024/2025"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer">
                <Plus className="w-4 h-4" /> Tambah
              </button>
            </form>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 font-medium">Tahun</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.master_tp.map((tp) => (
                  <tr key={tp.id_tp}>
                    <td className="py-2.5 font-mono text-xs font-medium text-slate-900 tabular-nums">{tp.tahun}</td>
                    <td className="py-2.5 text-xs">
                      {tp.active === 1 ? (
                        <span className="text-teal-700 font-semibold">Aktif</span>
                      ) : (
                        <span className="text-slate-400">Non-aktif</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      {tp.active !== 1 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/tp/activate/${tp.id_tp}`, { method: 'POST' });
                            await onRefresh();
                            notify(`Tahun pelajaran ${tp.tahun} diaktifkan.`);
                          }}
                          className="px-2.5 py-1 text-xs border border-teal-300 text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                        >
                          Aktifkan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/tp/${tp.id_tp}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Semester</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 font-medium">Semester</th>
                  <th className="py-2 font-medium">Keterangan</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.master_smt.map((s) => (
                  <tr key={s.id_smt}>
                    <td className="py-3 font-medium text-slate-900">{s.smt}</td>
                    <td className="py-3 text-slate-600">{s.nama_smt}</td>
                    <td className="py-3 text-xs">
                      {s.active === 1 ? <span className="text-teal-700 font-semibold">Aktif</span> : <span className="text-slate-400">Non-aktif</span>}
                    </td>
                    <td className="py-3 text-right">
                      {s.active !== 1 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/smt/activate/${s.id_smt}`, { method: 'POST' });
                            await onRefresh();
                            notify(`Semester ${s.smt} diaktifkan.`);
                          }}
                          className="px-2.5 py-1 text-xs border border-teal-300 text-teal-700 hover:bg-teal-50 rounded cursor-pointer"
                        >
                          Aktifkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    );
  }

  // --- MATA PELAJARAN ---
  if (route === 'datamapel') {
    const filtered = db.master_mapel.filter(
      (m) =>
        m.nama_mapel.toLowerCase().includes(search.toLowerCase()) ||
        m.kode.toLowerCase().includes(search.toLowerCase())
    );
    return (
      <div className="space-y-6">
        {statusMsg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{statusMsg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Master Mata Pelajaran ({db.master_mapel.length})</h2>
              <p className="text-xs text-slate-500">Data bawaan master.sql beserta kelompok A, B, C, MULOK, dan PAI</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/garuda/format/format_mapel.xlsx"
                download
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Format Excel
              </a>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    'master_mapel.xlsx',
                    'Mapel',
                    db.master_mapel.map((m) => ({ ID: m.id_mapel, Kode: m.kode, Nama: m.nama_mapel, Kelompok: m.kelompok, Status: m.status ? 'Aktif' : 'Non-aktif' }))
                  )
                }
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mapelForm.nama_mapel || !mapelForm.kode) return;
              await apiFetch('/api/mapel', { method: 'POST', body: JSON.stringify(mapelForm) });
              setMapelForm({ nama_mapel: '', kode: '', kelompok: 'A', jenjang: 1, urutan: 1, status: 1 });
              await onRefresh();
              notify('Mata pelajaran disimpan.');
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2 mb-5 p-3 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <input
              type="text"
              placeholder="Nama Mata Pelajaran"
              value={mapelForm.nama_mapel || ''}
              onChange={(e) => setMapelForm({ ...mapelForm, nama_mapel: e.target.value })}
              className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              required
            />
            <input
              type="text"
              placeholder="Kode (mis. MTK)"
              value={mapelForm.kode || ''}
              onChange={(e) => setMapelForm({ ...mapelForm, kode: e.target.value.toUpperCase() })}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              required
            />
            <select
              value={mapelForm.kelompok || 'A'}
              onChange={(e) => setMapelForm({ ...mapelForm, kelompok: e.target.value })}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              {db.master_kelompok_mapel.map((km) => (
                <option key={km.id_kel_mapel} value={km.kode_kel_mapel}>
                  {km.nama_kel_mapel}
                </option>
              ))}
            </select>
            <button type="submit" className="px-3 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-md cursor-pointer">
              {mapelForm.id_mapel ? 'Simpan Perubahan' : 'Tambah Mapel'}
            </button>
          </form>

          <div className="mb-3 relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari mapel atau kode..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2 pr-3 font-medium">No</th>
                  <th className="py-2 pr-3 font-medium">Kode</th>
                  <th className="py-2 pr-3 font-medium">Nama Mata Pelajaran</th>
                  <th className="py-2 pr-3 font-medium">Kelompok</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m, idx) => (
                  <tr key={m.id_mapel} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 text-xs text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2 pr-3 font-mono text-xs font-semibold text-slate-900">{m.kode}</td>
                    <td className="py-2 pr-3 text-xs text-slate-800">{m.nama_mapel}</td>
                    <td className="py-2 pr-3 text-xs text-slate-600">{m.kelompok}</td>
                    <td className="py-2 pr-3 text-xs">
                      <span className={m.status === 1 ? 'text-teal-700 font-medium' : 'text-slate-400'}>
                        {m.status === 1 ? 'Aktif' : 'Non-aktif'}
                      </span>
                    </td>
                    <td className="py-2 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => setMapelForm(m)}
                        className="p-1 text-slate-600 hover:text-teal-700 rounded cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/mapel/${m.id_mapel}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // --- JURUSAN ---
  if (route === 'datajurusan') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">Data Jurusan / Peminatan</h2>
          <a href="/garuda/format/format_jurusan.xlsx" download className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Format Excel
          </a>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/jurusan', { method: 'POST', body: JSON.stringify(jurForm) });
            setJurForm({ nama_jurusan: '', kode_jurusan: '' });
            await onRefresh();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Nama Jurusan (mis. TKJ / MIPA)"
            value={jurForm.nama_jurusan}
            onChange={(e) => setJurForm({ ...jurForm, nama_jurusan: e.target.value })}
            required
            className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Kode Jurusan"
            value={jurForm.kode_jurusan}
            onChange={(e) => setJurForm({ ...jurForm, kode_jurusan: e.target.value.toUpperCase() })}
            required
            className="w-40 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
            {jurForm.id_jurusan !== undefined ? 'Update' : 'Tambah Jurusan'}
          </button>
        </form>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Nama Jurusan</th>
              <th className="py-2 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.master_jurusan.map((j) => (
              <tr key={j.id_jurusan}>
                <td className="py-2.5 font-mono text-xs font-semibold text-slate-900">{j.kode_jurusan}</td>
                <td className="py-2.5 text-xs text-slate-800">{j.nama_jurusan}</td>
                <td className="py-2.5 text-right space-x-1">
                  <button type="button" onClick={() => setJurForm(j)} className="p-1 text-slate-600 hover:text-teal-700 cursor-pointer">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {j.deletable === 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/jurusan/${j.id_jurusan}`, { method: 'DELETE' });
                        await onRefresh();
                      }}
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // --- EKSTRAKURIKULER ---
  if (route === 'dataekstra') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">Data Ekstrakurikuler</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/ekstra', { method: 'POST', body: JSON.stringify(ekstraForm) });
            setEkstraForm({ nama_ekstra: '', kode_ekstra: '' });
            await onRefresh();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Nama Ekstrakurikuler"
            value={ekstraForm.nama_ekstra}
            onChange={(e) => setEkstraForm({ ...ekstraForm, nama_ekstra: e.target.value })}
            required
            className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Kode (mis. PRAM)"
            value={ekstraForm.kode_ekstra}
            onChange={(e) => setEkstraForm({ ...ekstraForm, kode_ekstra: e.target.value.toUpperCase() })}
            required
            className="w-40 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">
            Simpan
          </button>
        </form>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
              <th className="py-2 font-medium">Kode</th>
              <th className="py-2 font-medium">Nama Ekstrakurikuler</th>
              <th className="py-2 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.master_ekstra.map((ek) => (
              <tr key={ek.id_ekstra}>
                <td className="py-2.5 font-mono text-xs font-semibold text-slate-900">{ek.kode_ekstra}</td>
                <td className="py-2.5 text-xs text-slate-800">{ek.nama_ekstra}</td>
                <td className="py-2.5 text-right space-x-1">
                  <button type="button" onClick={() => setEkstraForm(ek)} className="p-1 text-slate-600 hover:text-teal-700 cursor-pointer">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/ekstra/${ek.id_ekstra}`, { method: 'DELETE' });
                      await onRefresh();
                    }}
                    className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // --- SISWA ---
  if (route === 'datasiswa') {
    const filtered = db.master_siswa.filter(
      (s) =>
        s.nama.toLowerCase().includes(search.toLowerCase()) ||
        s.nis.includes(search) ||
        s.nisn.includes(search)
    );
    return (
      <div className="space-y-4">
        {statusMsg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{statusMsg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Data Induk Siswa ({db.master_siswa.length})</h2>
              <p className="text-xs text-slate-500">Kelola data peserta didik, penempatan kelas, dan impor/ekspor Excel</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a href="/garuda/format/format_siswa.xlsx" download className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> Template Excel
              </a>
              <label className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Import Excel
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const rows = await parseExcelFile(f);
                    const normalized = rows.map((r) => ({
                      nama: r.nama || r.NAMA || r['Nama Siswa'] || '',
                      nis: r.nis || r.NIS || '',
                      nisn: r.nisn || r.NISN || '',
                      jenis_kelamin: r.jenis_kelamin || r.JK || r.L_P || 'L',
                      username: r.username || r.USERNAME || '',
                      agama: r.agama || r.AGAMA || 'Islam',
                    }));
                    const res = await apiFetch<{ imported: number }>('/api/siswa/bulk-import', {
                      method: 'POST',
                      body: JSON.stringify({ rows: normalized }),
                    });
                    await onRefresh();
                    notify(`${res.imported} siswa berhasil diimpor.`);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    'data_siswa_garudacbt.xlsx',
                    'Siswa',
                    db.master_siswa.map((s) => {
                      const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp);
                      const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
                      return { NIS: s.nis, NISN: s.nisn, Nama: s.nama, JK: s.jenis_kelamin, Kelas: kls?.nama_kelas || '-', Username: s.username, Agama: s.agama };
                    })
                  )
                }
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={() => setSiswaModal({ nama: '', nis: '', nisn: '', jenis_kelamin: 'L', agama: 'Islam', id_kelas: db.master_kelas[0]?.id_kelas })}
                className="px-3.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Siswa
              </button>
            </div>
          </div>

          <div className="mb-4 relative max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIS, atau NISN..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2.5 pr-3 font-medium">NIS / NISN</th>
                  <th className="py-2.5 pr-3 font-medium">Nama Lengkap</th>
                  <th className="py-2.5 pr-3 font-medium">L/P</th>
                  <th className="py-2.5 pr-3 font-medium">Kelas</th>
                  <th className="py-2.5 pr-3 font-medium">Username</th>
                  <th className="py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const ks = db.kelas_siswa.find((k) => k.id_siswa === s.id_siswa && k.id_tp === activeTp && k.id_smt === activeSmt);
                  const kls = db.master_kelas.find((c) => c.id_kelas === ks?.id_kelas);
                  return (
                    <tr key={s.id_siswa} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-700 tabular-nums">
                        {s.nis} / {s.nisn}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <img src={s.foto || '/garuda/img/siswa.png'} alt={s.nama} className="w-7 h-7 rounded-full object-cover border border-slate-200" referrerPolicy="no-referrer" />
                          <span className="text-xs font-medium text-slate-900">{s.nama}</span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">{s.jenis_kelamin}</td>
                      <td className="py-2.5 pr-3 text-xs font-medium text-slate-800">{kls?.nama_kelas || 'Belum diatur'}</td>
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">{s.username}</td>
                      <td className="py-2.5 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => setSiswaModal({ ...s, id_kelas: kls?.id_kelas })}
                          className="p-1.5 text-slate-600 hover:text-teal-700 rounded cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/siswa/${s.id_siswa}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {siswaModal && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">
                {siswaModal.id_siswa ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/siswa', { method: 'POST', body: JSON.stringify(siswaModal) });
                  setSiswaModal(null);
                  await onRefresh();
                  notify('Data siswa berhasil disimpan.');
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
                    <input type="text" required value={siswaModal.nis || ''} onChange={(e) => setSiswaModal({ ...siswaModal, nis: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
                    <input type="text" required value={siswaModal.nisn || ''} onChange={(e) => setSiswaModal({ ...siswaModal, nisn: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                  <input type="text" required value={siswaModal.nama || ''} onChange={(e) => setSiswaModal({ ...siswaModal, nama: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin</label>
                    <select value={siswaModal.jenis_kelamin || 'L'} onChange={(e) => setSiswaModal({ ...siswaModal, jenis_kelamin: e.target.value as 'L' | 'P' })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Agama</label>
                    <input type="text" value={siswaModal.agama || 'Islam'} onChange={(e) => setSiswaModal({ ...siswaModal, agama: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                    <select value={siswaModal.id_kelas || ''} onChange={(e) => setSiswaModal({ ...siswaModal, id_kelas: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      <option value="">-- Pilih Kelas --</option>
                      {db.master_kelas.map((k) => (
                        <option key={k.id_kelas} value={k.id_kelas}>{k.nama_kelas}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                    <input type="text" value={siswaModal.username || ''} onChange={(e) => setSiswaModal({ ...siswaModal, username: e.target.value })} placeholder="Otomatis jika kosong" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
                    <input type="text" value={siswaModal.alamat || ''} onChange={(e) => setSiswaModal({ ...siswaModal, alamat: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button type="button" onClick={() => setSiswaModal(null)} className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                  <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan Siswa</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- KELAS / ROMBEL ---
  if (route === 'datakelas') {
    return (
      <div className="space-y-4">
        {statusMsg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{statusMsg}</div>}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Kelas / Rombongan Belajar ({db.master_kelas.length})</h2>
            <button
              type="button"
              onClick={() => setKelasModal({ nama_kelas: '', kode_kelas: '', level_id: 7, jurusan_id: 0, guru_id: db.master_guru[0]?.id_guru || 0, jumlah_siswa: [] })}
              className="px-3.5 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Kelas
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                  <th className="py-2.5 font-medium">Nama Kelas</th>
                  <th className="py-2.5 font-medium">Level</th>
                  <th className="py-2.5 font-medium">Jurusan</th>
                  <th className="py-2.5 font-medium">Wali Kelas</th>
                  <th className="py-2.5 font-medium text-right">Jml Siswa</th>
                  <th className="py-2.5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.master_kelas.map((k) => {
                  const wali = db.master_guru.find((g) => g.id_guru === k.guru_id);
                  const jur = db.master_jurusan.find((j) => j.id_jurusan === k.jurusan_id);
                  const jml = db.kelas_siswa.filter((ks) => ks.id_kelas === k.id_kelas && ks.id_tp === activeTp && ks.id_smt === activeSmt).length;
                  return (
                    <tr key={k.id_kelas} className="hover:bg-slate-50">
                      <td className="py-2.5 text-xs font-semibold text-slate-900">{k.nama_kelas} ({k.kode_kelas})</td>
                      <td className="py-2.5 text-xs text-slate-600 tabular-nums">Tingkat {k.level_id}</td>
                      <td className="py-2.5 text-xs text-slate-600">{jur?.nama_jurusan || 'NON JURUSAN'}</td>
                      <td className="py-2.5 text-xs text-slate-800">{wali?.nama_guru || '-'}</td>
                      <td className="py-2.5 text-xs text-right font-mono tabular-nums">{jml}</td>
                      <td className="py-2.5 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            const anggota = db.kelas_siswa
                              .filter((ks) => ks.id_kelas === k.id_kelas && ks.id_tp === activeTp && ks.id_smt === activeSmt)
                              .map((ks) => ks.id_siswa);
                            setKelasModal({ ...k, jumlah_siswa: anggota });
                          }}
                          className="p-1.5 text-slate-600 hover:text-teal-700 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/kelas/${k.id_kelas}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {kelasModal && (
          <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900">
                {kelasModal.id_kelas ? 'Edit Rombongan Belajar' : 'Tambah Rombongan Belajar'}
              </h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/kelas', { method: 'POST', body: JSON.stringify(kelasModal) });
                  setKelasModal(null);
                  await onRefresh();
                  notify('Data kelas berhasil disimpan.');
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kelas</label>
                    <input type="text" required value={kelasModal.nama_kelas || ''} onChange={(e) => setKelasModal({ ...kelasModal, nama_kelas: e.target.value })} placeholder="mis. VII-A" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kode Kelas</label>
                    <input type="text" required value={kelasModal.kode_kelas || ''} onChange={(e) => setKelasModal({ ...kelasModal, kode_kelas: e.target.value })} placeholder="mis. 7A" className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Level</label>
                    <select value={kelasModal.level_id || 7} onChange={(e) => setKelasModal({ ...kelasModal, level_id: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.level_kelas.map((l) => <option key={l.id_level} value={l.id_level}>Kelas {l.level}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Jurusan</label>
                    <select value={kelasModal.jurusan_id ?? 0} onChange={(e) => setKelasModal({ ...kelasModal, jurusan_id: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      {db.master_jurusan.map((j) => <option key={j.id_jurusan} value={j.id_jurusan}>{j.nama_jurusan}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas</label>
                    <select value={kelasModal.guru_id || 0} onChange={(e) => setKelasModal({ ...kelasModal, guru_id: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                      <option value={0}>-- Pilih --</option>
                      {db.master_guru.map((g) => <option key={g.id_guru} value={g.id_guru}>{g.nama_guru}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Anggota Siswa</label>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1">
                    {db.master_siswa.map((s) => {
                      const checked = (kelasModal.jumlah_siswa || []).includes(s.id_siswa);
                      return (
                        <label key={s.id_siswa} className="flex items-center gap-2 text-xs text-slate-800 px-1.5 py-1 hover:bg-slate-50 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const prev = kelasModal.jumlah_siswa || [];
                              const next = e.target.checked ? [...prev, s.id_siswa] : prev.filter((id) => id !== s.id_siswa);
                              setKelasModal({ ...kelasModal, jumlah_siswa: next });
                            }}
                          />
                          <span className="font-mono text-[11px] text-slate-500">{s.nis}</span>
                          <span>{s.nama}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                  <button type="button" onClick={() => setKelasModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                  <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg cursor-pointer">Simpan Kelas</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- GURU ---
  return (
    <div className="space-y-4">
      {statusMsg && <div className="px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-800 text-xs rounded-lg">{statusMsg}</div>}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Data Guru &amp; Jabatan ({db.master_guru.length})</h2>
            <p className="text-xs text-slate-500">Kelola profil pendidik, wali kelas, dan penugasan mata pelajaran</p>
          </div>
          <div className="flex items-center gap-2">
            <a href="/garuda/format/format_guru.xlsx" download className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Format Excel
            </a>
            <button
              type="button"
              onClick={() => setGuruModal({ nama_guru: '', nip: '', kode_guru: '', username: '', id_jabatan: 5 })}
              className="px-3.5 py-1.5 bg-teal-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Guru
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2.5 pr-3 font-medium">Kode</th>
                <th className="py-2.5 pr-3 font-medium">Nama Guru &amp; NIP</th>
                <th className="py-2.5 pr-3 font-medium">Jabatan</th>
                <th className="py-2.5 pr-3 font-medium">Username</th>
                <th className="py-2.5 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.master_guru.map((g) => {
                const jab = db.jabatan_guru.find((j) => j.id_guru === g.id_guru && j.id_tp === activeTp);
                const level = db.level_guru.find((l) => l.id_level === jab?.id_jabatan);
                const waliKelas = jab?.id_kelas ? db.master_kelas.find((k) => k.id_kelas === jab.id_kelas) : null;
                return (
                  <tr key={g.id_guru} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono text-xs font-semibold text-slate-900">{g.kode_guru}</td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-medium text-slate-900">{g.nama_guru}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">NIP {g.nip || '-'}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-700">
                      {level?.level || 'Guru'}{waliKelas ? ` (${waliKelas.nama_kelas})` : ''}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">{g.username}</td>
                    <td className="py-2.5 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => setGuruModal({ ...g, id_jabatan: jab?.id_jabatan || 5, id_kelas_wali: jab?.id_kelas || 0 })}
                        className="p-1.5 text-slate-600 hover:text-teal-700 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/guru/${g.id_guru}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {guruModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              {guruModal.id_guru ? 'Edit Data Guru' : 'Tambah Guru Baru'}
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/guru', { method: 'POST', body: JSON.stringify(guruModal) });
                setGuruModal(null);
                await onRefresh();
                notify('Data guru berhasil disimpan.');
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Guru (dengan gelar)</label>
                <input type="text" required value={guruModal.nama_guru || ''} onChange={(e) => setGuruModal({ ...guruModal, nama_guru: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIP</label>
                  <input type="text" value={guruModal.nip || ''} onChange={(e) => setGuruModal({ ...guruModal, nip: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kode Guru</label>
                  <input type="text" value={guruModal.kode_guru || ''} onChange={(e) => setGuruModal({ ...guruModal, kode_guru: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                  <select value={guruModal.id_jabatan || 5} onChange={(e) => setGuruModal({ ...guruModal, id_jabatan: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                    {db.level_guru.map((l) => <option key={l.id_level} value={l.id_level}>{l.level}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas (jika Wali Kelas)</label>
                  <select value={guruModal.id_kelas_wali || 0} onChange={(e) => setGuruModal({ ...guruModal, id_kelas_wali: Number(e.target.value) })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg">
                    <option value={0}>Bukan Wali Kelas</option>
                    {db.master_kelas.map((k) => <option key={k.id_kelas} value={k.id_kelas}>{k.nama_kelas}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input type="text" value={guruModal.username || ''} onChange={(e) => setGuruModal({ ...guruModal, username: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input type="email" value={guruModal.email || ''} onChange={(e) => setGuruModal({ ...guruModal, email: e.target.value })} className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setGuruModal(null)} className="px-4 py-2 text-xs border border-slate-200 rounded-lg cursor-pointer">Batal</button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold bg-teal-700 text-white rounded-lg flex items-center gap-1 cursor-pointer">
                  <Check className="w-3.5 h-3.5" /> Simpan Guru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
