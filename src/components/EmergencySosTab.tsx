import { useState } from 'react';
import {
  Siren,
  PhoneCall,
  CreditCard,
  MessageSquareWarning,
  Smartphone,
  ShieldAlert,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';

type IncidentKey = 'card' | 'otp' | 'malware' | 'social';

type RescueStep = {
  id: string;
  phase: 'İlk 60 Saniyə' | 'İlk 5 Dəqiqə' | '24 Saat Ərzində';
  title: string;
  detail: string;
};

type IncidentScenario = {
  key: IncidentKey;
  label: string;
  shortDesc: string;
  Icon: typeof CreditCard;
  steps: RescueStep[];
};

const SCENARIOS: IncidentScenario[] = [
  {
    key: 'card',
    label: 'Kart / CVV Verdim',
    shortDesc: 'Kart nömrəsi, son tarix və ya arxadakı 3 rəqəmli CVV daxil edilib',
    Icon: CreditCard,
    steps: [
      {
        id: 'card-1',
        phase: 'İlk 60 Saniyə',
        title: 'Mobil Bankdan Kartı Dərhal Bloklayın',
        detail: 'Birbank, ABB Mobile, Leo və ya bankınızın tətbiqinə girib kartı "Müvəqqəti blokla / Dondur" düyməsi ilə bağlayın.',
      },
      {
        id: 'card-2',
        phase: 'İlk 60 Saniyə',
        title: 'Onlayn Ödəniş və Transfer Limitini 0 AZN Edin',
        detail: 'Kartı bloklamaq mümkün deyilsə, dərhal "İnternet ödənişləri" və "Kartdan karta köçürmə" limitini sıfırlayın.',
      },
      {
        id: 'card-3',
        phase: 'İlk 5 Dəqiqə',
        title: 'Bankın Rəsmi Çağrı Mərkəzinə Zəng Edin',
        detail: 'Aşağıdakı rəsmi nömrədən operatora kartın komprometasiya olunduğunu deyin və kartı birdəfəlik ləğv etdirin.',
      },
      {
        id: 'card-4',
        phase: '24 Saat Ərzində',
        title: 'Çıxarış və Polis / DİN Müraciəti',
        detail: 'Pul çıxılıbsa, ödəniş qəbzlərinin ekran görüntüsünü saxlayıb 102 və ya yaxın polis bölməsinə rəsmi ərizə verin.',
      },
    ],
  },
  {
    key: 'otp',
    label: 'SMS OTP Kodu Verdim',
    shortDesc: '6 rəqəmli təsdiq kodu və ya 3D Secure şifrəsi qarşı tərəfə deyilib',
    Icon: MessageSquareWarning,
    steps: [
      {
        id: 'otp-1',
        phase: 'İlk 60 Saniyə',
        title: 'Mobil Bank Giriş Şifrəsini və PIN-i Dəyişin',
        detail: 'Fırıldaqçı başqa telefondan hesabınıza daxil ola bilər. Dərhal bank tətbiqinizin şifrəsini yeniləyin.',
      },
      {
        id: 'otp-2',
        phase: 'İlk 60 Saniyə',
        title: 'Aktiv Sessiyaları (Qoşulmuş Cihazları) Bağlayın',
        detail: 'Bank tətbiqinin Ayarlar -> Təhlükəsizlik -> "Digər cihazlardan çıxış et" bölməsindən tanımadığınız cihazı atın.',
      },
      {
        id: 'otp-3',
        phase: 'İlk 5 Dəqiqə',
        title: 'Bankla Əlaqə Saxlayıb Hesabı Müvəqqəti Dondurun',
        detail: 'Aşağıdakı 1-toxunuşlu zəng düymələri ilə bankınıza xəbər verin ki, son 10 dəqiqədə açılan kredit/köçürmə əməliyyatlarını dayandırsınlar.',
      },
      {
        id: 'otp-4',
        phase: '24 Saat Ərzində',
        title: 'Asan İmza / myGov Girişlərini Yoxlayın',
        detail: 'Əgər ASAN və ya SİMA təsdiqi vermisinizsə, adınıza kredit və ya nömrə rəsmiləşdirilmədiyini yoxlayın.',
      },
    ],
  },
  {
    key: 'malware',
    label: '.APK / AnyDesk Qurdum',
    shortDesc: 'WhatsApp-dan gələn faylı quraşdırdım və ya ekran paylaşımı açdım',
    Icon: Smartphone,
    steps: [
      {
        id: 'mal-1',
        phase: 'İlk 60 Saniyə',
        title: 'İnterneti (Wi-Fi və Mobil Data) Dərhal Söndürün!',
        detail: 'Təyyarə rejimini (Airplane Mode) açın ki, zərərli proqram və ya AnyDesk telefonunuzu uzaqdan idarə edə bilməsin.',
      },
      {
        id: 'mal-2',
        phase: 'İlk 5 Dəqiqə',
        title: 'Şübhəli Tətbiqi və AnyDesk/TeamViewer-i Silin',
        detail: 'Ayarlar -> Tətbiqlər bölməsinə girin. İcazə vermirsə, Əlçatanlıq (Accessibility) və Device Admin icazələrini söndürüb silin.',
      },
      {
        id: 'mal-3',
        phase: 'İlk 5 Dəqiqə',
        title: 'Başqa Telefondan Banka Zəng Edib Hesabları Bağlayın',
        detail: 'Zərərli APK SMS-lərinizi oxuya bilər; telefon tam təmizlənənə qədər bank əməliyyatı etməyin.',
      },
      {
        id: 'mal-4',
        phase: '24 Saat Ərzində',
        title: 'Bütün Şifrələri Yeniləyin və Zavod Ayarlarına Qayıdın',
        detail: 'Əgər zərərli tətbiq silinmirsə, şəkilləri kopyalayıb telefonu "Factory Reset" edin və bütün e-poçt/bank şifrələrini dəyişin.',
      },
    ],
  },
  {
    key: 'social',
    label: 'WhatsApp / Telegram Oğurlandı',
    shortDesc: 'Səsvermə linkinə basdım və ya hesabdan çıxarıldım',
    Icon: ShieldAlert,
    steps: [
      {
        id: 'soc-1',
        phase: 'İlk 60 Saniyə',
        title: 'Əlaqəli Cihazları (Linked Devices) Səssizcə Silin',
        detail: 'WhatsApp -> Ayarlar -> Bağlı Cihazlar (və ya Telegram -> Devices) bölməsinə girib tanımadığınız bütün veb/masaüstü sessiyaları çıxarın.',
      },
      {
        id: 'soc-2',
        phase: 'İlk 5 Dəqiqə',
        title: '2 Addımlı Təsdiqləmə (2FA PIN) Qoşun',
        detail: 'Hesabınız hələ sizdədirsə, dərhal 6 rəqəmli əlavə şifrə və e-poçt bərpası təyin edin ki, yenidən ələ keçirilməsin.',
      },
      {
        id: 'soc-3',
        phase: 'İlk 5 Dəqiqə',
        title: 'Yaxınlarınıza Xəbərdarlıq Edin',
        detail: 'Fırıldaqçılar sizin adınızdan kontaktlarınıza "təcili borc pul" mesajı yazır. Zənglə və ya statusla xəbərdar edin.',
      },
      {
        id: 'soc-4',
        phase: '24 Saat Ərzində',
        title: 'SMS ilə Hesabı Geri Qaytarın',
        detail: 'Hesabdan atılmısınızsa, nömrənizi yenidən daxil edib SMS kod alın; haker 2FA qoyubsa 7 günlük sıfırlama sayğacını başladın.',
      },
    ],
  },
];

const EMERGENCY_CONTACTS = [
  { name: 'Polis / DİN', number: '102', note: '24/7 Rəsmi Polis Qaynar Xətti' },
  { name: 'CERT.GOV.AZ (Kiber Mərkəz)', number: '+994124355550', note: 'Təcili: +994 12 435 28 26' },
  { name: 'Kapital Bank / Birbank', number: '196', note: 'Kartın dərhal bloklanması' },
  { name: 'ABB Bank', number: '937', note: '24/7 Çağrı Mərkəzi' },
  { name: 'Unibank', number: '117', note: 'Kart və hesab təhlükəsizliyi' },
  { name: 'Bank of Baku', number: '145', note: 'Təcili dəstək mərkəzi' },
  { name: 'Paşa Bank', number: '*9123', note: 'Şəhər xətti: +994 12 496 50 00' },
  { name: 'Leobank', number: '*7773', note: '24/7 Dəstək mərkəzi' },
  { name: 'Rabitəbank', number: '133', note: 'Müştəri xidmətləri mərkəzi' },
];

export function EmergencySosTab() {
  const [selectedKey, setSelectedKey] = useState<IncidentKey>('card');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);

  const activeScenario = SCENARIOS.find((s) => s.key === selectedKey) || SCENARIOS[0];
  const doneCount = activeScenario.steps.filter((st) => completedIds[st.id]).length;

  function toggleStep(id: string) {
    setCompletedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function copyContactNumber(num: string) {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNumber(num);
      window.setTimeout(() => setCopiedNumber((curr) => (curr === num ? null : curr)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="space-y-6">
      {/* Təcili Xəbərdarlıq Başlığı + Vəziyyət Seçimi */}
      <section className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <Siren className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-rose-800 dark:text-rose-200">
                Panika Etməyin — İlk 5 Dəqiqə Həlledicidir!
              </h2>
              <p className="text-xs sm:text-sm text-rose-800/85 dark:text-rose-200/85 mt-0.5">
                Hansı hadisə baş verdiyini seçin və addımları növbə ilə yerinə yetirin. Zərərin qarşısını dərhal almaq mümkündür.
              </p>
            </div>
          </div>
          <div className="text-xs font-mono font-semibold px-3 py-1.5 rounded-lg bg-[var(--sq-surface)] border border-rose-500/30 self-start sm:self-center shrink-0">
            Tamamlandı: {doneCount} / {activeScenario.steps.length}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SCENARIOS.map((sc) => {
            const active = sc.key === selectedKey;
            const Icon = sc.Icon;
            return (
              <button
                key={sc.key}
                type="button"
                onClick={() => setSelectedKey(sc.key)}
                className={`text-left rounded-xl border p-3.5 transition-all ${
                  active
                    ? 'bg-[var(--sq-surface)] border-rose-600 shadow-sm'
                    : 'bg-[var(--sq-surface)]/75 border-[var(--sq-border)] hover:bg-[var(--sq-surface)]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-rose-600' : 'text-[var(--sq-text-muted)]'}`} />
                  <span>{sc.label}</span>
                </div>
                <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-snug">{sc.shortDesc}</p>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sol: Addım-addım Xilasetmə Planı */}
        <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Xilasetmə Addımları: {activeScenario.label}</h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
              Hər addımı icra etdikdən sonra üzərinə toxunaraq işarələyin.
            </p>
          </div>

          <div className="space-y-3">
            {activeScenario.steps.map((step, idx) => {
              const checked = Boolean(completedIds[step.id]);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleStep(step.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors flex items-start gap-3 ${
                    checked
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-[var(--sq-border)] bg-[var(--sq-surface-alt)] hover:opacity-95'
                  }`}
                >
                  {checked ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-[var(--sq-text-muted)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--sq-surface)] border border-[var(--sq-border)]">
                        <Clock className="w-3 h-3 text-rose-500" />
                        <span>{step.phase}</span>
                      </span>
                      <span className="text-xs font-mono text-[var(--sq-text-muted)]">Addım {idx + 1}</span>
                    </div>
                    <div className={`text-sm font-semibold ${checked ? 'line-through opacity-75' : ''}`}>
                      {step.title}
                    </div>
                    <p className="text-xs text-[var(--sq-text-muted)] leading-relaxed">{step.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sağ: 1-Toxunuşla Rəsmi Zəng Nömrələri */}
        <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold">Rəsmi Bank və Polis Xətləri</h3>
            <p className="text-xs text-[var(--sq-text-muted)] mt-0.5 leading-relaxed">
              Telefonda qırmızı düyməyə basanda zəng ekranı birbaşa açılır; kompüterdəsinizsə yanındakı düymə ilə nömrəni kopyalayın.
            </p>
          </div>

          <div className="divide-y divide-[var(--sq-border)] rounded-xl border border-[var(--sq-border)] overflow-hidden">
            {EMERGENCY_CONTACTS.map((c) => (
              <div
                key={c.name}
                className="p-3.5 bg-[var(--sq-surface)] flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold truncate">{c.name}</div>
                  <div className="text-xs text-[var(--sq-text-muted)] truncate">{c.note}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyContactNumber(c.number)}
                    aria-label={`${c.name} nömrəsini kopyala`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] hover:opacity-85 transition-opacity"
                  >
                    {copiedNumber === c.number ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                    )}
                  </button>
                  <a
                    href={`tel:${c.number}`}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-mono font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>{c.number}</span>
                  </a>
                </div>
              </div>
            ))}
          </div>

          <a
            href="https://cert.gov.az"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-85 transition-opacity"
          >
            <ExternalLink className="w-4 h-4" />
            <span>CERT.GOV.AZ Rəsmi Kiber Mərkəzi</span>
          </a>
        </section>
      </div>
    </div>
  );
}
