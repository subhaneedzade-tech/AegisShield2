import { useEffect, useState } from 'react';
import {
  GlobeLock,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Trash2,
  AlertCircle,
  Ban,
  CheckCircle2,
  Power,
  Info,
} from 'lucide-react';
import type { NetShieldState } from '../types';

const NETSHIELD_PRESETS = [
  { label: 'Kargo → Saxta Bank', appName: 'Kargo-İzləmə', target: 'kapita1bank-tesdiq.xyz' },
  { label: 'Oyun → Malware APK', appName: 'Pulsuz-Oyun', target: 'track-otp.top/payload.apk' },
  { label: 'Birbank → Rəsmi', appName: 'Birbank', target: 'birbank.az' },
];

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function NetShieldPanel() {
  const [state, setState] = useState<NetShieldState | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [appName, setAppName] = useState('');
  const [target, setTarget] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'blocked'>('all');
  const [error, setError] = useState<string | null>(null);

  async function fetchState() {
    try {
      const res = await fetch('/api/netshield');
      const data = (await res.json()) as { state?: NetShieldState; error?: string };
      if (!res.ok || !data.state) throw new Error(data.error || 'NetShield məlumatı alınmadı.');
      setState(data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bağlantı xətası.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchState();
  }, []);

  async function handleToggle() {
    if (!state) return;
    setError(null);
    setToggling(true);
    try {
      const res = await fetch('/api/netshield/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !state.enabled }),
      });
      const data = (await res.json()) as { state?: NetShieldState; error?: string };
      if (!res.ok || !data.state) throw new Error(data.error || 'Status dəyişdirilmədi.');
      setState(data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setToggling(false);
    }
  }

  async function handleInspect(overrideApp?: string, overrideTarget?: string) {
    const cleanTarget = (overrideTarget ?? target).trim();
    if (!cleanTarget) {
      setError('Yoxlanılacaq domen və ya URL daxil edin.');
      return;
    }
    setError(null);
    setInspecting(true);
    try {
      const res = await fetch('/api/netshield/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appName: (overrideApp ?? appName).trim() || 'Naməlum Tətbiq',
          target: cleanTarget,
        }),
      });
      const data = (await res.json()) as { state?: NetShieldState; error?: string };
      if (!res.ok || !data.state) throw new Error(data.error || 'Bağlantı yoxlanılmadı.');
      setState(data.state);
      if (!overrideTarget) {
        setTarget('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setInspecting(false);
    }
  }

  async function handleClearLogs() {
    setError(null);
    setClearing(true);
    try {
      const res = await fetch('/api/netshield/logs', { method: 'DELETE' });
      const data = (await res.json()) as { state?: NetShieldState; error?: string };
      if (!res.ok || !data.state) throw new Error(data.error || 'Tarixçə təmizlənmədi.');
      setState(data.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi.');
    } finally {
      setClearing(false);
    }
  }

  const events = state?.events || [];
  const filteredEvents =
    filterMode === 'blocked' ? events.filter((ev) => ev.status === 'Bloklandı') : events;

  return (
    <div className="space-y-5">
      {/* Top Status & Honest VpnService Info */}
      <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                state?.enabled
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              }`}
            >
              <GlobeLock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold">AEGIS NetShield — Real-Time İnternet Qoruması</h2>
                <span
                  className={`text-xs font-semibold ${
                    state?.enabled
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {loading ? 'Yüklənir...' : state?.enabled ? 'Aktivdir' : 'Söndürülüb'}
                </span>
              </div>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                Tətbiqlərin qoşulmaq istədiyi fişinq və zərərli domenləri avtomatik bloklayın və tarixçədə izləyin.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-4 text-xs border-r border-[var(--sq-border)] pr-4">
              <div>
                <div className="text-[var(--sq-text-muted)]">Yoxlanılan</div>
                <div className="font-mono tabular-nums text-sm font-bold">{state?.totalInspected ?? 0}</div>
              </div>
              <div>
                <div className="text-[var(--sq-text-muted)]">Bloklanan</div>
                <div className="font-mono tabular-nums text-sm font-bold text-rose-600 dark:text-rose-400">
                  {state?.totalBlocked ?? 0}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={loading || toggling}
              onClick={() => void handleToggle()}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 ${
                state?.enabled
                  ? 'border-[var(--sq-border)] bg-[var(--sq-surface-alt)] hover:opacity-85'
                  : 'border-emerald-600 bg-emerald-600 text-white hover:opacity-95'
              }`}
            >
              {toggling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Power className="w-4 h-4" />}
              <span>{state?.enabled ? 'Qorumanı Dayandır' : 'Qorumanı Aktiv Et'}</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--sq-surface-alt)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--sq-text-muted)] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--sq-text)]" />
          <span>
            {state?.vpnConflictNote ||
              'Android cihazda arxa plan trafikini yoxlamaq üçün VpnService icazəsi tələb olunur. Android sistemində eyni anda yalnız 1 aktiv VPN xidməti işləyə bilər.'}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Connection Inspection */}
        <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold">Tətbiq Bağlantısını Yoxla</h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
              Hansı tətbiqin hansı ünvana bağlandığını daxil edin — sistem fişinq və zərərli C2 domenlərini dərhal qiymətləndirir.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--sq-text-muted)]">Sürətli ssenarilər</div>
            <div className="flex flex-wrap gap-2">
              {NETSHIELD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setAppName(preset.appName);
                    setTarget(preset.target);
                    void handleInspect(preset.appName, preset.target);
                  }}
                  className="min-h-[38px] px-3 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleInspect();
            }}
            className="space-y-3"
          >
            <div>
              <label htmlFor="ns-app-name" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                Tətbiq adı
              </label>
              <input
                id="ns-app-name"
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                placeholder="Məs: Kargo-İzləmə və ya Brauzer"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
              />
            </div>

            <div>
              <label htmlFor="ns-target-domain" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                Qoşulma ünvanı / domen
              </label>
              <input
                id="ns-target-domain"
                type="text"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="Məs: kapita1bank-tesdiq.xyz"
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono placeholder:font-sans placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
              />
            </div>

            <button
              type="submit"
              disabled={inspecting}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              {inspecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Domen Yoxlanılır...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Bağlantını Analiz Et</span>
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Right: Blocked & Inspected Connections History */}
        <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--sq-border)]">
            <div className="inline-flex p-1 bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] rounded-xl">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap ${
                  filterMode === 'all' ? 'bg-[var(--sq-surface)] font-semibold' : 'text-[var(--sq-text-muted)]'
                }`}
              >
                Hamısı ({events.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('blocked')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap ${
                  filterMode === 'blocked' ? 'bg-[var(--sq-surface)] font-semibold' : 'text-[var(--sq-text-muted)]'
                }`}
              >
                Bloklananlar ({events.filter((e) => e.status === 'Bloklandı').length})
              </button>
            </div>

            {events.length > 0 && (
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearLogs()}
                className="min-h-[38px] px-3 rounded-lg border border-[var(--sq-border)] text-xs font-medium text-[var(--sq-text-muted)] hover:text-rose-600 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Tarixçəni Təmizlə</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2" style={{ color: 'var(--sq-accent)' }} />
              <p className="text-xs text-[var(--sq-text-muted)]">Bağlantı tarixçəsi yüklənir...</p>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="py-12 text-center max-w-sm mx-auto">
              <ShieldAlert className="w-8 h-8 text-[var(--sq-text-muted)] mx-auto mb-2 opacity-60" />
              <h4 className="text-sm font-semibold">Qeydə alınmış bağlantı yoxdur</h4>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                Soldakı ssenariləri yoxlayın və ya tətbiqin qoşulduğu domeni test edin.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--sq-border)]">
              {filteredEvents.map((ev) => {
                const blocked = ev.status === 'Bloklandı';
                return (
                  <div key={ev.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold">{ev.appName}</span>
                          <span className="text-xs text-[var(--sq-text-muted)]">→</span>
                          <span className="text-xs font-mono font-medium truncate max-w-[240px]">
                            {ev.domain}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--sq-text-muted)] mt-0.5">
                          Kateqoriya: <span className="font-medium text-[var(--sq-text)]">{ev.category}</span>
                          {' · '}
                          Risk: <span className="font-mono tabular-nums">{ev.riskScore}/100</span>
                          {ev.timestamp ? ` · ${formatShortTime(ev.timestamp)}` : ''}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                          blocked
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {blocked ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{ev.status}</span>
                      </span>
                    </div>

                    <p className="text-xs text-[var(--sq-text-muted)] leading-relaxed">{ev.reason}</p>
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
