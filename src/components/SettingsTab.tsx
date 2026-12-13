import { useState } from 'react';
import {
  Sun,
  Moon,
  RotateCcw,
  Shield,
  Trash2,
  Download,
  Smartphone,
  CheckCircle2,
  X,
  ExternalLink,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const DEFAULT_SETTINGS: AppSettings = {
  themePreset: 'light',
  bgColor: '#F7F8FA',
  surfaceColor: '#FFFFFF',
  textColor: '#0F172A',
  accentColor: '#2563EB',
  fontScale: 'normal',
  riskSensitivity: 'normal',
  autoSaveHistory: true,
};

const UNIFIED_THEMES = [
  {
    id: 'light' as const,
    label: 'Açıq Rejim',
    desc: 'Gündüz və aydın oxunuş',
    Icon: Sun,
    bgColor: '#F7F8FA',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    accentColor: '#2563EB',
    previewBg: '#F1F5F9',
    previewCard: '#FFFFFF',
    previewLine: '#CBD5E1',
  },
  {
    id: 'dark' as const,
    label: 'Qara Rejim',
    desc: 'Gecə və göz yormayan qoruma',
    Icon: Moon,
    bgColor: '#090B10',
    surfaceColor: '#121620',
    textColor: '#F8FAFC',
    accentColor: '#3B82F6',
    previewBg: '#090B10',
    previewCard: '#161C2A',
    previewLine: '#334155',
  },
];

type SettingsTabProps = {
  settings: AppSettings;
  historyCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onResetSettings: () => void;
  onClearHistory: () => Promise<void>;
};

export function SettingsTab({
  settings,
  historyCount,
  onUpdateSettings,
  onResetSettings,
  onClearHistory,
}: SettingsTabProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearedMsg, setClearedMsg] = useState(false);

  function applyTheme(theme: (typeof UNIFIED_THEMES)[number]) {
    onUpdateSettings({
      ...settings,
      themePreset: theme.id,
      bgColor: theme.bgColor,
      surfaceColor: theme.surfaceColor,
      textColor: theme.textColor,
      accentColor: theme.accentColor,
    });
  }

  async function handleClearHistory() {
    setIsClearing(true);
    setClearedMsg(false);
    try {
      await onClearHistory();
      setClearedMsg(true);
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sol Sütun: Vahid Görünüş + Qoruma Ayarları */}
      <div className="lg:col-span-7 space-y-6">
        {/* Vahid Görünüş */}
        <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Görünüş və Mətn</h2>
              <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                Bütün tətbiq üçün vahid, sakit və göz yormayan dizayn rejimi.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetSettings}
              className="min-h-[38px] px-3 rounded-lg border border-[var(--sq-border)] text-xs font-medium text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sıfırla</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {UNIFIED_THEMES.map((theme) => {
              const active = settings.themePreset === theme.id;
              const Icon = theme.Icon;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => applyTheme(theme)}
                  className={`rounded-xl border p-3.5 text-left transition-all space-y-3 ${
                    active
                      ? 'border-[var(--sq-accent)] ring-2 ring-[var(--sq-accent)]/20'
                      : 'border-[var(--sq-border)] hover:bg-[var(--sq-surface-alt)]/50'
                  }`}
                >
                  {/* Miniatur UI Önizləməsi */}
                  <div
                    className="h-16 rounded-lg p-2.5 flex flex-col justify-between border border-black/5 dark:border-white/5"
                    style={{ backgroundColor: theme.previewBg }}
                    aria-hidden="true"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="h-2 w-12 rounded-full"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                      <span
                        className="h-2 w-4 rounded-full"
                        style={{ backgroundColor: theme.previewLine }}
                      />
                    </div>
                    <div
                      className="h-6 rounded-md px-2 flex items-center gap-2"
                      style={{ backgroundColor: theme.previewCard }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: theme.accentColor }}
                      />
                      <span
                        className="h-1.5 flex-1 rounded-full"
                        style={{ backgroundColor: theme.previewLine }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <Icon className="w-4 h-4 shrink-0" style={active ? { color: 'var(--sq-accent)' } : undefined} />
                        <span>{theme.label}</span>
                      </div>
                      <div className="text-xs text-[var(--sq-text-muted)] mt-0.5">{theme.desc}</div>
                    </div>
                    {active && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--sq-accent)' }} />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[var(--sq-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium">Yazı Ölçüsü</div>
              <div className="text-xs text-[var(--sq-text-muted)]">
                Ekrandakı yazıların oxunaqlılıq ölçüsü
              </div>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] self-start">
              {(
                [
                  { id: 'small', label: 'Kiçik' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'large', label: 'Böyük' },
                ] as const
              ).map((opt) => {
                const active = settings.fontScale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, fontScale: opt.id })}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active ? 'bg-[var(--sq-surface)] shadow-sm text-[var(--sq-text)]' : 'text-[var(--sq-text-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Qoruma və Tarixçə */}
        <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] divide-y divide-[var(--sq-border)]">
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0" style={{ color: 'var(--sq-accent)' }} />
              <h2 className="text-base font-semibold">Qoruma və Məlumatlar</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, riskSensitivity: 'normal' })}
                className={`min-h-[54px] p-3.5 rounded-xl border text-left transition-all ${
                  settings.riskSensitivity === 'normal'
                    ? 'border-[var(--sq-accent)] ring-2 ring-[var(--sq-accent)]/15'
                    : 'border-[var(--sq-border)] hover:bg-[var(--sq-surface-alt)]/50'
                }`}
              >
                <div className="text-xs font-semibold">Standart Həssaslıq (38%+)</div>
                <div className="text-[11px] text-[var(--sq-text-muted)] mt-0.5">
                  Gündəlik balanslı qoruma
                </div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, riskSensitivity: 'strict' })}
                className={`min-h-[54px] p-3.5 rounded-xl border text-left transition-all ${
                  settings.riskSensitivity === 'strict'
                    ? 'border-[var(--sq-accent)] ring-2 ring-[var(--sq-accent)]/15'
                    : 'border-[var(--sq-border)] hover:bg-[var(--sq-surface-alt)]/50'
                }`}
              >
                <div className="text-xs font-semibold">Yüksək Həssaslıq (25%+)</div>
                <div className="text-[11px] text-[var(--sq-text-muted)] mt-0.5">
                  Ailə və yaşlılar üçün sərt filtr
                </div>
              </button>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-medium">Skan Tarixçəsini Saxla</div>
              <div className="text-xs text-[var(--sq-text-muted)]">
                Yoxlamaları sonradan baxmaq üçün yadda saxla
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoSaveHistory}
              onClick={() =>
                onUpdateSettings({ ...settings, autoSaveHistory: !settings.autoSaveHistory })
              }
              className="min-h-[34px] w-13 rounded-full p-1 transition-colors flex items-center shrink-0 border border-[var(--sq-border)]"
              style={{
                backgroundColor: settings.autoSaveHistory ? 'var(--sq-accent)' : 'var(--sq-surface-alt)',
                justifyContent: settings.autoSaveHistory ? 'flex-end' : 'flex-start',
              }}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
            </button>
          </div>

          <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-medium">Tarixçəni Təmizlə</div>
              <div className="text-xs text-[var(--sq-text-muted)] font-mono tabular-nums">
                Saxlanılan qeyd: {historyCount}
              </div>
            </div>
            <button
              type="button"
              disabled={isClearing || historyCount === 0}
              onClick={handleClearHistory}
              className="min-h-[40px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isClearing ? 'Silinir...' : 'Təmizlə'}</span>
            </button>
          </div>

          {clearedMsg && (
            <div className="px-5 sm:px-6 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Bütün skan tarixçəsi silindi.</span>
            </div>
          )}
        </section>
      </div>

      {/* Sağ Sütun: Telefona Quraşdırma və APK */}
      <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--sq-accent)' }} />
          <h2 className="text-base font-semibold">Telefona Quraşdırma və APK</h2>
        </div>

        <p className="text-xs text-[var(--sq-text-muted)] leading-relaxed">
          AegisShield-i telefonunuza tətbiq kimi quraşdıra və ya PWABuilder vasitəsilə Android <span className="font-mono">.apk</span> paketi hazırlaya bilərsiniz.
        </p>

        <ol className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
          <li className="p-3.5 flex items-start gap-3">
            <span className="font-mono font-bold text-[var(--sq-text-muted)] shrink-0">01</span>
            <span className="text-[var(--sq-text-muted)] leading-relaxed">
              <strong className="text-[var(--sq-text)]">PWABuilder.com</strong> saytını açın və tətbiq linkinizi (<span className="font-mono">aigesshield.onrender.com</span>) daxil edin.
            </span>
          </li>
          <li className="p-3.5 flex items-start gap-3">
            <span className="font-mono font-bold text-[var(--sq-text-muted)] shrink-0">02</span>
            <span className="text-[var(--sq-text-muted)] leading-relaxed">
              <strong className="text-[var(--sq-text)]">Package for Stores → Android</strong> seçin və paketi yaradın.
            </span>
          </li>
          <li className="p-3.5 flex items-start gap-3">
            <span className="font-mono font-bold text-[var(--sq-text-muted)] shrink-0">03</span>
            <span className="text-[var(--sq-text-muted)] leading-relaxed">
              Yüklənən faylın içindəki <span className="font-mono">.apk</span> tətbiqini telefonunuza quraşdırın.
            </span>
          </li>
        </ol>

        <div className="space-y-2.5">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="w-full min-h-[48px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              <Smartphone className="w-4 h-4" />
              <span>Tətbiqi Cihaza Quraşdır</span>
            </button>
          )}

          {!isInstalled && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="w-full min-h-[46px] px-4 rounded-xl border border-[var(--sq-border)] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--sq-surface-alt)]"
            >
              <Smartphone className="w-4 h-4" />
              <span>iPhone / iPad Quraşdırma Bələdçisi</span>
            </button>
          )}

          {isInstalled && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Tətbiq artıq cihazınıza quraşdırılıb.</span>
            </div>
          )}

          <a
            href="https://www.pwabuilder.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
            style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
          >
            <ExternalLink className="w-4 h-4" />
            <span>PWABuilder ilə APK Yarat</span>
          </a>

          <a
            href="/pwa-512x512.png"
            download="AegisShield-512x512.png"
            className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--sq-border)] text-xs font-medium text-[var(--sq-text-muted)] hover:text-[var(--sq-text)] flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Tətbiq İkonunu Yüklə (PNG)</span>
          </a>
        </div>
      </section>

      {/* iOS Safari Quraşdırma Modalı */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-[var(--sq-surface)] rounded-t-3xl sm:rounded-2xl border border-[var(--sq-border)] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">iPhone / iPad Quraşdırma</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Bağla"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[var(--sq-text-muted)] leading-relaxed">
              1. Safari-də aşağıdakı <strong className="text-[var(--sq-text)]">Paylaş (Share)</strong> düyməsinə toxunun.
              <br />
              2. Aşağı sürüşdürüb <strong className="text-[var(--sq-text)]">Add to Home Screen</strong> seçin.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              Bağla
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
