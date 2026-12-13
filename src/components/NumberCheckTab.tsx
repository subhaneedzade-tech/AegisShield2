import { useEffect, useState } from 'react';
import {
  Search,
  Phone,
  Loader2,
  AlertCircle,
  Flag,
  CheckCircle2,
  Building2,
  Globe,
  Siren,
} from 'lucide-react';
import type { NumberLookupResult, ThreatCategory } from '../types';
import { RiskRing, getRiskTheme } from './RiskVisuals';

const QUICK_NUMBERS = [
  { label: '+44 7418 390211', value: '+447418390211' },
  { label: '+994 50 991 04 12', value: '+994509910412' },
  { label: '196 (Kapital Bank)', value: '196' },
  { label: '+994 55 210 33 44', value: '+994552103344' },
];

const CATEGORIES: ThreatCategory[] = [
  'Saxta Bank',
  'Dövlət / Polis Adı',
  'Saxta Kargo / SMS',
  'VoIP / Xarici Fırıldaq',
  'Deepfake / Robot Zəng',
];

type NumberCheckTabProps = {
  initialNumber?: string;
  onReportNumber: (phoneNumber: string, category: ThreatCategory, note: string, riskScore: number) => Promise<void>;
  onOpenSos: () => void;
};

export function NumberCheckTab({
  initialNumber = '',
  onReportNumber,
  onOpenSos,
}: NumberCheckTabProps) {
  const [phoneInput, setPhoneInput] = useState(initialNumber);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NumberLookupResult | null>(null);

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportCategory, setReportCategory] = useState<ThreatCategory>('Saxta Bank');
  const [reportNote, setReportNote] = useState('');
  const [isReporting, setIsReporting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);

  const [showTrustForm, setShowTrustForm] = useState(false);
  const [trustOrg, setTrustOrg] = useState('');
  const [isTrusting, setIsTrusting] = useState(false);

  async function checkNumber(targetNumber?: string) {
    const query = (targetNumber ?? phoneInput).trim();
    if (!query) {
      setError('Yoxlamaq üçün telefon nömrəsi daxil edin.');
      return;
    }
    if (targetNumber) setPhoneInput(targetNumber);

    setError(null);
    setIsChecking(true);
    setReportSuccess(false);
    setShowReportForm(false);
    setShowTrustForm(false);

    try {
      const res = await fetch('/api/analyze-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: query }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Nömrə yoxlanarkən xəta baş verdi.');
      }
      setResult(data.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Server xətası.');
    } finally {
      setIsChecking(false);
    }
  }

  useEffect(() => {
    if (initialNumber) {
      setPhoneInput(initialNumber);
      void checkNumber(initialNumber);
    }
  }, [initialNumber]);

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!result) return;
    setIsReporting(true);
    setError(null);
    try {
      await onReportNumber(result.normalizedNumber, reportCategory, reportNote.trim(), 88);
      setReportSuccess(true);
      setShowReportForm(false);
      setReportNote('');
      await checkNumber(result.normalizedNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şikayət göndərilmədi.');
    } finally {
      setIsReporting(false);
    }
  }

  async function handleSubmitTrust(e: React.FormEvent) {
    e.preventDefault();
    if (!result || !trustOrg.trim()) return;
    setIsTrusting(true);
    setError(null);
    try {
      const res = await fetch('/api/threats/trust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: result.normalizedNumber,
          organization: trustOrg.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Təsdiqləmə zamanı xəta baş verdi.');
      }
      setReportSuccess(true);
      setShowTrustForm(false);
      setTrustOrg('');
      await checkNumber(result.normalizedNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Təsdiqləmə göndərilmədi.');
    } finally {
      setIsTrusting(false);
    }
  }

  const theme = result ? getRiskTheme(result.riskLevel) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Nömrə Risk Analizatoru</h2>
        <p className="text-sm text-[var(--sq-text-muted)] mt-1 mb-5">
          Zəng edən nömrənin operatorunu, virtual (VoIP) riskini, rəsmi qurum uyğunluğunu və icma şikayətlərini yoxlayın.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            checkNumber();
          }}
          className="space-y-3"
        >
          <label htmlFor="number-check-input" className="block text-xs font-medium text-[var(--sq-text-muted)]">
            Telefon və ya qısa nömrə
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="number-check-input"
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="Məs: +994 50 123 45 67 və ya 196"
              className="w-full h-12 pl-10 pr-4 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono tabular-nums placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
            />
          </div>

          <button
            type="submit"
            disabled={isChecking}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl disabled:opacity-60 text-sm font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
          >
            {isChecking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Yoxlanılır...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Nömrəni Analiz Et</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-[var(--sq-border)]">
          <span className="block text-xs font-medium text-[var(--sq-text-muted)] mb-2.5">
            Sürətli test nömrələri
          </span>
          <div className="flex flex-wrap gap-2">
            {QUICK_NUMBERS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => checkNumber(item.value)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] hover:opacity-85 text-xs font-mono tabular-nums transition-opacity whitespace-nowrap shrink-0"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </section>

      <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
        {!result && !isChecking && (
          <div className="py-12 px-4 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)] flex items-center justify-center mx-auto mb-4">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold">Nömrə hesabatı gözlənilir</h3>
            <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
              İstənilən yerli və ya xarici nömrəni daxil edin — operator, virtual VoIP riski, rəsmi qurumlar və icma şikayətləri dərhal yoxlanılır.
            </p>
          </div>
        )}

        {isChecking && (
          <div className="py-14 px-4 text-center">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" style={{ color: 'var(--sq-accent)' }} />
            <p className="text-sm text-[var(--sq-text-muted)]">Operator, VoIP siqnalları və icma şikayətləri yoxlanılır...</p>
          </div>
        )}

        {result && theme && !isChecking && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--sq-border)]">
              <RiskRing score={result.riskScore} level={result.riskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${theme.text}`}>
                  <theme.Icon className="w-4 h-4 shrink-0" />
                  <span>{result.riskLevel}</span>
                </div>
                <div className="font-mono tabular-nums text-xl font-bold mt-1">
                  {result.normalizedNumber}
                </div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">{result.aiSummary}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-[var(--sq-text-muted)]">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Ölkə və Operator</span>
                </div>
                <div className="text-sm font-semibold mt-1">{result.country}</div>
                <div className="text-xs text-[var(--sq-text-muted)] mt-0.5">{result.carrierOrType}</div>
              </div>

              <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-[var(--sq-text-muted)]">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Rəsmi Qurum və İcma Statusu</span>
                </div>
                <div className="text-sm font-semibold mt-1">
                  {result.officialMatch.matched
                    ? result.officialMatch.organization
                    : result.communityReportsCount > 0
                      ? `${result.communityReportsCount} şikayət qeydə alınıb`
                      : 'Rəsmi qurum siyahısında yoxdur'}
                </div>
                <div className="text-xs text-[var(--sq-text-muted)] mt-0.5">{result.officialMatch.note}</div>
              </div>
            </div>

            {result.signals.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2">Texniki və İcma Siqnalları</h3>
                <ul className="space-y-2 text-sm">
                  {result.signals.map((sig, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-lg bg-[var(--sq-surface-alt)] px-3.5 py-2.5 text-xs">
                      <span className="text-[var(--sq-text-muted)] font-mono">{i + 1}.</span>
                      <span>{sig}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className={`rounded-xl border p-4 ${theme.surface} ${theme.border}`}>
              <div className={`text-xs font-semibold ${theme.text}`}>Məsləhət</div>
              <p className="text-sm mt-1 leading-relaxed">{result.recommendedAction}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenSos}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Siren className="w-4 h-4" />
                <span>Aldadılmısansa — Təcili SOS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTrustForm((v) => !v);
                  setShowReportForm(false);
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Etibarlı Şirkətdir</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReportForm((v) => !v);
                  setShowTrustForm(false);
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Flag className="w-4 h-4" />
                <span>Şübhəli Kimi Bildir</span>
              </button>

              {reportSuccess && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Baza yeniləndi</span>
                </span>
              )}
            </div>

            {showTrustForm && (
              <form
                onSubmit={handleSubmitTrust}
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-3"
              >
                <div className="text-sm font-semibold">
                  Etibarlı şirkət kimi təsdiqlə ({result.normalizedNumber})
                </div>
                <div>
                  <label htmlFor="trust-org" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1">
                    Şirkət və ya rəsmi qurumun adı
                  </label>
                  <input
                    id="trust-org"
                    type="text"
                    required
                    value={trustOrg}
                    onChange={(e) => setTrustOrg(e.target.value)}
                    placeholder="Məs: Microsoft Support, Wolt, Trendyol..."
                    className="w-full h-11 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] px-3 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isTrusting}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                  >
                    {isTrusting ? 'Yadda saxlanılır...' : 'Etibarlı Kimi Təsdiqlə'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTrustForm(false)}
                    className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium text-[var(--sq-text-muted)]"
                  >
                    Ləğv et
                  </button>
                </div>
              </form>
            )}

            {showReportForm && (
              <form
                onSubmit={handleSubmitReport}
                className="rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-4 space-y-3"
              >
                <div className="text-sm font-semibold">
                  Nömrəni icma bazasına bildir ({result.normalizedNumber})
                </div>
                <div>
                  <label htmlFor="report-category" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1">
                    Fırıldaqçılıq kateqoriyası
                  </label>
                  <select
                    id="report-category"
                    value={reportCategory}
                    onChange={(e) => setReportCategory(e.target.value as ThreatCategory)}
                    className="w-full h-11 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] px-3 text-sm"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="report-note" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1">
                    Qısa izah (nə dedi / nə istədi?)
                  </label>
                  <textarea
                    id="report-note"
                    rows={2}
                    required
                    value={reportNote}
                    onChange={(e) => setReportNote(e.target.value)}
                    placeholder="Məs: Özünü bank əməkdaşı kimi təqdim edib SMS kod istədi..."
                    className="w-full rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] p-2.5 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isReporting}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                  >
                    {isReporting ? 'Göndərilir...' : 'Bazaya Göndər'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReportForm(false)}
                    className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-medium text-[var(--sq-text-muted)]"
                  >
                    Ləğv et
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
