import { useState } from 'react';
import {
  BellRing,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Info,
  AlertTriangle,
} from 'lucide-react';
import type { NotificationShieldResult, NotificationSource } from '../types';
import {
  analyzeNotificationLocally,
  clearNotificationShieldLogs,
  loadNotificationShieldLogs,
  saveNotificationShieldLog,
} from '../utils/onDeviceShield';
import { RiskRing, getRiskTheme } from './RiskVisuals';

const NOTIFICATION_SOURCES: NotificationSource[] = [
  'Bank Bildirişi',
  'SMS',
  'WhatsApp',
  'Telegram',
];

const NOTIF_PRESETS: Array<{
  label: string;
  sourceApp: NotificationSource;
  senderTitle: string;
  messageText: string;
}> = [
  {
    label: 'Saxta Bloklanma (OTP)',
    sourceApp: 'Bank Bildirişi',
    senderTitle: 'Bank Təhlükəsizlik',
    messageText: 'Hesabınız bloklandı! Təcili təsdiq kodunuzu göndərin.',
  },
  {
    label: 'Saxta Kargo SMS',
    sourceApp: 'SMS',
    senderTitle: 'Azerpost-Kargo',
    messageText: 'Bağlamanız gömrükdə saxlanıldı. Dərhal ödəniş üçün açın: https://az3rpost-gomruk.xyz',
  },
  {
    label: 'Telegram Səsvermə',
    sourceApp: 'Telegram',
    senderTitle: 'Tanış İstifadəçi',
    messageText: 'Salam, müsabiqədə mənə səs ver: https://bit.ly/musabiqe-ses-ver',
  },
  {
    label: 'Rəsmi Bank SMS',
    sourceApp: 'SMS',
    senderTitle: 'KapitalBank',
    messageText: 'Kartınızdan 18.50 AZN ödəniş edildi. Təsdiq kodunu heç kimə verməyin.',
  },
];

function formatNotifTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function NotificationShieldPanel() {
  const [sourceApp, setSourceApp] = useState<NotificationSource>('Bank Bildirişi');
  const [senderTitle, setSenderTitle] = useState('');
  const [messageText, setMessageText] = useState('');
  const [activeResult, setActiveResult] = useState<NotificationShieldResult | null>(null);
  const [logs, setLogs] = useState<NotificationShieldResult[]>(() => loadNotificationShieldLogs());
  const [error, setError] = useState<string | null>(null);

  function runLocalAnalysis(
    overrideSource?: NotificationSource,
    overrideSender?: string,
    overrideMessage?: string
  ) {
    const src = overrideSource ?? sourceApp;
    const snd = overrideSender ?? senderTitle;
    const msg = (overrideMessage ?? messageText).trim();
    if (!msg) {
      setError('Analiz etmək üçün bildiriş mətnini daxil edin.');
      return;
    }
    setError(null);
    const evaluated = analyzeNotificationLocally(src, snd, msg);
    setActiveResult(evaluated);
    const updated = saveNotificationShieldLog(evaluated);
    setLogs(updated);
  }

  function handleClearHistory() {
    clearNotificationShieldLogs();
    setLogs([]);
  }

  const theme = activeResult ? getRiskTheme(activeResult.riskLevel) : null;

  return (
    <div className="space-y-5">
      {/* Privacy Guarantee & Android Permission Banner */}
      <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold">AEGIS Notification Shield — Bildiriş Qoruyucusu</h2>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  100% Cihazdaxili Analiz
                </span>
              </div>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                SMS, WhatsApp, Telegram və bank bildirişlərindəki OTP oğurluğu və fişinq tələlərini açmazdan əvvəl aşkarlayın. Mətnlər heç vaxt serverə göndərilmir.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--sq-surface-alt)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--sq-text-muted)] leading-relaxed">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--sq-text)]" />
          <span>
            Android cihazda canlı işləməsi üçün <strong className="text-[var(--sq-text)]">NotificationListenerService</strong> (Bildirişlərə giriş) icazəsi istifadəçi tərəfindən verilməlidir. Bütün analiz yalnız cihazın özündə icra olunur.
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: On-Device Notification Analyzer */}
        <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold">Bildirişi Açmadan Yoxla</h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
              Gələn bildiriş mətnini bura yapışdırın və ya nümunə ssenari seçin.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--sq-text-muted)]">Nümunə bildirişlər</div>
            <div className="flex flex-wrap gap-2">
              {NOTIF_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setSourceApp(preset.sourceApp);
                    setSenderTitle(preset.senderTitle);
                    setMessageText(preset.messageText);
                    runLocalAnalysis(preset.sourceApp, preset.senderTitle, preset.messageText);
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
              runLocalAnalysis();
            }}
            className="space-y-3"
          >
            <div>
              <div className="text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">Bildiriş mənbəyi</div>
              <div className="grid grid-cols-2 gap-2">
                {NOTIFICATION_SOURCES.map((src) => {
                  const selected = sourceApp === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSourceApp(src)}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-[var(--sq-accent)] bg-[var(--sq-surface-alt)] font-semibold'
                          : 'border-[var(--sq-border)] text-[var(--sq-text-muted)] hover:opacity-85'
                      }`}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="notif-sender" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                Göndərən başlığı (istəyə bağlı)
              </label>
              <input
                id="notif-sender"
                type="text"
                value={senderTitle}
                onChange={(e) => setSenderTitle(e.target.value)}
                placeholder="Məs: Bank Təhlükəsizlik və ya +994..."
                className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
              />
            </div>

            <div>
              <label htmlFor="notif-body" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                Bildiriş mətni
              </label>
              <textarea
                id="notif-body"
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Məs: Hesabınız bloklandı! Təcili təsdiq kodunuzu göndərin."
                className="w-full p-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30 resize-y"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Cihazda Analiz Et</span>
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
        </section>

        {/* Right: Pre-Open Verdict & Local Log */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
            {!activeResult || !theme ? (
              <div className="py-10 px-4 text-center max-w-md mx-auto">
                <BellRing className="w-8 h-8 text-[var(--sq-text-muted)] mx-auto mb-3 opacity-70" />
                <h3 className="text-base font-semibold">Bildiriş xəbərdarlığı burada görünəcək</h3>
                <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
                  Soldakı nümunələrdən birini yoxlayın — AEGIS bildirişi açmadan əvvəl OTP istəyini, saxta bank tələsini və gizli linkləri yerindəcə göstərir.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[var(--sq-border)]">
                  <RiskRing score={activeResult.riskScore} level={activeResult.riskLevel} />
                  <div className="flex-1 min-w-0">
                    <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${theme.text}`}>
                      <theme.Icon className="w-4 h-4 shrink-0" />
                      <span>{activeResult.riskLevel}</span>
                      <span className="text-[var(--sq-text-muted)] font-normal">·</span>
                      <span className="text-[var(--sq-text)] truncate">
                        {activeResult.sourceApp} ({activeResult.senderTitle})
                      </span>
                    </div>
                    <div className="text-base font-semibold mt-1">{activeResult.verdict}</div>
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Serverə göndərilmədən cihazda yoxlanıldı</span>
                    </div>
                  </div>
                </div>

                {activeResult.detectedThreats.length > 0 ? (
                  <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl">
                    {activeResult.detectedThreats.map((threat, i) => (
                      <div key={i} className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold inline-flex items-center gap-1.5">
                            {threat.severity === 'Yüksək' ? (
                              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            )}
                            <span>{threat.title}</span>
                          </span>
                          <span
                            className={`text-xs font-bold shrink-0 ${
                              threat.severity === 'Yüksək'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {threat.severity}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--sq-text-muted)] leading-relaxed">{threat.detail}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] px-4 py-3 text-xs text-[var(--sq-text-muted)]">
                    Heç bir OTP tələbi, saxta domen və ya psixoloji təzyiq əlaməti tapılmadı.
                  </div>
                )}

                <div className={`rounded-xl border p-4 ${theme.surface} ${theme.border}`}>
                  <div className={`text-xs font-semibold ${theme.text}`}>Tövsiyə</div>
                  <p className="text-sm mt-1 leading-relaxed">{activeResult.recommendedAction}</p>
                </div>
              </div>
            )}
          </div>

          {/* Local On-Device History */}
          {logs.length > 0 && (
            <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--sq-border)]">
                <h3 className="text-sm font-semibold">Yerli Bildiriş Tarixçəsi ({logs.length})</h3>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="min-h-[36px] px-3 rounded-lg border border-[var(--sq-border)] text-xs font-medium text-[var(--sq-text-muted)] hover:text-rose-600 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Təmizlə</span>
                </button>
              </div>

              <div className="divide-y divide-[var(--sq-border)]">
                {logs.slice(0, 8).map((item) => {
                  const t = getRiskTheme(item.riskLevel);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveResult(item)}
                      className="w-full text-left py-3 first:pt-1 last:pb-1 hover:opacity-85 transition-opacity space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">
                          {item.sourceApp} · {item.senderTitle}
                        </span>
                        <span className={`text-xs font-semibold shrink-0 ${t.text}`}>
                          {item.riskLevel} ({item.riskScore}%)
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sq-text-muted)] line-clamp-1">{item.messageText}</p>
                      <div className="text-[11px] text-[var(--sq-text-muted)]">
                        {formatNotifTime(item.analyzedAt)} · Yalnız cihazda saxlanılır
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
