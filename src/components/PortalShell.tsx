import React, { useState } from 'react';
import {
  LayoutDashboard,
  Database,
  CalendarCheck,
  BookOpen,
  FlaskConical,
  Users,
  School,
  Trophy,
  UserCheck,
  Calendar,
  FileText,
  ClipboardList,
  GraduationCap,
  Clock,
  DoorOpen,
  IdCard,
  FolderOpen,
  KeyRound,
  Megaphone,
  Printer,
  Activity,
  BarChart3,
  BookMarked,
  Settings,
  UserCog,
  HardDrive,
  LogOut,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  User,
  Shield,
  Scale,
  CheckSquare,
  HeartPulse,
  Award,
  Layers,
} from 'lucide-react';
import type { AuthSession, GarudaDatabase } from '../types/garuda';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  cbtOnly?: boolean;
  waliOnly?: boolean;
  children?: Array<{ id: string; label: string; icon: React.ReactNode; cbtOnly?: boolean }>;
}

export interface NavSection {
  header: string;
  cbtOnly?: boolean;
  waliOnly?: boolean;
  items: NavItem[];
}

interface PortalShellProps {
  session: AuthSession;
  db: GarudaDatabase;
  activeRoute: string;
  onNavigate: (route: string) => void;
  onLogout: () => void;
  cbtMode: boolean;
  onToggleCbtMode: () => void;
  children: React.ReactNode;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  session,
  db,
  activeRoute,
  onNavigate,
  onLogout,
  cbtMode,
  onToggleCbtMode,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    'data-umum': true,
    'data-ujian': true,
    'pelaksanaan-ujian': true,
  });

  const activeTp = db.master_tp.find((t) => t.active === 1);
  const activeSmt = db.master_smt.find((s) => s.active === 1);
  const isWali = session.role === 'guru' && session.guru?.jabatan?.id_jabatan === 4;

  const toggleGroup = (id: string) => {
    setOpenMenus((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const adminSections: NavSection[] = [
    {
      header: 'HOME',
      cbtOnly: true,
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" />, cbtOnly: true },
        {
          id: 'data-umum',
          label: 'Data Umum',
          icon: <Database className="w-4 h-4" />,
          cbtOnly: true,
          children: [
            { id: 'datatahun', label: 'Tahun Pelajaran', icon: <CalendarCheck className="w-3.5 h-3.5" /> },
            { id: 'datamapel', label: 'Mata Pelajaran', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'datajurusan', label: 'Jurusan', icon: <FlaskConical className="w-3.5 h-3.5" /> },
            { id: 'datasiswa', label: 'Siswa', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'datakelas', label: 'Kelas / Rombel', icon: <School className="w-3.5 h-3.5" /> },
            { id: 'dataekstra', label: 'Ekstrakurikuler', icon: <Trophy className="w-3.5 h-3.5" /> },
            { id: 'dataguru', label: 'Guru', icon: <UserCheck className="w-3.5 h-3.5" /> },
          ],
        },
        {
          id: 'data-elearning',
          label: 'Data E-Learning',
          icon: <BookMarked className="w-4 h-4" />,
          cbtOnly: false,
          children: [
            { id: 'kelasjadwal', label: 'Jadwal Pelajaran', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'kelasmateri/materi', label: 'Materi', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'kelasmateri/tugas', label: 'Tugas', icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'kelasmaterijadwal', label: 'Jadwal Materi/Tugas', icon: <Calendar className="w-3.5 h-3.5" /> },
          ],
        },
        {
          id: 'data-ujian',
          label: 'Data Ujian',
          icon: <GraduationCap className="w-4 h-4" />,
          cbtOnly: true,
          children: [
            { id: 'cbtjenis', label: 'Jenis Ujian', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'cbtsesi', label: 'Sesi', icon: <Clock className="w-3.5 h-3.5" /> },
            { id: 'cbtruang', label: 'Ruang', icon: <DoorOpen className="w-3.5 h-3.5" /> },
            { id: 'cbtsesisiswa', label: 'Atur Ruang/Sesi', icon: <UserCheck className="w-3.5 h-3.5" /> },
            { id: 'cbtnomorpeserta', label: 'Nomor Peserta', icon: <IdCard className="w-3.5 h-3.5" /> },
            { id: 'cbtbanksoal', label: 'Bank Soal', icon: <FolderOpen className="w-3.5 h-3.5" /> },
            { id: 'cbtjadwal', label: 'Jadwal & Alokasi', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'cbtpengawas', label: 'Atur Pengawas', icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'cbttoken', label: 'Token', icon: <KeyRound className="w-3.5 h-3.5" /> },
          ],
        },
        { id: 'pengumuman', label: 'Pengumuman', icon: <Megaphone className="w-4 h-4" />, cbtOnly: true },
      ],
    },
    {
      header: 'PELAKSANAAN',
      cbtOnly: true,
      items: [
        {
          id: 'hasil-elearning',
          label: 'Hasil E-Learning',
          icon: <ClipboardList className="w-4 h-4" />,
          cbtOnly: false,
          children: [
            { id: 'kelasstatus', label: 'Nilai Harian', icon: <CheckSquare className="w-3.5 h-3.5" /> },
            { id: 'kelasabsensiharian', label: 'Kehadiran Harian', icon: <UserCheck className="w-3.5 h-3.5" /> },
            { id: 'kelasabsensibulanan', label: 'Kehadiran Bulanan', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'kelasnilai', label: 'Rekap Nilai', icon: <Trophy className="w-3.5 h-3.5" /> },
          ],
        },
        {
          id: 'pelaksanaan-ujian',
          label: 'Pelaksanaan Ujian',
          icon: <Activity className="w-4 h-4" />,
          cbtOnly: true,
          children: [
            { id: 'cbtcetak', label: 'Cetak & Kop', icon: <Printer className="w-3.5 h-3.5" /> },
            { id: 'cbtstatus', label: 'Status Siswa', icon: <Activity className="w-3.5 h-3.5" /> },
            { id: 'cbtnilai', label: 'Hasil & Koreksi', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'cbtanalisis', label: 'Analisis Soal', icon: <BarChart3 className="w-3.5 h-3.5" /> },
            { id: 'cbtrekap', label: 'Rekap Nilai Ujian', icon: <Trophy className="w-3.5 h-3.5" /> },
          ],
        },
      ],
    },
    {
      header: 'RAPOR & ARSIP',
      cbtOnly: false,
      items: [
        { id: 'rapor', label: 'Setting Rapor', icon: <BookOpen className="w-4 h-4" />, cbtOnly: true },
        { id: 'bukurapor', label: 'Kumpulan Nilai & Buku Induk', icon: <BookMarked className="w-4 h-4" />, cbtOnly: false },
        { id: 'dataalumni', label: 'Alumni', icon: <Users className="w-4 h-4" />, cbtOnly: false },
      ],
    },
    {
      header: 'PENGATURAN',
      cbtOnly: true,
      items: [
        { id: 'settings', label: 'Profile Sekolah', icon: <Settings className="w-4 h-4" />, cbtOnly: true },
        {
          id: 'user-mgmt',
          label: 'User Management',
          icon: <UserCog className="w-4 h-4" />,
          cbtOnly: true,
          children: [
            { id: 'useradmin', label: 'Administrator', icon: <Shield className="w-3.5 h-3.5" /> },
            { id: 'userguru', label: 'Guru', icon: <UserCheck className="w-3.5 h-3.5" /> },
            { id: 'usersiswa', label: 'Siswa', icon: <Users className="w-3.5 h-3.5" /> },
          ],
        },
        { id: 'dbmanager', label: 'Database & SQL Master', icon: <HardDrive className="w-4 h-4" />, cbtOnly: true },
      ],
    },
  ];

  const guruSections: NavSection[] = [
    {
      header: 'HOME',
      cbtOnly: true,
      items: [
        { id: 'dashboard', label: 'Beranda', icon: <LayoutDashboard className="w-4 h-4" />, cbtOnly: true },
        { id: 'guruview', label: 'Profil Guru', icon: <User className="w-4 h-4" />, cbtOnly: true },
        { id: 'pengumuman', label: 'Pengumuman', icon: <Megaphone className="w-4 h-4" />, cbtOnly: true },
        {
          id: 'wali-kelas',
          label: 'Wali Kelas',
          icon: <Users className="w-4 h-4" />,
          cbtOnly: true,
          waliOnly: true,
          children: [
            { id: 'walisiswa', label: 'Siswa Kelas', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'walistruktur', label: 'Struktur Organisasi', icon: <Layers className="w-3.5 h-3.5" /> },
            { id: 'walicatatan', label: 'Catatan Wali', icon: <FileText className="w-3.5 h-3.5" /> },
          ],
        },
        {
          id: 'guru-elearning',
          label: 'E-Learning',
          icon: <BookMarked className="w-4 h-4" />,
          cbtOnly: false,
          children: [
            { id: 'kelasjadwal', label: 'Jadwal Pelajaran', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'kelasmateri/materi', label: 'Materi', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'kelasmateri/tugas', label: 'Tugas', icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'kelasmaterijadwal', label: 'Jadwal Materi/Tugas', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'kelasstatus', label: 'Nilai Harian', icon: <CheckSquare className="w-3.5 h-3.5" /> },
            { id: 'kelasabsensiharian', label: 'Kehadiran Harian', icon: <UserCheck className="w-3.5 h-3.5" /> },
            { id: 'kelasabsensibulanan', label: 'Kehadiran Bulanan', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'kelasnilai', label: 'Rekap Nilai', icon: <Trophy className="w-3.5 h-3.5" /> },
            { id: 'kelascatatan', label: 'Catatan Guru', icon: <FileText className="w-3.5 h-3.5" /> },
          ],
        },
        {
          id: 'guru-ujian',
          label: 'Ulangan / Ujian',
          icon: <GraduationCap className="w-4 h-4" />,
          cbtOnly: true,
          children: [
            { id: 'cbtbanksoal', label: 'Bank Soal', icon: <FolderOpen className="w-3.5 h-3.5" /> },
            { id: 'cbtjadwal', label: 'Jadwal Ujian', icon: <Calendar className="w-3.5 h-3.5" /> },
            { id: 'cbtcetak', label: 'Cetak & Kop', icon: <Printer className="w-3.5 h-3.5" /> },
            { id: 'cbtstatus', label: 'Status Siswa', icon: <Activity className="w-3.5 h-3.5" /> },
            { id: 'cbtnilai', label: 'Hasil & Koreksi', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'cbtanalisis', label: 'Analisis Soal', icon: <BarChart3 className="w-3.5 h-3.5" /> },
            { id: 'cbtrekap', label: 'Rekap Nilai', icon: <Trophy className="w-3.5 h-3.5" /> },
          ],
        },
      ],
    },
    {
      header: 'PENILAIAN RAPOR',
      cbtOnly: false,
      items: [
        { id: 'rapor/raporkkm', label: 'KKM dan Bobot', icon: <Scale className="w-4 h-4" /> },
        { id: 'rapor/raporkikd', label: 'Indikator KI/KD', icon: <BookOpen className="w-4 h-4" /> },
        { id: 'rapor/rapornilai', label: 'Input Nilai Mapel', icon: <CheckSquare className="w-4 h-4" /> },
        {
          id: 'input-wali',
          label: 'Input Wali Kelas',
          icon: <UserCheck className="w-4 h-4" />,
          waliOnly: true,
          children: [
            { id: 'rapor/raporsikap', label: 'Sikap Spiritual & Sosial', icon: <HeartPulse className="w-3.5 h-3.5" /> },
            { id: 'rapor/raporprestasi', label: 'Prestasi & Fisik', icon: <Award className="w-3.5 h-3.5" /> },
            { id: 'rapor/raporcatatan', label: 'Kehadiran, Catatan & Kenaikan', icon: <FileText className="w-3.5 h-3.5" /> },
          ],
        },
      ],
    },
    {
      header: 'CETAK & ARSIP',
      cbtOnly: false,
      waliOnly: true,
      items: [
        { id: 'rapor/cetak', label: 'Cetak Rapor, Ledger & DKN', icon: <Printer className="w-4 h-4" /> },
        { id: 'bukurapor', label: 'Arsip Rapor', icon: <BookMarked className="w-4 h-4" /> },
      ],
    },
  ];

  const siswaSections: NavSection[] = [
    {
      header: 'PORTAL SISWA',
      cbtOnly: true,
      items: [
        { id: 'dashboard', label: 'Beranda', icon: <LayoutDashboard className="w-4 h-4" />, cbtOnly: true },
        { id: 'siswa/cbt', label: 'Ujian CBT', icon: <GraduationCap className="w-4 h-4" />, cbtOnly: true },
        { id: 'siswa/jadwal', label: 'Jadwal Pelajaran', icon: <Calendar className="w-4 h-4" />, cbtOnly: false },
        { id: 'siswa/materi', label: 'Materi Belajar', icon: <BookOpen className="w-4 h-4" />, cbtOnly: false },
        { id: 'siswa/tugas', label: 'Tugas', icon: <ClipboardList className="w-4 h-4" />, cbtOnly: false },
        { id: 'siswa/nilai', label: 'Nilai & Hasil', icon: <Trophy className="w-4 h-4" />, cbtOnly: true },
        { id: 'siswa/absensi', label: 'Kehadiran', icon: <UserCheck className="w-4 h-4" />, cbtOnly: false },
        { id: 'siswa/catatan', label: 'Catatan Guru & Wali', icon: <Megaphone className="w-4 h-4" />, cbtOnly: false },
      ],
    },
  ];

  const sections =
    session.role === 'admin' ? adminSections : session.role === 'guru' ? guruSections : siswaSections;

  const routeLabel = (() => {
    for (const sec of sections) {
      for (const item of sec.items) {
        if (item.id === activeRoute) return item.label;
        if (item.children) {
          const sub = item.children.find((c) => c.id === activeRoute);
          if (sub) return `${item.label} / ${sub.label}`;
        }
      }
    }
    return 'Dashboard';
  })();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[264px] shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src={db.setting.logo_kiri || '/garuda/img/garuda.svg'}
              alt="Logo"
              className="w-7 h-7 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="font-display font-bold text-base text-slate-900 whitespace-nowrap">
              {db.setting.nama_aplikasi || 'GarudaCBT'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Info */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
          <img
            src={session.profile.foto || '/garuda/profiles/user.jpg'}
            alt={session.profile.nama_lengkap}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 bg-slate-100"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {session.profile.nama_lengkap}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {session.role === 'siswa'
                ? `${session.siswa?.nama_kelas || '-'} · ${session.siswa?.nis || ''}`
                : session.profile.jabatan}
            </div>
          </div>
        </div>

        {/* Menu List */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {sections.map((sec) => {
            if (cbtMode && sec.cbtOnly === false) return null;
            if (sec.waliOnly && !isWali && session.role === 'guru') return null;

            return (
              <div key={sec.header}>
                <div className="px-2.5 mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">
                  {sec.header}
                </div>
                <div className="space-y-0.5">
                  {sec.items.map((item) => {
                    if (cbtMode && item.cbtOnly === false) return null;
                    if (item.waliOnly && !isWali && session.role === 'guru') return null;

                    if (item.children) {
                      const isChildActive = item.children.some((c) => c.id === activeRoute);
                      const isOpen = openMenus[item.id] ?? isChildActive;
                      return (
                        <div key={item.id}>
                          <button
                            type="button"
                            onClick={() => toggleGroup(item.id)}
                            className={`w-full flex items-center justify-between px-2.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                              isChildActive
                                ? 'bg-teal-50 text-teal-800'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 whitespace-nowrap">
                              {item.icon}
                              <span>{item.label}</span>
                            </span>
                            {isOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </button>
                          {isOpen && (
                            <div className="mt-0.5 ml-3 pl-3 border-l border-slate-200 space-y-0.5">
                              {item.children.map((sub) => {
                                const active = activeRoute === sub.id;
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => {
                                      onNavigate(sub.id);
                                      setSidebarOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                      active
                                        ? 'bg-teal-700 text-white font-medium'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                  >
                                    {sub.icon}
                                    <span className="truncate">{sub.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    }

                    const active = activeRoute === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigate(item.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-teal-700 text-white'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          {session.role !== 'siswa' && (
            <button
              type="button"
              onClick={onToggleCbtMode}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 flex items-center justify-between cursor-pointer"
            >
              <span>Mode Tampilan</span>
              <span className="font-mono text-[11px] font-semibold text-teal-700">
                {cbtMode ? 'CBT Only' : 'Lengkap'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between gap-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md"
              aria-label="Buka menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-display font-semibold text-slate-900 truncate">
              {routeLabel}
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-xs text-slate-600">
            <span className="hidden sm:inline whitespace-nowrap tabular-nums">
              TP {activeTp?.tahun || '-'} · Smt {activeSmt?.smt || '-'}
            </span>
            <span className="hidden md:inline text-slate-300" aria-hidden="true">|</span>
            <span className="hidden md:inline font-medium text-slate-800 whitespace-nowrap">
              {db.setting.sekolah}
            </span>
          </div>
        </header>

        {/* Running Text Ticker (from database running_text) */}
        {db.running_text.length > 0 && db.running_text[0].text && (
          <div className="bg-teal-900 text-teal-50 text-xs py-1.5 px-6 border-b border-teal-800 overflow-hidden no-print">
            <div className="max-w-7xl mx-auto truncate">
              {db.running_text.map((r) => r.text).join(' · ')}
            </div>
          </div>
        )}

        <main className="flex-1 p-6 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
