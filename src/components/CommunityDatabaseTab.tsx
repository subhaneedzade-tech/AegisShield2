import { useState } from 'react';
import { Search, ShieldAlert, Clock, ChevronRight, X } from 'lucide-react';
import type { ThreatCategory, ThreatRecord, VoiceAnalysisResult } from '../types';
import { getRiskTheme } from './RiskVisuals';

const FILTER_CATEGORIES: Array<'Hamısı' | ThreatCategory> = [
  'Hamısı',
  'Saxta Bank',
  'Dövlət / Polis Adı',
  'Saxta Kargo / SMS',
  'VoIP / Xarici Fırıldaq',
];

type CommunityDatabaseTabProps = {
  threats: ThreatRecord[];
  history: VoiceAnalysisResult[];
  onInspectNumber: (phoneNumber: string) => void;
};

export function CommunityDatabaseTab({
  threats,
  history,
  onInspectNumber,
}: CommunityDatabaseTabProps) {
  const [subTab, setSubTab] = useState<'threats' | 'history'>('threats');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'Hamısı' | ThreatCategory>('Hamısı');
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<VoiceAnalysisResult | null>(null);

  const filteredThreats = threats.filter((item) => {
    const matchesCat = activeCategory === 'Hamısı' || item.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.phoneNumber.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  function formatDate(iso: string) {
    try {
      return new Intl.DateTimeFormat('az-AZ', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex p-1 bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubTab('threats')}
            className={`min-h-[44px] px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'threats' ? 'bg-[var(--sq-surface)] shadow-sm' : 'text-[var(--sq-text-muted)]'
            }`}
          >
            İcma Təhlükə Bazası ({threats.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[44px] px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'history' ? 'bg-[var(--sq-surface)] shadow-sm' : 'text-[var(--sq-text-muted)]'
            }`}
          >
            Skan Tarixçəm ({history.length})
          </button>
        </div>

        {subTab === 'threats' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nömrə və ya açar söz axtar..."
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
            />
          </div>
        )}
      </div>

      {subTab === 'threats' && (
        <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] overflow-hidden">
          <div className="p-4 border-b border-[var(--sq-border)] flex items-center gap-2 overflow-x-auto">
            {FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory === cat
                    ? ''
                    : 'bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)] hover:opacity-85'
                }`}
                style={
                  activeCategory === cat
                    ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
                    : undefined
                }
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredThreats.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--sq-text-muted)]">
              Axtarışa uyğun təhlükəli nömrə tapılmadı.
            </div>
          ) : (
            <div className="divide-y divide-[var(--sq-border)]">
              {filteredThreats.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--sq-surface-alt)]/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums text-base font-bold">
                        {item.phoneNumber}
                      </span>
                      <span className="text-[var(--sq-text-muted)]" aria-hidden="true">·</span>
                      <span className="text-xs font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{item.category}</span>
                      </span>
                    </div>
                    <p className="text-sm text-[var(--sq-text-muted)] leading-relaxed">{item.note}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sq-text-muted)] pt-0.5">
                      <span className="font-mono tabular-nums">{item.reportCount} şikayət</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Risk: {item.riskScore}%</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(item.lastReportedAt)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectNumber(item.phoneNumber)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-85"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Nömrəni Yoxla</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {subTab === 'history' && (
        <section className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] overflow-hidden">
          {history.length === 0 ? (
            <div className="p-10 text-center">
              <Clock className="w-8 h-8 text-[var(--sq-text-muted)] opacity-50 mx-auto mb-2.5" />
              <p className="text-sm font-medium">Tarixçə qeydi yoxdur</p>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1">
                Saxlanılan təhlükəsizlik hesabatlarınız burada göstərilir.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--sq-border)]">
              {history.map((item) => {
                const theme = getRiskTheme(item.riskLevel);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedHistoryItem(item)}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[var(--sq-surface-alt)] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${theme.text}`}>
                          <theme.Icon className="w-3.5 h-3.5" />
                          <span>{item.riskLevel}</span>
                        </span>
                        <span className="text-[var(--sq-text-muted)]" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-xs font-semibold">
                          {item.riskScore}%
                        </span>
                        {item.callerNumber && (
                          <>
                            <span className="text-[var(--sq-text-muted)]" aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-xs text-[var(--sq-text-muted)]">
                              {item.callerNumber}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-semibold truncate">
                        {item.detectedIntent}
                      </div>
                      <div className="text-xs text-[var(--sq-text-muted)]">
                        {formatDate(item.createdAt)} · {item.inputMode === 'audio' ? 'Səs yazısı' : 'Mətn ssenarisi'}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {selectedHistoryItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedHistoryItem(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-[var(--sq-surface)] rounded-t-3xl sm:rounded-2xl border border-[var(--sq-border)] max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1.5 bg-[var(--sq-border)] rounded-full mx-auto my-3" aria-hidden="true" />
            <div className="px-5 py-4 border-b border-[var(--sq-border)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">
                  {selectedHistoryItem.detectedIntent}
                </div>
                <div className="text-xs text-[var(--sq-text-muted)] font-mono tabular-nums">
                  Risk: {selectedHistoryItem.riskScore}% · {formatDate(selectedHistoryItem.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistoryItem(null)}
                aria-label="Bağla"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--sq-text-muted)] hover:bg-[var(--sq-surface-alt)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-sm">
              <p className="leading-relaxed text-[var(--sq-text-muted)]">{selectedHistoryItem.summary}</p>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-[var(--sq-surface-alt)] p-3">
                  <div className="text-[var(--sq-text-muted)]">Tərəddüd</div>
                  <div className="font-semibold mt-0.5">
                    {selectedHistoryItem.voiceMetrics.hesitationLevel}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--sq-surface-alt)] p-3">
                  <div className="text-[var(--sq-text-muted)]">Psixoloji təzyiq</div>
                  <div className="font-semibold mt-0.5">
                    {selectedHistoryItem.voiceMetrics.pressureLevel}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-[var(--sq-surface-alt)] p-3.5 text-xs leading-relaxed">
                <div className="font-semibold mb-1">Tövsiyə</div>
                {selectedHistoryItem.recommendedAction}
              </div>
              {selectedHistoryItem.transcript && (
                <div>
                  <div className="text-xs font-medium text-[var(--sq-text-muted)] mb-1">Transkripsiya</div>
                  <p className="text-xs bg-[var(--sq-surface-alt)] rounded-xl p-3.5 leading-relaxed">
                    {selectedHistoryItem.transcript}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
