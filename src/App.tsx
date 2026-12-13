import { useEffect, useState } from 'react';
import {
  Phone,
  ShieldCheck,
  Smartphone,
  Siren,
  BookOpen,
  Settings,
  X,
  Lock,
  Download,
  WifiOff,
  Database,
} from 'lucide-react';
import type { AppSettings, ThreatCategory, ThreatRecord, VoiceAnalysisResult } from './types';
import { NumberCheckTab } from './components/NumberCheckTab';
import { SecurityScannerTab } from './components/SecurityScannerTab';
import { DeviceShieldTab } from './components/DeviceShieldTab';
import { EmergencySosTab } from './components/EmergencySosTab';
import { AcademyTab } from './components/AcademyTab';
import { CommunityDatabaseTab } from './components/CommunityDatabaseTab';
import { DEFAULT_SETTINGS, SettingsTab } from './components/SettingsTab';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';

type AppTab = 'scanner' | 'device' | 'number' | 'sos' | 'academy' | 'settings';
const APP_ICON_PATH = '/pwa-512x512.png';
const SETTINGS_STORAGE_KEY = 'aegisshield_settings_v1';

function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

function adjustSurfaceAlt(surfaceHex: string, dark: boolean): string {
  const clean = surfaceHex.replace('#', '');
  if (clean.length !== 6) return dark ? '#1A202E' : '#F1F5F9';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const delta = dark ? 14 : -10;
  const clamp = (n: number) => Math.max(0, Math.min(255, n));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r + delta)}${toHex(g + delta)}${toHex(b + delta)}`;
}

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Omit<Partial<AppSettings>, 'themePreset'> & { themePreset?: string };
    const preferDark =
      parsed.themePreset === 'dark' ||
      parsed.themePreset === 'amoled' ||
      parsed.themePreset === 'slate' ||
      parsed.themePreset === 'emerald-dark' ||
      (typeof parsed.bgColor === 'string' && isHexDark(parsed.bgColor));

    return {
      ...DEFAULT_SETTINGS,
      fontScale:
        parsed.fontScale === 'small' || parsed.fontScale === 'large' ? parsed.fontScale : 'normal',
      riskSensitivity: parsed.riskSensitivity === 'strict' ? 'strict' : 'normal',
      autoSaveHistory: typeof parsed.autoSaveHistory === 'boolean' ? parsed.autoSaveHistory : true,
      themePreset: preferDark ? 'dark' : 'light',
      bgColor: preferDark ? '#090B10' : '#F7F8FA',
      surfaceColor: preferDark ? '#121620' : '#FFFFFF',
      textColor: preferDark ? '#F8FAFC' : '#0F172A',
      accentColor: preferDark ? '#3B82F6' : '#2563EB',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('scanner');
  const [numberSectionMode, setNumberSectionMode] = useState<'check' | 'community'>('check');
  const [threats, setThreats] = useState<ThreatRecord[]>([]);
  const [history, setHistory] = useState<VoiceAnalysisResult[]>([]);
  const [linkedCallerNumber, setLinkedCallerNumber] = useState('');
  const [linkedScanUrl, setLinkedScanUrl] = useState('');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadSavedSettings());

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  useEffect(() => {
    const root = document.documentElement;
    const dark = isHexDark(settings.bgColor);
    root.classList.toggle('dark', dark);
    root.style.setProperty('--sq-bg', settings.bgColor);
    root.style.setProperty('--sq-surface', settings.surfaceColor);
    root.style.setProperty('--sq-surface-alt', adjustSurfaceAlt(settings.surfaceColor, dark));
    root.style.setProperty('--sq-text', settings.textColor);
    root.style.setProperty('--sq-text-muted', dark ? '#94A3B8' : '#64748B');
    root.style.setProperty('--sq-border', dark ? 'rgba(255, 255, 255, 0.12)' : '#E2E8F0');
    root.style.setProperty('--sq-accent', settings.accentColor);
    root.style.setProperty('--sq-accent-text', isHexDark(settings.accentColor) ? '#FFFFFF' : '#0F172A');

    root.style.fontSize =
      settings.fontScale === 'small' ? '14px' : settings.fontScale === 'large' ? '17.5px' : '16px';

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', settings.surfaceColor);
    }

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage write errors
    }
  }, [settings]);

  async function refreshData() {
    try {
      const [threatsRes, historyRes] = await Promise.all([
        fetch('/api/threats'),
        fetch('/api/history'),
      ]);
      if (threatsRes.ok) {
        const tData = await threatsRes.json();
        setThreats(tData.threats || []);
      }
      if (historyRes.ok) {
        const hData = await historyRes.json();
        setHistory(hData.history || []);
      }
    } catch (err) {
      console.error('Data sync error:', err);
    }
  }

  useEffect(() => {
    refreshData();
  }, []);

  async function handleReportNumber(
    phoneNumber: string,
    category: ThreatCategory,
    note: string,
    riskScore: number
  ) {
    const res = await fetch('/api/threats/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber,
        category,
        note,
        riskScore,
        source: 'ai_scan',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Şikayət əlavə edilə bilmədi.');
    }
    await refreshData();
  }

  function handleInspectNumber(phoneNumber: string) {
    setLinkedCallerNumber(phoneNumber);
    setNumberSectionMode('check');
    setActiveTab('number');
  }

  function handleSendLinkToScanner(url: string) {
    setLinkedScanUrl(url);
    setActiveTab('scanner');
  }

  async function handleClearHistory() {
    const res = await fetch('/api/history', { method: 'DELETE' });
    if (res.ok) {
      setHistory([]);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--sq-bg)] text-[var(--sq-text)] transition-colors duration-200">
      {/* Təmiz 3-Zonalı Üst Naviqasiya */}
      <header className="sticky top-0 z-30 h-14 bg-[var(--sq-surface)]/95 backdrop-blur-md border-b border-[var(--sq-border)]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2.5 min-h-[44px]"
          >
            <img
              src={APP_ICON_PATH}
              alt="AegisShield loqosu"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover bg-slate-900 shrink-0"
            />
            <span>AegisShield</span>
          </button>

          {/* Desktop: Sadə 5 əsas bölmə */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: 'scanner', label: 'Skan' },
                { id: 'device', label: 'Cihaz' },
                { id: 'number', label: 'Nömrə' },
                { id: 'sos', label: 'SOS' },
                { id: 'academy', label: 'Təlim' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active ? 'font-semibold' : 'border-transparent text-[var(--sq-text-muted)] hover:opacity-80'
                  } ${item.id === 'sos' && !active ? 'text-rose-600 dark:text-rose-400' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: item.id === 'sos' ? '#E11D48' : 'var(--sq-accent)',
                          color: 'var(--sq-text)',
                        }
                      : undefined
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Sağ zona: Ayarlar + Məxfilik / Quraşdır */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Ayarlar"
              title="Ayarlar"
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] transition-opacity hover:opacity-85 ${
                activeTab === 'settings' ? 'ring-2 ring-[var(--sq-accent)]/40' : ''
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            {!isInstalled && isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Quraşdır</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-opacity hover:opacity-85"
              >
                <Lock className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                <span>Məxfilik</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Əsas Məzmun */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {!isOnline && (
          <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>İnternet bağlantısı yoxdur — keşlənmiş məlumatlar göstərilir.</span>
          </div>
        )}

        <div className="mb-5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {activeTab === 'scanner' && 'Təhlükəsizlik Skanı'}
            {activeTab === 'device' && 'Cihaz və İcazə Mühafizəsi'}
            {activeTab === 'number' && 'Nömrə Yoxlaması və İcma Bazası'}
            {activeTab === 'sos' && 'Təcili Xilasetmə (SOS)'}
            {activeTab === 'academy' && 'Kiber-Akademiya'}
            {activeTab === 'settings' && 'Sistem Ayarları'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1 max-w-2xl">
            {activeTab === 'scanner' && 'Link, QR kod, SMS, fayl və e-poçt ünvanlarını açmazdan əvvəl yoxlayın.'}
            {activeTab === 'device' && 'Tətbiq icazələrini, telefonun təhlükəsizlik vəziyyətini və şifrə gücünü yoxlayın.'}
            {activeTab === 'number' && 'Zəng edən nömrələri yoxlayın və ya icma şikayət bazasına baxın.'}
            {activeTab === 'sos' && 'Aldadıldığınız anda ilk dəqiqələrdə zərəri dayandırmaq üçün təcili addımlar.'}
            {activeTab === 'academy' && 'Sadə dərslər, testlər və praktiki nümunələrlə kiber-fırıldaqdan qorunun.'}
            {activeTab === 'settings' && 'Görünüş, qoruma həssaslığı və telefona quraşdırma parametrləri.'}
          </p>
        </div>

        {activeTab === 'scanner' && (
          <SecurityScannerTab
            initialLink={linkedScanUrl}
            riskSensitivity={settings.riskSensitivity}
            onInspectPhone={handleInspectNumber}
          />
        )}

        {activeTab === 'device' && <DeviceShieldTab />}

        {activeTab === 'number' && (
          <div className="space-y-5">
            <div className="inline-flex p-1 bg-[var(--sq-surface)] border border-[var(--sq-border)] rounded-xl">
              <button
                type="button"
                onClick={() => setNumberSectionMode('check')}
                className={`min-h-[42px] px-4 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  numberSectionMode === 'check'
                    ? 'bg-[var(--sq-surface-alt)] font-semibold'
                    : 'text-[var(--sq-text-muted)] hover:opacity-85'
                }`}
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>Nömrə Yoxla</span>
              </button>
              <button
                type="button"
                onClick={() => setNumberSectionMode('community')}
                className={`min-h-[42px] px-4 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  numberSectionMode === 'community'
                    ? 'bg-[var(--sq-surface-alt)] font-semibold'
                    : 'text-[var(--sq-text-muted)] hover:opacity-85'
                }`}
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>İcma Bazası ({threats.length})</span>
              </button>
            </div>

            {numberSectionMode === 'check' ? (
              <NumberCheckTab
                initialNumber={linkedCallerNumber}
                onReportNumber={handleReportNumber}
                onOpenSos={() => setActiveTab('sos')}
              />
            ) : (
              <CommunityDatabaseTab
                threats={threats}
                history={history}
                onInspectNumber={handleInspectNumber}
              />
            )}
          </div>
        )}

        {activeTab === 'sos' && <EmergencySosTab />}

        {activeTab === 'academy' && (
          <AcademyTab onSendLinkToScanner={handleSendLinkToScanner} />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            historyCount={history.length}
            onUpdateSettings={setSettings}
            onResetSettings={() => setSettings(DEFAULT_SETTINGS)}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>

      {/* Sadə 5-li Mobil Alt Naviqasiya */}
      <nav
        aria-label="Mobil naviqasiya"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--sq-surface)]/95 backdrop-blur-md border-t border-[var(--sq-border)] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px] items-center">
          {(
            [
              { id: 'scanner', label: 'Skan', Icon: ShieldCheck },
              { id: 'device', label: 'Cihaz', Icon: Smartphone },
              { id: 'number', label: 'Nömrə', Icon: Phone },
              { id: 'sos', label: 'SOS', Icon: Siren },
              { id: 'academy', label: 'Təlim', Icon: BookOpen },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const isSos = id === 'sos';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'font-semibold' : isSos ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--sq-text-muted)]'
                }`}
                style={
                  active
                    ? { color: isSos ? '#E11D48' : 'var(--sq-accent)' }
                    : undefined
                }
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-none whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Məxfilik Prinsipi Pəncərəsi */}
      {showPrivacyModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowPrivacyModal(false)}
        >
          <div
            className="w-full sm:max-w-md bg-[var(--sq-surface)] rounded-t-3xl sm:rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Məxfilik və Qoruma Prinsipi</h2>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                aria-label="Bağla"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--sq-text-muted)] hover:bg-[var(--sq-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm text-[var(--sq-text-muted)] leading-relaxed">
              <p>
                <strong className="text-[var(--sq-text)]">Yalnız siz istəyəndə skan:</strong> AegisShield arxa planda şəxsi yazışmalarınızı, fayllarınızı və ya kameranızı izləmir. Yoxlama yalnız siz düyməyə basdığınız zaman aparılır.
              </p>
              <p>
                <strong className="text-[var(--sq-text)]">Şifrə və icma məxfiliyi:</strong> Şifrə yoxlamasında tam k-Anonymity qorunması tətbiq olunur — şifrənin özü heç vaxt cihazdan kənara göndərilmir.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={APP_ICON_PATH}
                download="AegisShield-512x512.png"
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>PNG İkonu Yüklə</span>
              </a>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                className="flex-1 min-h-[48px] px-4 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                Anladım
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
