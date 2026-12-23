/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import type {
  AuthSession,
  GarudaDatabase,
  MasterSmt,
  MasterTp,
  RunningText,
  SchoolSetting,
} from './types/garuda';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import { LoginView } from './components/LoginView';
import { PortalShell } from './components/PortalShell';
import { DashboardView } from './components/views/DashboardView';
import { DataUmumView } from './components/views/DataUmumView';
import { ELearningView } from './components/views/ELearningView';
import { CbtAdminView } from './components/views/CbtAdminView';
import { SiswaCbtView } from './components/views/SiswaCbtView';
import { RaporView } from './components/views/RaporView';
import { SettingsAdminView } from './components/views/SettingsAdminView';

interface PublicInfo {
  setting: SchoolSetting;
  running_text: RunningText[];
  tp_active?: MasterTp;
  smt_active?: MasterSmt;
}

const DATA_UMUM_ROUTES = new Set([
  'datatahun',
  'datamapel',
  'datajurusan',
  'datasiswa',
  'datakelas',
  'dataekstra',
  'dataguru',
]);

const ELEARNING_ROUTES = new Set([
  'pengumuman',
  'guruview',
  'kelasjadwal',
  'siswa/jadwal',
  'kelasmateri/materi',
  'kelasmateri/tugas',
  'siswa/materi',
  'siswa/tugas',
  'kelasmaterijadwal',
  'kelasstatus',
  'kelasabsensiharian',
  'kelasabsensibulanan',
  'siswa/absensi',
  'kelasnilai',
  'walisiswa',
  'walistruktur',
  'walicatatan',
  'kelascatatan',
  'siswa/catatan',
]);

const CBT_ADMIN_ROUTES = new Set([
  'cbtjenis',
  'cbtsesi',
  'cbtruang',
  'cbtsesisiswa',
  'cbtnomorpeserta',
  'cbtbanksoal',
  'cbtjadwal',
  'cbtalokasi',
  'cbtpengawas',
  'cbttoken',
  'cbtcetak',
  'cbtstatus',
  'cbtnilai',
  'cbtanalisis',
  'cbtrekap',
]);

const SISWA_CBT_ROUTES = new Set(['siswa/cbt', 'siswa/nilai']);

const RAPOR_ROUTES = new Set([
  'rapor',
  'rapor/raporkkm',
  'rapor/raporkikd',
  'rapor/rapornilai',
  'rapor/rapornilaiguru',
  'rapor/raporsikap',
  'rapor/raporprestasi',
  'rapor/raporcatatan',
  'rapor/cetak',
  'bukurapor',
  'dataalumni',
]);

const SETTINGS_ROUTES = new Set([
  'settings',
  'useradmin',
  'userguru',
  'usersiswa',
  'dbmanager',
]);

export default function App() {
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [db, setDb] = useState<GarudaDatabase | null>(null);
  const [activeRoute, setActiveRoute] = useState<string>('dashboard');
  const [cbtMode, setCbtMode] = useState<boolean>(false);
  const [booting, setBooting] = useState<boolean>(true);

  const loadBootstrap = useCallback(async () => {
    const data = await apiFetch<GarudaDatabase>('/api/bootstrap');
    setDb(data);
    const storedMode = localStorage.getItem('garudaCBT.login');
    if (storedMode !== null) {
      setCbtMode(storedMode === '1');
    } else if (data.setting.cbt_only !== undefined) {
      setCbtMode(data.setting.cbt_only === 1);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const pub = await apiFetch<PublicInfo>('/api/public-info');
        if (active) setPublicInfo(pub);

        if (getAuthToken()) {
          const me = await apiFetch<AuthSession>('/api/auth/me');
          if (active) {
            setSession(me);
            await loadBootstrap();
          }
        }
      } catch {
        setAuthToken(null);
      } finally {
        if (active) setBooting(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadBootstrap]);

  const handleLoginSuccess = async (newSession: AuthSession) => {
    setSession(newSession);
    setActiveRoute('dashboard');
    await loadBootstrap();
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setSession(null);
    setDb(null);
    setActiveRoute('dashboard');
  };

  const handleToggleCbtMode = async () => {
    const next = !cbtMode;
    setCbtMode(next);
    localStorage.setItem('garudaCBT.login', next ? '1' : '0');
    if (session?.role === 'admin' && db) {
      try {
        await apiFetch('/api/settings', {
          method: 'POST',
          body: JSON.stringify({ ...db.setting, cbt_only: next ? 1 : 0 }),
        });
        await loadBootstrap();
      } catch {
        // ignore
      }
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img
            src="/garuda/img/garuda.svg"
            alt="GarudaCBT"
            className="w-12 h-12 mx-auto object-contain"
          />
          <div className="text-xs font-medium text-slate-600">Memuat sistem GarudaCBT...</div>
        </div>
      </div>
    );
  }

  if (!session || !db) {
    return (
      <LoginView
        setting={publicInfo?.setting ?? null}
        tpActive={publicInfo?.tp_active}
        smtActive={publicInfo?.smt_active}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  const renderView = () => {
    if (DATA_UMUM_ROUTES.has(activeRoute)) {
      return <DataUmumView route={activeRoute} db={db} onRefresh={loadBootstrap} />;
    }
    if (ELEARNING_ROUTES.has(activeRoute)) {
      return <ELearningView route={activeRoute} session={session} db={db} onRefresh={loadBootstrap} />;
    }
    if (CBT_ADMIN_ROUTES.has(activeRoute)) {
      return <CbtAdminView route={activeRoute} session={session} db={db} onRefresh={loadBootstrap} />;
    }
    if (SISWA_CBT_ROUTES.has(activeRoute)) {
      return <SiswaCbtView route={activeRoute} session={session} db={db} onRefresh={loadBootstrap} />;
    }
    if (RAPOR_ROUTES.has(activeRoute)) {
      return <RaporView route={activeRoute} session={session} db={db} onRefresh={loadBootstrap} />;
    }
    if (SETTINGS_ROUTES.has(activeRoute)) {
      return <SettingsAdminView route={activeRoute} db={db} onRefresh={loadBootstrap} />;
    }
    return (
      <DashboardView
        session={session}
        db={db}
        onNavigate={setActiveRoute}
        onRefresh={loadBootstrap}
      />
    );
  };

  return (
    <PortalShell
      session={session}
      db={db}
      activeRoute={activeRoute}
      onNavigate={setActiveRoute}
      onLogout={handleLogout}
      cbtMode={cbtMode}
      onToggleCbtMode={handleToggleCbtMode}
    >
      {renderView()}
    </PortalShell>
  );
}
