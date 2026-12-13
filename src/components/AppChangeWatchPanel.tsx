import { useEffect, useState } from 'react';
import {
  FileDiff,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Upload,
  CheckCircle2,
  KeyRound,
  Info,
  AlertCircle,
} from 'lucide-react';
import type { AppChangeWatchItem } from '../types';
import { getRiskTheme } from './RiskVisuals';

const WATCH_PERM_OPTIONS = [
  'INTERNET',
  'READ_SMS',
  'RECEIVE_SMS',
  'BIND_ACCESSIBILITY_SERVICE',
  'SYSTEM_ALERT_WINDOW',
  'REQUEST_INSTALL_PACKAGES',
  'BIND_NOTIFICATION_LISTENER_SERVICE',
  'BIND_DEVICE_ADMIN',
  'RECORD_AUDIO',
];

export function AppChangeWatchPanel() {
  const [items, setItems] = useState<AppChangeWatchItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [trustingId, setTrustingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Simulation / Update Verification form state
  const [targetAppId, setTargetAppId] = useState<string>('watch-kargo');
  const [customAppName, setCustomAppName] = useState('');
  const [customPackageName, setCustomPackageName] = useState('');
  const [versionName, setVersionName] = useState('1.4.0');
  const [signerChanged, setSignerChanged] = useState(false);
  const [selectedPerms, setSelectedPerms] = useState<string[]>(['INTERNET', 'READ_SMS']);
  const [riskyCompChecked, setRiskyCompChecked] = useState(true);

  async function fetchWatchList() {
    try {
      const res = await fetch('/api/app-watch');
      const data = (await res.json()) as { items?: AppChangeWatchItem[]; error?: string };
      if (!res.ok || !data.items) throw new Error(data.error || 'Tətbiq izləmə siyahısı alınmadı.');
      setItems(data.items);
      if (data.items.length > 0) {
        setSelectedId((prev) => prev || data.items![0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bağlantı xətası.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchWatchList();
  }, []);

  function togglePerm(perm: string) {
    setSelectedPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  }

  async function handleTrustBaseline(appId: string) {
    setError(null);
    setTrustingId(appId);
    try {
      const res = await fetch('/api/app-watch/trust-baseline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId }),
      });
      const data = (await res.json()) as { item?: AppChangeWatchItem; items?: AppChangeWatchItem[]; error?: string };
      if (!res.ok || !data.items) throw new Error(data.error || 'Baza yenilənmədi.');
      setItems(data.items);
      if (data.item) setSelectedId(data.item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setTrustingId(null);
    }
  }

  async function handleCheckUpdate(apkBase64?: string, uploadedFileName?: string) {
    setError(null);
    setSubmitting(true);
    try {
      const matchedExisting = items.find((i) => i.id === targetAppId);
      const isNew = targetAppId === '__new__';

      const payload = {
        appId: isNew ? '' : matchedExisting?.id || '',
        appName: isNew
          ? customAppName.trim() || uploadedFileName || 'Yeni Tətbiq'
          : matchedExisting?.appName || 'Yoxlanılan Tətbiq',
        packageName: isNew
          ? customPackageName.trim() || 'com.custom.sampleapp'
          : matchedExisting?.packageName || 'com.unknown.app',
        versionName: versionName.trim() || '1.4.0',
        signerSha256: apkBase64
          ? ''
          : signerChanged
            ? 'FF:99:12:CD:00:AB:77:88'
            : matchedExisting?.baseline.signerSha256 || '4F:20:AA:19:8C:01:BB:72',
        permissions: selectedPerms,
        components: riskyCompChecked ? ['SmsReceiver', 'DexClassLoader'] : [],
        apkBase64: apkBase64 || '',
      };

      const res = await fetch('/api/app-watch/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: AppChangeWatchItem; items?: AppChangeWatchItem[]; error?: string };
      if (!res.ok || !data.items) throw new Error(data.error || 'Yoxlama alınmadı.');
      setItems(data.items);
      if (data.item) setSelectedId(data.item.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleApkUpload(file: File | null) {
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      setError('APK faylı 16 MB-dan böyük olmamalıdır.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = typeof reader.result === 'string' ? reader.result : '';
      const base64 = str.includes(',') ? str.slice(str.indexOf(',') + 1) : str;
      void handleCheckUpdate(base64, file.name);
    };
    reader.readAsDataURL(file);
  }

  const selectedItem = items.find((i) => i.id === selectedId) || items[0] || null;
  const selectedTheme = selectedItem ? getRiskTheme(selectedItem.riskLevel) : null;

  return (
    <div className="space-y-5">
      {/* Header & Honest Android Background Policy Info */}
      <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] flex items-center justify-center shrink-0">
            <FileDiff className="w-5 h-5" style={{ color: 'var(--sq-accent)' }} />
          </div>
          <div>
            <h2 className="text-base font-semibold">AEGIS App Change Watch — Tətbiq Dəyişikliklərinə Nəzarət</h2>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
              Tətbiqin əvvəlki etibarlı versiyası ilə yenilənmiş versiyasını müqayisə edin: yeni həssas icazələri, sertifikat (SHA-256) dəyişikliyini və riskli komponentləri dərhal görün.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--sq-surface-alt)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--sq-text-muted)] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--sq-text)]" />
          <span>
            Android-in fon yayım məhdudiyyətlərinə görə bu nəzarət bütün cihazlarda ani fon siqnalı kimi deyil,{' '}
            <strong className="text-[var(--sq-text)]">hadisə əsaslı və dövri yoxlama</strong> kombinasiyası ilə işləyir.
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Update Simulator / APK Diff Checker */}
        <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Yeniləməni Baza İlə Müqayisə Et</h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
              Mövcud tətbiqi seçib yeni versiya icazələrini yoxlayın və ya yenilənmiş APK faylı yükləyin.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="watch-target-app" className="block font-medium text-[var(--sq-text-muted)] mb-1.5">
                Müqayisə ediləcək tətbiq
              </label>
              <select
                id="watch-target-app"
                value={targetAppId}
                onChange={(e) => setTargetAppId(e.target.value)}
                className="w-full h-11 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] px-3 text-sm"
              >
                {items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.appName} (Baza v{it.baseline.versionName})
                  </option>
                ))}
                <option value="__new__">+ Yeni Tətbiq Bazası Yarat</option>
              </select>
            </div>

            {targetAppId === '__new__' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={customAppName}
                  onChange={(e) => setCustomAppName(e.target.value)}
                  placeholder="Tətbiq adı"
                  className="h-10 px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs"
                />
                <input
                  type="text"
                  value={customPackageName}
                  onChange={(e) => setCustomPackageName(e.target.value)}
                  placeholder="com.example.app"
                  className="h-10 px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-mono"
                />
              </div>
            )}

            <div>
              <label htmlFor="watch-ver" className="block font-medium text-[var(--sq-text-muted)] mb-1.5">
                Yeni versiya nömrəsi
              </label>
              <input
                id="watch-ver"
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="1.4.0"
                className="w-full h-10 px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono"
              />
            </div>

            <div>
              <div className="font-medium text-[var(--sq-text-muted)] mb-1.5">Yenilənmiş versiyada istənilən icazələr</div>
              <div className="flex flex-wrap gap-1.5">
                {WATCH_PERM_OPTIONS.map((perm) => {
                  const active = selectedPerms.includes(perm);
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() => togglePerm(perm)}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-mono transition-colors ${
                        active
                          ? 'border-[var(--sq-accent)] bg-[var(--sq-surface-alt)] font-semibold'
                          : 'border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:opacity-85'
                      }`}
                    >
                      {perm}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl overflow-hidden">
              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-[var(--sq-surface-alt)]/60">
                <span className="text-xs font-medium">İmza sertifikatı (SHA-256) dəyişib</span>
                <input
                  type="checkbox"
                  checked={signerChanged}
                  onChange={(e) => setSignerChanged(e.target.checked)}
                  className="w-4 h-4 accent-[var(--sq-accent)] shrink-0"
                />
              </label>
              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-[var(--sq-surface-alt)]/60">
                <span className="text-xs font-medium">Yeni riskli komponent (SmsReceiver / DexClassLoader)</span>
                <input
                  type="checkbox"
                  checked={riskyCompChecked}
                  onChange={(e) => setRiskyCompChecked(e.target.checked)}
                  className="w-4 h-4 accent-[var(--sq-accent)] shrink-0"
                />
              </label>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckUpdate()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Versiyalar Müqayisə Edilir...</span>
                </>
              ) : (
                <>
                  <FileDiff className="w-4 h-4" />
                  <span>Dəyişiklikləri Yoxla</span>
                </>
              )}
            </button>

            <label className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-[var(--sq-border)] hover:border-[var(--sq-accent)] text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <input
                type="file"
                accept=".apk"
                className="sr-only"
                onChange={(e) => {
                  handleApkUpload(e.target.files?.[0] || null);
                  e.currentTarget.value = '';
                }}
              />
              <Upload className="w-4 h-4 text-[var(--sq-text-muted)]" />
              <span>Və ya yenilənmiş .APK faylını baza ilə tutuşdur</span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Right: Tracked Apps & Detailed Version Diff */}
        <section className="lg:col-span-7 space-y-5">
          {/* App Selector List */}
          <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-3">
            <h3 className="text-sm font-semibold">İzlənilən Tətbiqlər ({items.length})</h3>
            {loading ? (
              <div className="py-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto" style={{ color: 'var(--sq-accent)' }} />
              </div>
            ) : (
              <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl overflow-hidden">
                {items.map((item) => {
                  const t = getRiskTheme(item.riskLevel);
                  const active = selectedItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        active ? 'bg-[var(--sq-surface-alt)]' : 'hover:bg-[var(--sq-surface-alt)]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold">{item.appName}</span>
                          <span className="text-[11px] font-mono text-[var(--sq-text-muted)]">
                            v{item.baseline.versionName} → v{item.current.versionName}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--sq-text-muted)] truncate mt-0.5">
                          {item.packageName}
                        </div>
                      </div>

                      <div className={`text-xs font-semibold shrink-0 inline-flex items-center gap-1 ${t.text}`}>
                        <t.Icon className="w-3.5 h-3.5" />
                        <span>{item.riskLevel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Diff Report */}
          {selectedItem && selectedTheme && (
            <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--sq-border)]">
                <div>
                  <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${selectedTheme.text}`}>
                    <selectedTheme.Icon className="w-4 h-4" />
                    <span>{selectedItem.riskLevel}</span>
                    <span className="text-[var(--sq-text-muted)] font-normal">·</span>
                    <span className="font-mono tabular-nums">{selectedItem.riskScore}/100</span>
                  </div>
                  <h4 className="text-base font-semibold mt-1">{selectedItem.appName}</h4>
                  <div className="text-xs font-mono text-[var(--sq-text-muted)]">{selectedItem.packageName}</div>
                </div>

                {selectedItem.riskLevel !== 'Təhlükəsiz' && (
                  <button
                    type="button"
                    disabled={trustingId === selectedItem.id}
                    onClick={() => void handleTrustBaseline(selectedItem.id)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 whitespace-nowrap"
                  >
                    {trustingId === selectedItem.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>Yeni Bazanı Təsdiqlə</span>
                  </button>
                )}
              </div>

              {/* Explicit Alert Banner */}
              <div className={`rounded-xl border p-4 ${selectedTheme.surface} ${selectedTheme.border}`}>
                <div className={`text-xs font-semibold ${selectedTheme.text}`}>Versiya Dəyişikliyi Hesabatı</div>
                <p className="text-sm font-medium mt-1 leading-relaxed">{selectedItem.diff.summaryAlert}</p>
              </div>

              {/* Baseline vs Current Comparison Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                <div className="p-3.5 space-y-1">
                  <div className="text-[var(--sq-text-muted)]">Əvvəlki Baza (v{selectedItem.baseline.versionName})</div>
                  <div className="font-mono break-all text-[11px] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[var(--sq-text-muted)] shrink-0" />
                    <span>{selectedItem.baseline.signerSha256}</span>
                  </div>
                  <div className="text-[var(--sq-text-muted)] pt-1">
                    İcazə sayı: <span className="font-semibold text-[var(--sq-text)]">{selectedItem.baseline.permissions.length}</span>
                  </div>
                </div>

                <div className="p-3.5 space-y-1">
                  <div className="text-[var(--sq-text-muted)]">Cari Versiya (v{selectedItem.current.versionName})</div>
                  <div
                    className={`font-mono break-all text-[11px] flex items-center gap-1.5 ${
                      selectedItem.diff.certificateChanged ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedItem.current.signerSha256}</span>
                  </div>
                  <div className="text-[var(--sq-text-muted)] pt-1">
                    İcazə sayı: <span className="font-semibold text-[var(--sq-text)]">{selectedItem.current.permissions.length}</span>
                    {selectedItem.diff.certificateChanged && (
                      <span className="ml-2 text-rose-600 dark:text-rose-400 font-semibold">· İmza Dəyişib</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Detailed Diff Rows */}
              <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                <div className="p-3.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      {selectedItem.diff.addedSensitivePermissions.length > 0 ? (
                        <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <span>Yeni əlavə olunmuş həssas icazələr</span>
                    </div>
                    <p className="text-[var(--sq-text-muted)] mt-1 font-mono">
                      {selectedItem.diff.addedSensitivePermissions.length > 0
                        ? selectedItem.diff.addedSensitivePermissions.join(', ')
                        : 'Aşkarlanmadı'}
                    </p>
                  </div>
                  <span
                    className={`font-semibold shrink-0 ${
                      selectedItem.diff.addedSensitivePermissions.length > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {selectedItem.diff.addedSensitivePermissions.length > 0 ? 'Riskli Artım' : 'Təmiz'}
                  </span>
                </div>

                <div className="p-3.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      {selectedItem.diff.addedRiskyComponents.length > 0 ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <span>Yeni arxa plan komponentləri</span>
                    </div>
                    <p className="text-[var(--sq-text-muted)] mt-1 font-mono">
                      {selectedItem.diff.addedRiskyComponents.length > 0
                        ? selectedItem.diff.addedRiskyComponents.join(', ')
                        : 'Yeni riskli komponent yoxdur'}
                    </p>
                  </div>
                  <span
                    className={`font-semibold shrink-0 ${
                      selectedItem.diff.addedRiskyComponents.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {selectedItem.diff.addedRiskyComponents.length} ədəd
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
