import type { NotificationShieldResult, NotificationSource, RiskLevel } from '../types';

const NOTIF_STORAGE_KEY = 'aegis_notif_shield_logs_v1';

const OFFICIAL_HOSTS = [
  'kapitalbank.az',
  'birbank.az',
  'abb-bank.az',
  'ibar.az',
  'pashabank.az',
  'unibank.az',
  'leobank.az',
  'm10.az',
  'azerpost.az',
  'asan.gov.az',
  'mygov.az',
  'e-gov.az',
  'mia.gov.az',
];

function normalizeAzText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ə/g, 'e')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ğ/g, 'g')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's');
}

function normalizeHostHomoglyphs(host: string): string {
  return host
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/rn/g, 'm')
    .replace(/-/g, '');
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];
  const bareDomains = text.match(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:xyz|top|click|tk|ml|ga|cf|gq|apk|az|com|info|icu)\b(?:\/[^\s<>"']*)?/gi) || [];
  return Array.from(new Set([...matches, ...bareDomains]));
}

export function analyzeNotificationLocally(
  sourceApp: NotificationSource,
  senderTitle: string,
  messageText: string
): NotificationShieldResult {
  const cleanSender = senderTitle.trim() || sourceApp;
  const cleanMessage = messageText.trim();
  const normMsg = normalizeAzText(`${cleanSender} ${cleanMessage}`);

  const detectedThreats: NotificationShieldResult['detectedThreats'] = [];
  let riskScore = 6;

  // 1. OTP / CVV / PIN / Card harvesting detection
  const otpPatterns = [
    /\botp\b/,
    /tesdiq kod/,
    /sms kod/,
    /\bcvv\b/,
    /\bcvc\b/,
    /pin kod/,
    /3d secure/,
    /\b\d\s*reqemli kod/,
    /sifrenizi.*(gonder|yazin|deyin|daxil et)/,
    /kodu.*(gonder|yazin|paylas|deyin|tesdiqle)/,
    /kart.*(melumat|nomre|bitme tarixi|kodu)/,
  ];
  const hasOtpDemand = otpPatterns.some((re) => re.test(normMsg));
  const hasPassiveBankOtpNote =
    /hec kime.*(vermeyin|demeyin|paylasmayin)/.test(normMsg) ||
    /bank emekdasi.*(kod|sifre).*istemir/.test(normMsg);

  if (hasOtpDemand && !hasPassiveBankOtpNote) {
    riskScore += 52;
    detectedThreats.push({
      title: 'OTP / Təsdiq Kodu və ya Kart Məlumatı Tələbi',
      severity: 'Yüksək',
      detail:
        'Bildiriş mətni SMS təsdiq kodu (OTP), şifrə və ya bank kartı rekvizitlərini ələ keçirməyə çalışır.',
    });
  }

  // 2. Panic / Urgency / Threat framing
  const panicSignals = [
    'hesabiniz bloklandi',
    'bloklanacaq',
    'dondurulacaq',
    'mehdudlasdirildi',
    'son xeberdarliq',
    'cerime',
    'polis',
    'mehkeme',
    'icra',
    'tecili',
    'derhal',
    '15 deqiqe',
    '30 deqiqe',
    '24 saat erzinde',
  ];
  const matchedPanic = panicSignals.filter((sig) => normMsg.includes(sig));
  if (matchedPanic.length > 0) {
    riskScore += matchedPanic.length >= 2 ? 32 : 20;
    detectedThreats.push({
      title: 'Psixoloji Təzyiq və Tələsdirmə Taktikası',
      severity: matchedPanic.length >= 2 ? 'Yüksək' : 'Orta',
      detail:
        'Hesabın bloklanması, cərimə və ya "təcili" tədbir tələbi ilə istifadəçini düşünülməmiş klikə məcbur etmə əlaməti aşkarlandı.',
    });
  }

  // 3. Social engineering lures (Parcel, Bank impersonation, Voting, Remote control)
  const remoteControlHits = ['anydesk', 'teamviewer', 'rustdesk', 'quicksupport'].filter((k) =>
    normMsg.includes(k)
  );
  if (remoteControlHits.length > 0) {
    riskScore += 58;
    detectedThreats.push({
      title: 'Uzaqdan İdarəetmə Tətbiqi Tələsi',
      severity: 'Yüksək',
      detail: `Bildirişdə uzaqdan ekran nəzarəti (${remoteControlHits.join(', ')}) yükləmək istənilir.`,
    });
  }

  const lureSignals = [
    { key: 'baglama', label: 'Saxta kargo / bağlama bildirişi' },
    { key: 'gomruk', label: 'Saxta gömrük rüsumu tələbi' },
    { key: 'azerpoct', label: 'Poçt / çatdırılma adı ilə tələ' },
    { key: 'ses ver', label: 'Telegram / WhatsApp saxta səsvermə linki' },
    { key: 'hediyye', label: 'Pulsuz hədiyyə / uduş şirnikləndirməsi' },
    { key: 'kompensasiya', label: 'Saxta dövlət / bank kompensasiyası' },
    { key: 'musabiqe', label: 'Saxta müsabiqə / səsvermə tələsi' },
  ];
  const matchedLures = lureSignals.filter((l) => normMsg.includes(l.key));
  if (matchedLures.length > 0) {
    riskScore += Math.min(34, matchedLures.length * 18);
    detectedThreats.push({
      title: 'Sosial Mühəndislik / Saxta Ssenari',
      severity: matchedLures.length >= 2 || hasOtpDemand ? 'Yüksək' : 'Orta',
      detail: matchedLures.map((m) => m.label).join('; ') + '.',
    });
  }

  // 4. Embedded URL & Lookalike Domain Inspection (Strictly local)
  const urls = extractUrlsFromText(cleanMessage);
  const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.icu', '.buzz', '.work'];
  const shorteners = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'clck.ru'];
  const brandWords = ['kapital', 'birbank', 'abb', 'pasha', 'unibank', 'azerpost', 'mygov', 'asan', 'gomruk'];

  for (const rawUrl of urls) {
    const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    try {
      const u = new URL(candidate);
      const host = u.hostname.toLowerCase();
      const isOfficial = OFFICIAL_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));

      if (u.pathname.toLowerCase().endsWith('.apk')) {
        riskScore += 62;
        detectedThreats.push({
          title: 'Birbaşa APK Yükləmə Linki',
          severity: 'Yüksək',
          detail: `Bildiriş içində birbaşa zərərli ola biləcək APK fayl linki var (${host}).`,
        });
      } else if (!isOfficial) {
        const normHost = normalizeHostHomoglyphs(host);
        const lookalikeBrand = brandWords.find((b) => host.includes(b) || normHost.includes(b));
        if (lookalikeBrand) {
          riskScore += 56;
          detectedThreats.push({
            title: 'Saxta / Oxşadılmış Brend Linki',
            severity: 'Yüksək',
            detail: `Linkdəki "${host}" ünvanı rəsmi "${lookalikeBrand}" xidmətini təqlid edir.`,
          });
        } else if (shorteners.some((s) => host === s || host.endsWith(`.${s}`))) {
          riskScore += 30;
          detectedThreats.push({
            title: 'Qısaldılmış Gizli Link',
            severity: 'Orta',
            detail: `"${host}" əsl hədəf saytı gizlədən qısa linkdir.`,
          });
        } else if (suspiciousTlds.some((tld) => host.endsWith(tld))) {
          riskScore += 36;
          detectedThreats.push({
            title: 'Şübhəli Domen Zonası',
            severity: 'Yüksək',
            detail: `"${host}" tez-tez fişinq kampaniyalarında istifadə edilən domen sonluğuna malikdir.`,
          });
        }
      }
    } catch {
      // Ignore malformed token
    }
  }

  // Bank impersonation via non-bank channels (WhatsApp / Telegram)
  if (
    (sourceApp === 'WhatsApp' || sourceApp === 'Telegram') &&
    ['kapital', 'birbank', 'abb', 'bank', 'm10'].some((b) => normMsg.includes(b)) &&
    (hasOtpDemand || matchedPanic.length > 0 || urls.length > 0)
  ) {
    riskScore += 22;
    detectedThreats.push({
      title: `Qeyri-Rəsmi Kanal (${sourceApp}) İlə Bank İddiası`,
      severity: 'Yüksək',
      detail: `Banklar ${sourceApp} üzərindən bloklanma xəbərdarlığı göndərib kod və ya link təsdiqi istəmir.`,
    });
  }

  const finalScore = Math.min(100, Math.max(4, riskScore));
  const riskLevel: RiskLevel =
    finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

  let verdict = 'Bildiriş təhlükəsiz görünür';
  let recommendedAction =
    'Hər hansı OTP tələbi və ya şübhəli link aşkarlanmadı. Yenə də tanımadığınız nömrələrə kod paylaşmayın.';

  if (riskLevel === 'Yüksək Risk') {
    verdict = hasOtpDemand
      ? 'OTP / Fişinq Təhlükəsi — Açmadan Silin!'
      : 'Yüksək Fırıldaqçılıq Riski — Klikləməyin!';
    recommendedAction =
      'Bildirişdəki linkə klikləməyin və təsdiq kodunu (OTP) heç kimə göndərməyin. Şübhəniz varsa rəsmi bank tətbiqini özünüz açın.';
  } else if (riskLevel === 'Şübhəli') {
    verdict = 'Şübhəli Bildiriş — Açmazdan Əvvəl Yoxlayın';
    recommendedAction =
      'Mesajda tələsdirmə və ya gizli link əlaməti var. Göndərənin kimliyini ayrıca zəng edərək təsdiqləyin.';
  }

  return {
    id: `notif-${Date.now()}`,
    sourceApp,
    senderTitle: cleanSender,
    messageText: cleanMessage,
    riskScore: finalScore,
    riskLevel,
    verdict,
    detectedThreats,
    recommendedAction,
    analyzedAt: new Date().toISOString(),
    analyzedOnDeviceOnly: true,
  };
}

export function loadNotificationShieldLogs(): NotificationShieldResult[] {
  try {
    const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNotificationShieldLog(entry: NotificationShieldResult): NotificationShieldResult[] {
  const existing = loadNotificationShieldLogs();
  const next = [entry, ...existing].slice(0, 30);
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors safely
  }
  return next;
}

export function clearNotificationShieldLogs(): void {
  try {
    localStorage.removeItem(NOTIF_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
