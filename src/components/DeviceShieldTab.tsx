import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  SlidersHorizontal,
  KeyRound,
  Loader2,
  Upload,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Lock,
  GlobeLock,
  BellRing,
  FileDiff,
} from 'lucide-react';
import type { DeviceTrustResult, PermissionAuditResult, RiskLevel } from '../types';
import { RiskRing, getRiskTheme } from './RiskVisuals';
import { PasswordShieldTab } from './PasswordShieldTab';
import { NetShieldPanel } from './NetShieldPanel';
import { NotificationShieldPanel } from './NotificationShieldPanel';
import { AppChangeWatchPanel } from './AppChangeWatchPanel';

type DeviceMode = 'permissions' | 'netshield' | 'notifications' | 'appwatch' | 'trust' | 'password';

const PERMISSION_OPTIONS = [
  { id: 'BIND_ACCESSIBILITY_SERVICE', label: 'Accessibility (Əlçatanlıq) icazəsi', hint: 'Ekranı oxuma və avtomatik klik' },
  { id: 'SYSTEM_ALERT_WINDOW', label: 'Ekran üzərinə çıxma (Overlay)', hint: 'Digər tətbiqlərin üstünə pəncərə' },
  { id: 'REQUEST_INSTALL_PACKAGES', label: 'Naməlum mənbədən quraşdırma', hint: 'APK fayllarını kənardan yükləmə' },
  { id: 'BIND_NOTIFICATION_LISTENER_SERVICE', label: 'Bildiriş oxuma icazəsi', hint: 'Bank və OTP bildirişlərini oxuma' },
  { id: 'READ_SMS', label: 'SMS oxuma və qəbul etmə', hint: 'SMS təsdiq kodlarını ələ keçirmə' },
  { id: 'BIND_DEVICE_ADMIN', label: 'Cihaz Administratoru', hint: 'Silinməni əngəlləmə səlahiyyəti' },
  { id: 'READ_CONTACTS', label: 'Kontaktlar və Zəng tarixçəsi', hint: 'Nömrə kitabçasına tam giriş' },
  { id: 'RECORD_AUDIO', label: 'Kamera və Mikrofon', hint: 'Arxa plan səs/video yazma riski' },
  { id: 'ACCESS_FINE_LOCATION', label: 'Dəqiq Məkan (GPS)', hint: 'Davamlı ünvan izləmə' },
];

const PERMISSION_PRESETS = [
  {
    label: 'Şübhəli Kargo APK',
    appName: 'Azerpost-Kargo-Izle.apk',
    perms: ['BIND_ACCESSIBILITY_SERVICE', 'SYSTEM_ALERT_WINDOW', 'REQUEST_INSTALL_PACKAGES', 'READ_SMS'],
  },
  {
    label: 'Saxta Bank Dəstəyi',
    appName: 'Bank-Tehlukesizlik-Destek.apk',
    perms: ['BIND_ACCESSIBILITY_SERVICE', 'BIND_NOTIFICATION_LISTENER_SERVICE', 'BIND_DEVICE_ADMIN'],
  },
  {
    label: 'Təmiz Tətbiq',
    appName: 'Adi-Qeyd-Defteri',
    perms: ['INTERNET'],
  },
];

function TrustRing({ score, level }: { score: number; level: RiskLevel }) {
  const theme = getRiskTheme(level);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r={radius} fill="none" stroke={theme.track} strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={theme.stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-mono tabular-nums text-xl font-bold leading-none ${theme.text}`}>
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[var(--sq-text-muted)] mt-1">Etibar</span>
      </div>
    </div>
  );
}

function collectClientTelemetry() {
  const ua = navigator.userAgent || '';
  const uaData = (navigator as Navigator & {
    userAgentData?: { platform?: string; brands?: Array<{ brand: string; version: string }> };
  }).userAgentData;

  const isAndroid = /android/i.test(ua) || uaData?.platform === 'Android';
  const platform = uaData?.platform || (isAndroid ? 'Android' : navigator.platform || 'Veb Cihaz');
  const androidMatch = /Android\s+(\d+(?:\.\d+)?)/i.exec(ua);
  const chromeMatch = /Chrome\/(\d+)/i.exec(ua);
  const browserMajor = chromeMatch ? Number(chromeMatch[1]) : 0;
  const isStandalonePwa =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return {
    userAgent: ua,
    platform,
    platformVersion: androidMatch?.[1] || '',
    browserMajor,
    isSecureContext: window.isSecureContext,
    isStandalonePwa,
    isAndroid,
  };
}

export function DeviceShieldTab() {
  const [mode, setMode] = useState<DeviceMode>('permissions');

  // Permission Intelligence state
  const [appName, setAppName] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'BIND_ACCESSIBILITY_SERVICE',
    'SYSTEM_ALERT_WINDOW',
    'REQUEST_INSTALL_PACKAGES',
  ]);
  const [isAnalyzingPerms, setIsAnalyzingPerms] = useState(false);
  const [permResult, setPermResult] = useState<PermissionAuditResult | null>(null);
  const [permError, setPermError] = useState<string | null>(null);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // Device Trust state
  const [telemetry, setTelemetry] = useState(() => collectClientTelemetry());
  const [playProtectStatus, setPlayProtectStatus] = useState<'active' | 'disabled' | 'unknown'>('active');
  const [patchAgeMonths, setPatchAgeMonths] = useState<'current' | '3_to_6' | 'over_6' | 'unknown'>('current');
  const [unknownSourcesEnabled, setUnknownSourcesEnabled] = useState(false);
  const [usbDebuggingEnabled, setUsbDebuggingEnabled] = useState(false);
  const [accessibilityAbuseRisk, setAccessibilityAbuseRisk] = useState(false);
  const [bootloaderOrRootSuspected, setBootloaderOrRootSuspected] = useState(false);
  const [showIntegrityAdvanced, setShowIntegrityAdvanced] = useState(false);
  const [integrityToken, setIntegrityToken] = useState('');
  const [isCheckingTrust, setIsCheckingTrust] = useState(false);
  const [trustResult, setTrustResult] = useState<DeviceTrustResult | null>(null);
  const [trustError, setTrustError] = useState<string | null>(null);

  useEffect(() => {
    setTelemetry(collectClientTelemetry());
  }, []);

  function togglePerm(id: string) {
    setSelectedPerms((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  }

  async function runPermissionAudit(overrideName?: string, overridePerms?: string[]) {
    setPermError(null);
    setIsAnalyzingPerms(true);
    try {
      const res = await fetch('/api/analyze-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: (overrideName ?? appName).trim() || 'Seçilmiş Tətbiq',
          permissions: overridePerms ?? selectedPerms,
        }),
      });
      const data = (await res.json()) as { error?: string; result?: PermissionAuditResult };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'İcazə analizi alınmadı.');
      }
      setPermResult(data.result);
      setExpandedRowId(data.result.rows[0]?.id || null);
    } catch (err) {
      setPermError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setIsAnalyzingPerms(false);
    }
  }

  function handleApkPermissionUpload(file: File | null) {
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setPermError('APK faylı 16 MB-dan böyük olmamalıdır.');
      return;
    }
    setPermError(null);
    setIsAnalyzingPerms(true);
    setAppName(file.name);

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const str = typeof reader.result === 'string' ? reader.result : '';
        const base64 = str.includes(',') ? str.slice(str.indexOf(',') + 1) : str;
        const res = await fetch('/api/analyze-permissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ appName: file.name, apkBase64: base64 }),
        });
        const data = (await res.json()) as { error?: string; result?: PermissionAuditResult };
        if (!res.ok || !data.result) {
          throw new Error(data.error || 'APK icazələri oxunmadı.');
        }
        setPermResult(data.result);
        setSelectedPerms(data.result.rows.map((r) => r.id));
        setExpandedRowId(data.result.rows[0]?.id || null);
      } catch (err) {
        setPermError(err instanceof Error ? err.message : 'APK analizi alınmadı.');
      } finally {
        setIsAnalyzingPerms(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function runDeviceTrustCheck() {
    setTrustError(null);
    setIsCheckingTrust(true);
    const freshTelemetry = collectClientTelemetry();
    setTelemetry(freshTelemetry);
    try {
      const res = await fetch('/api/device-trust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...freshTelemetry,
          playProtectStatus,
          patchAgeMonths,
          unknownSourcesEnabled,
          usbDebuggingEnabled,
          accessibilityAbuseRisk,
          bootloaderOrRootSuspected,
          integrityToken: integrityToken.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string; result?: DeviceTrustResult };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Cihaz yoxlaması alınmadı.');
      }
      setTrustResult(data.result);
    } catch (err) {
      setTrustError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setIsCheckingTrust(false);
    }
  }

  const permTheme = permResult ? getRiskTheme(permResult.riskLevel) : null;
  const trustTheme = trustResult ? getRiskTheme(trustResult.riskLevel) : null;

  return (
    <div className="space-y-6">
      {/* Təmiz 6-lı cihaz müdafiə keçidi (mobil üçün sürüşdürülə bilən) */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex p-1 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-xl">
          {(
            [
              { id: 'permissions', label: 'İcazə Analizi', Icon: SlidersHorizontal },
              { id: 'netshield', label: 'NetShield', Icon: GlobeLock },
              { id: 'notifications', label: 'Bildiriş', Icon: BellRing },
              { id: 'appwatch', label: 'Tətbiq Nəzarəti', Icon: FileDiff },
              { id: 'trust', label: 'Cihaz Etibarı', Icon: Smartphone },
              { id: 'password', label: 'Şifrə', Icon: KeyRound },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`min-h-[44px] px-3.5 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active ? 'bg-[var(--sq-surface-alt)] font-semibold' : 'text-[var(--sq-text-muted)] hover:opacity-85'
                }`}
                style={active ? { color: 'var(--sq-text)' } : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. AEGIS PERMISSION INTELLIGENCE */}
      {mode === 'permissions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold">AEGIS İcazə Zəkası</h2>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                Tətbiqin istədiyi icazələri seçin və ya APK faylını yükləyin — gizli riskləri və söndürmə yolunu görün.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)]">Hazır ssenarilər</div>
              <div className="flex flex-wrap gap-2">
                {PERMISSION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setAppName(preset.appName);
                      setSelectedPerms(preset.perms);
                      void runPermissionAudit(preset.appName, preset.perms);
                    }}
                    className="min-h-[38px] px-3 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="perm-app-name" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Tətbiq adı (istəyə bağlı)
                </label>
                <input
                  id="perm-app-name"
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Məs: Kargo-Bildiris və ya Naməlum Tətbiq"
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
              </div>

              <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl overflow-hidden">
                {PERMISSION_OPTIONS.map((opt) => {
                  const checked = selectedPerms.includes(opt.id);
                  return (
                    <label
                      key={opt.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-[var(--sq-surface-alt)]/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-medium">{opt.label}</div>
                        <div className="text-[11px] text-[var(--sq-text-muted)] truncate">{opt.hint}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePerm(opt.id)}
                        className="w-4 h-4 accent-[var(--sq-accent)] shrink-0"
                      />
                    </label>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isAnalyzingPerms}
                onClick={() => void runPermissionAudit()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                {isAnalyzingPerms ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>İcazələr Təhlil Edilir...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>İcazə Riskini Analiz Et</span>
                  </>
                )}
              </button>

              <label className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".apk"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    handleApkPermissionUpload(f);
                    e.currentTarget.value = '';
                  }}
                />
                <Upload className="w-4 h-4 text-[var(--sq-text-muted)]" />
                <span>Və ya APK faylından icazələri birbaşa oxu</span>
              </label>
            </div>

            {permError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{permError}</span>
              </div>
            )}
          </section>

          <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
            {!permResult && !isAnalyzingPerms && (
              <div className="py-12 px-4 text-center max-w-md mx-auto">
                <SlidersHorizontal className="w-8 h-8 text-[var(--sq-text-muted)] mx-auto mb-3 opacity-70" />
                <h3 className="text-base font-semibold">İcazə risk cədvəli burada görünəcək</h3>
                <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
                  Android zərərli proqramlarının ən çox istifadə etdiyi Accessibility, ekran üzərinə çıxma və naməlum quraşdırma icazələrini analiz edin.
                </p>
              </div>
            )}

            {isAnalyzingPerms && (
              <div className="py-14 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" style={{ color: 'var(--sq-accent)' }} />
                <p className="text-sm text-[var(--sq-text-muted)]">Tətbiq icazələri analiz edilir...</p>
              </div>
            )}

            {permResult && permTheme && !isAnalyzingPerms && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[var(--sq-border)]">
                  <RiskRing score={permResult.riskScore} level={permResult.riskLevel} />
                  <div className="flex-1 min-w-0">
                    <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${permTheme.text}`}>
                      <permTheme.Icon className="w-4 h-4 shrink-0" />
                      <span>{permResult.riskLevel}</span>
                      <span className="text-[var(--sq-text-muted)] font-normal">·</span>
                      <span className="text-[var(--sq-text)] truncate">{permResult.appName}</span>
                    </div>
                    <div className="text-base font-semibold mt-1">{permResult.verdict}</div>
                    <p className="text-sm text-[var(--sq-text-muted)] mt-1 leading-relaxed">{permResult.summary}</p>
                  </div>
                </div>

                {permResult.comboWarning && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-200 leading-relaxed flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span>{permResult.comboWarning}</span>
                  </div>
                )}

                {permResult.rows.length > 0 && (
                  <div>
                    <div className="grid grid-cols-12 px-3 pb-2 text-xs font-medium text-[var(--sq-text-muted)] border-b border-[var(--sq-border)]">
                      <span className="col-span-8">Tətbiq davranışı</span>
                      <span className="col-span-4 text-right">Risk</span>
                    </div>
                    <div className="divide-y divide-[var(--sq-border)]">
                      {permResult.rows.map((row) => {
                        const isOpen = expandedRowId === row.id;
                        const riskColor =
                          row.riskLevel === 'Yüksək'
                            ? 'text-rose-600 dark:text-rose-400'
                            : row.riskLevel === 'Orta'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400';

                        return (
                          <div key={row.id} className="py-3 px-2">
                            <button
                              type="button"
                              onClick={() => setExpandedRowId(isOpen ? null : row.id)}
                              className="w-full grid grid-cols-12 items-center text-left gap-2 min-h-[40px]"
                            >
                              <div className="col-span-8 min-w-0">
                                <div className="text-sm font-semibold">{row.behavior}</div>
                                <div className="text-[11px] font-mono text-[var(--sq-text-muted)] truncate">
                                  {row.androidPermission}
                                </div>
                              </div>
                              <div className="col-span-4 flex items-center justify-end gap-2">
                                <span className={`text-xs font-bold ${riskColor}`}>{row.riskLevel}</span>
                                {isOpen ? (
                                  <ChevronUp className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                                )}
                              </div>
                            </button>

                            {isOpen && (
                              <div className="mt-2.5 pt-2.5 border-t border-[var(--sq-border)]/70 space-y-2 text-xs leading-relaxed">
                                <p>
                                  <span className="font-semibold text-[var(--sq-text)]">Niyə təhlükəlidir: </span>
                                  <span className="text-[var(--sq-text-muted)]">{row.whyDangerous}</span>
                                </p>
                                <p>
                                  <span className="font-semibold text-[var(--sq-text)]">Necə söndürülür: </span>
                                  <span className="text-[var(--sq-text-muted)]">{row.howToDisable}</span>
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className={`rounded-xl border p-4 ${permTheme.surface} ${permTheme.border}`}>
                  <div className={`text-xs font-semibold ${permTheme.text}`}>Tövsiyə</div>
                  <p className="text-sm mt-1 leading-relaxed">{permResult.recommendedAction}</p>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. AEGIS DEVICE TRUST */}
      {mode === 'trust' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold">AEGIS Cihaz Etibarlılığı</h2>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                Sistem təhlükəsizlik yaması, Play Protect və riskli mühit siqnallarını yoxlayın.
              </p>
            </div>

            {/* Real avtomatik oxunan cihaz telemetriyası */}
            <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[var(--sq-text-muted)]">Platforma</span>
                <span className="font-semibold">
                  {telemetry.platform}
                  {telemetry.platformVersion ? ` ${telemetry.platformVersion}` : ''}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[var(--sq-text-muted)]">Bağlantı</span>
                <span className="font-semibold">
                  {telemetry.isSecureContext ? 'HTTPS Təhlükəsiz' : 'Şifrəsiz HTTP'}
                </span>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[var(--sq-text-muted)]">Mühərrik</span>
                <span className="font-semibold font-mono">
                  {telemetry.browserMajor > 0 ? `WebView/Chrome v${telemetry.browserMajor}` : 'Standart Brauzer'}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="play-protect-sel" className="block font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Google Play Protect vəziyyəti
                </label>
                <select
                  id="play-protect-sel"
                  value={playProtectStatus}
                  onChange={(e) => setPlayProtectStatus(e.target.value as 'active' | 'disabled' | 'unknown')}
                  className="w-full h-11 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] px-3 text-sm"
                >
                  <option value="active">Aktivdir (Play Store skanı açıqdır)</option>
                  <option value="disabled">Söndürülüb</option>
                  <option value="unknown">Yoxlamamışam / Əmin deyiləm</option>
                </select>
              </div>

              <div>
                <label htmlFor="patch-age-sel" className="block font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Son Android təhlükəsizlik yeniləməsi
                </label>
                <select
                  id="patch-age-sel"
                  value={patchAgeMonths}
                  onChange={(e) => setPatchAgeMonths(e.target.value as 'current' | '3_to_6' | 'over_6' | 'unknown')}
                  className="w-full h-11 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] px-3 text-sm"
                >
                  <option value="current">Aktualdır (Son 3 ay ərzində)</option>
                  <option value="3_to_6">3–6 ay əvvəl yenilənib</option>
                  <option value="over_6">6 aydan köhnədir</option>
                  <option value="unknown">Bilmirəm</option>
                </select>
              </div>

              <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl overflow-hidden">
                {[
                  {
                    label: 'Naməlum mənbədən APK quraşdırma açıqdır',
                    checked: unknownSourcesEnabled,
                    onChange: setUnknownSourcesEnabled,
                  },
                  {
                    label: 'Tanımadığım tətbiqə Accessibility verilib',
                    checked: accessibilityAbuseRisk,
                    onChange: setAccessibilityAbuseRisk,
                  },
                  {
                    label: 'USB Debugging / Geliştirici rejimi açıqdır',
                    checked: usbDebuggingEnabled,
                    onChange: setUsbDebuggingEnabled,
                  },
                  {
                    label: 'Cihazda Root və ya açıq Bootloader var',
                    checked: bootloaderOrRootSuspected,
                    onChange: setBootloaderOrRootSuspected,
                  },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-[var(--sq-surface-alt)]/60"
                  >
                    <span className="text-xs font-medium">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="w-4 h-4 accent-[var(--sq-accent)] shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowIntegrityAdvanced((v) => !v)}
                  className="text-xs font-medium text-[var(--sq-text-muted)] hover:opacity-85 inline-flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Native Play Integrity Token (Android APK üçün)</span>
                </button>
                {showIntegrityAdvanced && (
                  <input
                    type="text"
                    value={integrityToken}
                    onChange={(e) => setIntegrityToken(e.target.value)}
                    placeholder="Native Android Play Integrity JWS tokeni..."
                    className="mt-2 w-full h-10 px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-mono"
                  />
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={isCheckingTrust}
              onClick={() => void runDeviceTrustCheck()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              {isCheckingTrust ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cihaz Qiymətləndirilir...</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-4 h-4" />
                  <span>Cihaz Təhlükəsizliyini Yoxla</span>
                </>
              )}
            </button>

            {trustError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{trustError}</span>
              </div>
            )}
          </section>

          <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
            {!trustResult && !isCheckingTrust && (
              <div className="py-12 px-4 text-center max-w-md mx-auto">
                <Smartphone className="w-8 h-8 text-[var(--sq-text-muted)] mx-auto mb-3 opacity-70" />
                <h3 className="text-base font-semibold">Cihaz etibar hesabatı gözlənilir</h3>
                <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
                  Sol tərəfdən telefonunuzun Play Protect, yeniləmə və riskli mühit statusunu yoxlayıb nəticəni alın.
                </p>
              </div>
            )}

            {isCheckingTrust && (
              <div className="py-14 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" style={{ color: 'var(--sq-accent)' }} />
                <p className="text-sm text-[var(--sq-text-muted)]">Cihaz etibarlılığı və sistem siqnalları yoxlanılır...</p>
              </div>
            )}

            {trustResult && trustTheme && !isCheckingTrust && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[var(--sq-border)]">
                  <TrustRing score={trustResult.trustScore} level={trustResult.riskLevel} />
                  <div className="flex-1 min-w-0">
                    <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${trustTheme.text}`}>
                      <trustTheme.Icon className="w-4 h-4 shrink-0" />
                      <span>{trustResult.verdict}</span>
                    </div>
                    <div className="text-xs text-[var(--sq-text-muted)] mt-1">{trustResult.deviceSummary}</div>
                    <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">{trustResult.summary}</p>
                  </div>
                </div>

                {/* 3 əsas status xülasəsi — təmiz divider grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                  <div className="p-3.5">
                    <div className="text-[var(--sq-text-muted)]">Təhlükəsizlik Yaması</div>
                    <div className="font-semibold mt-0.5">{trustResult.patchStatus}</div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[var(--sq-text-muted)]">Play Protect</div>
                    <div className="font-semibold mt-0.5">{trustResult.playProtectStatus}</div>
                  </div>
                  <div className="p-3.5">
                    <div className="text-[var(--sq-text-muted)]">Play Integrity API</div>
                    <div className="font-semibold mt-0.5 truncate">{trustResult.playIntegrityStatus.label}</div>
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--sq-surface-alt)] px-4 py-3 text-xs text-[var(--sq-text-muted)] leading-relaxed">
                  <strong className="text-[var(--sq-text)]">Play Integrity Qeydi: </strong>
                  {trustResult.playIntegrityStatus.detail}
                </div>

                <div>
                  <h3 className="text-sm font-semibold mb-2.5">Yoxlanılan Sistem Siqnalları</h3>
                  <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl">
                    {trustResult.checks.map((c) => (
                      <div key={c.id} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium inline-flex items-center gap-1.5">
                            {c.status === 'Təhlükəsiz' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            ) : c.status === 'Diqqət' ? (
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            ) : (
                              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            )}
                            <span>{c.label}</span>
                          </span>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              c.status === 'Təhlükəsiz'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : c.status === 'Diqqət'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--sq-text-muted)] leading-relaxed">{c.detail}</p>
                        {c.actionStep && (
                          <p className="text-xs font-medium text-[var(--sq-text)] pt-0.5">{c.actionStep}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${trustTheme.surface} ${trustTheme.border}`}>
                  <div className={`text-xs font-semibold ${trustTheme.text}`}>Növbəti addımlar</div>
                  <ul className="mt-1.5 space-y-1 text-sm">
                    {trustResult.recommendedActions.map((act, idx) => (
                      <li key={idx}>• {act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. AEGIS NETSHIELD */}
      {mode === 'netshield' && <NetShieldPanel />}

      {/* 3. AEGIS NOTIFICATION SHIELD */}
      {mode === 'notifications' && <NotificationShieldPanel />}

      {/* 4. AEGIS APP CHANGE WATCH */}
      {mode === 'appwatch' && <AppChangeWatchPanel />}

      {/* 6. PASSWORD SHIELD */}
      {mode === 'password' && <PasswordShieldTab />}
    </div>
  );
}
