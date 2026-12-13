import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import dns from 'dns';
import fs from 'fs';
import path from 'path';
import tls from 'tls';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const THREATS_FILE = path.join(DATA_DIR, 'threats.json');
const TRUSTED_FILE = path.join(DATA_DIR, 'trusted.json');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const SITE_REPORTS_FILE = path.join(DATA_DIR, 'site_reports.json');
const EMAIL_REPORTS_FILE = path.join(DATA_DIR, 'email_reports.json');
const NETSHIELD_FILE = path.join(DATA_DIR, 'netshield_logs.json');
const APP_WATCH_FILE = path.join(DATA_DIR, 'app_watch.json');

type SiteReportRecord = {
  domain: string;
  complaints: number;
  trusted: boolean;
  note: string;
  updatedAt: string;
};

type EmailReportRecord = {
  email: string;
  complaints: number;
  trusted: boolean;
  note: string;
  updatedAt: string;
};

type TrustedRecord = {
  phoneNumber: string;
  organization: string;
  addedAt: string;
};

type ThreatCategory =
  | 'Saxta Bank'
  | 'Dövlət / Polis Adı'
  | 'Saxta Kargo / SMS'
  | 'VoIP / Xarici Fırıldaq'
  | 'Deepfake / Robot Zəng';

type ThreatRecord = {
  id: string;
  phoneNumber: string;
  category: ThreatCategory;
  riskScore: number;
  reportCount: number;
  lastReportedAt: string;
  note: string;
  source: 'icma' | 'ai_scan';
};

type VoiceAnalysisResult = {
  id: string;
  createdAt: string;
  callerNumber?: string;
  riskScore: number;
  riskLevel: 'Təhlükəsiz' | 'Şübhəli' | 'Yüksək Risk';
  detectedIntent: string;
  summary: string;
  transcript: string;
  voiceMetrics: {
    clarityScore: number;
    clarityNote: string;
    hesitationLevel: 'Aşağı' | 'Orta' | 'Yüksək';
    hesitationDetail: string;
    pressureLevel: 'Yoxdur' | 'Orta' | 'Güclü';
    pressureDetail: string;
    syntheticVoiceRisk: 'Təbii insan səsi' | 'Şübhəli səs' | 'Yüksək AI ehtimalı';
    syntheticDetail: string;
  };
  redFlags: Array<{
    title: string;
    severity: 'Orta' | 'Yüksək';
    evidence: string;
  }>;
  recommendedAction: string;
  inputMode: 'audio' | 'text';
};

const INITIAL_THREATS: ThreatRecord[] = [
  {
    id: 'thr-1',
    phoneNumber: '+447418390211',
    category: 'Saxta Bank',
    riskScore: 94,
    reportCount: 28,
    lastReportedAt: '2026-11-28T08:15:00.000Z',
    note: 'Özünü yerli bankın təhlükəsizlik şöbəsi kimi təqdim edib 6 rəqəmli SMS OTP kodu və kartın CVV nömrəsini tələb edib.',
    source: 'icma',
  },
  {
    id: 'thr-2',
    phoneNumber: '+37126891402',
    category: 'VoIP / Xarici Fırıldaq',
    riskScore: 89,
    reportCount: 17,
    lastReportedAt: '2026-11-28T06:40:00.000Z',
    note: 'Xarici VoIP xətti üzərindən investisiya platforması adı ilə təcili ödəniş tələb edib.',
    source: 'icma',
  },
  {
    id: 'thr-3',
    phoneNumber: '+994509910412',
    category: 'Dövlət / Polis Adı',
    riskScore: 91,
    reportCount: 14,
    lastReportedAt: '2026-11-27T19:20:00.000Z',
    note: 'Adına cinayət işi açıldığı deyilərək qorxu yaradılıb və hesabı "qorumaq" üçün köçürmə istənilib.',
    source: 'ai_scan',
  },
  {
    id: 'thr-4',
    phoneNumber: '+994558127730',
    category: 'Saxta Kargo / SMS',
    riskScore: 82,
    reportCount: 11,
    lastReportedAt: '2026-11-27T14:10:00.000Z',
    note: 'Bağlamanın gömrükdə qaldığını deyib saxta ödəniş linkinə yönləndirməyə çalışıb.',
    source: 'icma',
  },
];

const INITIAL_SITE_REPORTS: SiteReportRecord[] = [
  {
    domain: 'kapital-bank-tesdiq.xyz',
    complaints: 34,
    trusted: false,
    note: 'Saxta bank səhifəsi — SMS OTP və kart CVV məlumatlarını oğurlamaq üçün istifadə olunur.',
    updatedAt: '2026-11-28T07:00:00.000Z',
  },
  {
    domain: 'azerpost-gomruk.top',
    complaints: 21,
    trusted: false,
    note: 'Saxta gömrük ödənişi və zərərli .apk yükləmə tələsi.',
    updatedAt: '2026-11-28T05:30:00.000Z',
  },
];

const INITIAL_EMAIL_REPORTS: EmailReportRecord[] = [
  {
    email: 'kapitalbank.tesdiq@gmail.com',
    complaints: 19,
    trusted: false,
    note: 'Rəsmi bank adı ilə pulsuz Gmail ünvanından SMS OTP və kart məlumatı istəyib.',
    updatedAt: '2026-12-10T09:20:00.000Z',
  },
  {
    email: 'azerpost.gomruk@mail.ru',
    complaints: 15,
    trusted: false,
    note: 'Bağlama rüsumu adı ilə saxta ödəniş linki göndərən ünvan.',
    updatedAt: '2026-12-09T16:45:00.000Z',
  },
  {
    email: 'security@birbank-verify.xyz',
    complaints: 27,
    trusted: false,
    note: 'Saxta təhlükəsizlik bildirişi ilə hesab şifrəsi oğurlamağa çalışıb.',
    updatedAt: '2026-12-11T12:10:00.000Z',
  },
];

function ensureDataFiles(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(THREATS_FILE)) {
    fs.writeFileSync(THREATS_FILE, JSON.stringify(INITIAL_THREATS, null, 2), 'utf-8');
  }
  if (!fs.existsSync(TRUSTED_FILE)) {
    fs.writeFileSync(TRUSTED_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
  if (!fs.existsSync(HISTORY_FILE)) {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
  if (!fs.existsSync(SITE_REPORTS_FILE)) {
    fs.writeFileSync(SITE_REPORTS_FILE, JSON.stringify(INITIAL_SITE_REPORTS, null, 2), 'utf-8');
  }
  if (!fs.existsSync(EMAIL_REPORTS_FILE)) {
    fs.writeFileSync(EMAIL_REPORTS_FILE, JSON.stringify(INITIAL_EMAIL_REPORTS, null, 2), 'utf-8');
  }
  if (!fs.existsSync(NETSHIELD_FILE)) {
    fs.writeFileSync(
      NETSHIELD_FILE,
      JSON.stringify(
        {
          enabled: true,
          events: [
            {
              id: 'net-1',
              appName: 'Kargo-İzləmə.apk',
              domain: 'kapita1bank-tesdiq.xyz',
              url: 'https://kapita1bank-tesdiq.xyz/otp',
              status: 'Bloklandı',
              category: 'Phishing',
              riskScore: 94,
              reason: 'Oxşadılmış bank domeni (kapitalbank.az təqlidi) arxa plan bağlantısında bloklandı.',
              timestamp: '2026-12-12T02:45:00.000Z',
            },
            {
              id: 'net-2',
              appName: 'Pulsuz-Booster',
              domain: 'track-otp-gate.top',
              url: 'https://track-otp-gate.top/collect',
              status: 'Bloklandı',
              category: 'Malware / C2',
              riskScore: 91,
              reason: 'Şübhəli .top domeni və OTP toplama komanda serveri əlaməti bloklandı.',
              timestamp: '2026-12-12T02:10:00.000Z',
            },
            {
              id: 'net-3',
              appName: 'Birbank',
              domain: 'birbank.az',
              url: 'https://birbank.az',
              status: 'İcazə Verildi',
              category: 'Etibarlı',
              riskScore: 4,
              reason: 'Təsdiqlənmiş rəsmi bank domeni.',
              timestamp: '2026-12-12T01:55:00.000Z',
            },
          ],
        },
        null,
        2
      ),
      'utf-8'
    );
  }
  if (!fs.existsSync(APP_WATCH_FILE)) {
    const initialAppWatch = [
      {
        id: 'app-kargo',
        appName: 'Kargo İzləmə',
        packageName: 'az.kargo.izleme',
        baseline: {
          versionName: '1.2.0',
          signerSha256: '4A:81:C3:9D:12:F0:7E:B4',
          permissions: ['INTERNET', 'ACCESS_FINE_LOCATION'],
          components: ['MainActivity', 'ParcelTrackingService'],
          capturedAt: '2026-12-01T10:00:00.000Z',
        },
        current: {
          versionName: '1.3.0',
          signerSha256: '4A:81:C3:9D:12:F0:7E:B4',
          permissions: ['INTERNET', 'ACCESS_FINE_LOCATION', 'READ_SMS', 'BIND_ACCESSIBILITY_SERVICE'],
          components: ['MainActivity', 'ParcelTrackingService', 'SmsOtpForwardReceiver', 'OverlayAccessibilityService'],
          capturedAt: '2026-12-12T01:20:00.000Z',
        },
        riskLevel: 'Yüksək Risk',
        riskScore: 92,
        diff: {
          addedPermissions: ['READ_SMS', 'BIND_ACCESSIBILITY_SERVICE'],
          addedSensitivePermissions: ['READ_SMS', 'BIND_ACCESSIBILITY_SERVICE'],
          removedPermissions: [],
          certificateChanged: false,
          addedRiskyComponents: ['SmsOtpForwardReceiver', 'OverlayAccessibilityService'],
          summaryAlert:
            'Bu tətbiqin əvvəlki versiyası ilə müqayisədə yeni həssas icazə aşkarlandı (READ_SMS, BIND_ACCESSIBILITY_SERVICE).',
        },
        lastCheckedAt: '2026-12-12T01:20:00.000Z',
      },
      {
        id: 'app-notes',
        appName: 'Sürətli Qeydlər',
        packageName: 'com.fastnotes.tool',
        baseline: {
          versionName: '2.0.4',
          signerSha256: '7C:19:55:AB:34:E2:01:8F',
          permissions: ['INTERNET'],
          components: ['NotesActivity'],
          capturedAt: '2026-11-20T09:00:00.000Z',
        },
        current: {
          versionName: '2.1.0',
          signerSha256: 'E9:04:FF:11:82:CA:99:3D',
          permissions: ['INTERNET', 'REQUEST_INSTALL_PACKAGES'],
          components: ['NotesActivity', 'SilentApkInstallerService'],
          capturedAt: '2026-12-11T18:40:00.000Z',
        },
        riskLevel: 'Yüksək Risk',
        riskScore: 95,
        diff: {
          addedPermissions: ['REQUEST_INSTALL_PACKAGES'],
          addedSensitivePermissions: ['REQUEST_INSTALL_PACKAGES'],
          removedPermissions: [],
          certificateChanged: true,
          addedRiskyComponents: ['SilentApkInstallerService'],
          summaryAlert:
            'Sertifikat imzası dəyişib və bu tətbiqin əvvəlki versiyası ilə müqayisədə yeni həssas icazə aşkarlandı!',
        },
        lastCheckedAt: '2026-12-11T18:40:00.000Z',
      },
      {
        id: 'app-birbank',
        appName: 'Birbank',
        packageName: 'az.kapitalbank.birbank',
        baseline: {
          versionName: '5.8.0',
          signerSha256: '9B:77:21:0E:5C:4A:D8:12',
          permissions: ['INTERNET', 'CAMERA'],
          components: ['AuthActivity', 'QrScannerActivity'],
          capturedAt: '2026-11-15T12:00:00.000Z',
        },
        current: {
          versionName: '5.8.2',
          signerSha256: '9B:77:21:0E:5C:4A:D8:12',
          permissions: ['INTERNET', 'CAMERA'],
          components: ['AuthActivity', 'QrScannerActivity'],
          capturedAt: '2026-12-10T14:30:00.000Z',
        },
        riskLevel: 'Təhlükəsiz',
        riskScore: 6,
        diff: {
          addedPermissions: [],
          addedSensitivePermissions: [],
          removedPermissions: [],
          certificateChanged: false,
          addedRiskyComponents: [],
          summaryAlert: 'Əvvəlki versiya ilə müqayisədə yeni təhlükəli icazə və ya imza dəyişikliyi yoxdur.',
        },
        lastCheckedAt: '2026-12-10T14:30:00.000Z',
      },
    ];
    fs.writeFileSync(APP_WATCH_FILE, JSON.stringify(initialAppWatch, null, 2), 'utf-8');
  }
}

function readSiteReports(): SiteReportRecord[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(SITE_REPORTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_SITE_REPORTS;
  } catch {
    return INITIAL_SITE_REPORTS;
  }
}

function writeSiteReports(records: SiteReportRecord[]): void {
  ensureDataFiles();
  fs.writeFileSync(SITE_REPORTS_FILE, JSON.stringify(records, null, 2), 'utf-8');
}

function readEmailReports(): EmailReportRecord[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(EMAIL_REPORTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_EMAIL_REPORTS;
  } catch {
    return INITIAL_EMAIL_REPORTS;
  }
}

function writeEmailReports(records: EmailReportRecord[]): void {
  ensureDataFiles();
  fs.writeFileSync(EMAIL_REPORTS_FILE, JSON.stringify(records, null, 2), 'utf-8');
}

function readTrusted(): TrustedRecord[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(TRUSTED_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeTrusted(records: TrustedRecord[]): void {
  ensureDataFiles();
  fs.writeFileSync(TRUSTED_FILE, JSON.stringify(records, null, 2), 'utf-8');
}

function readThreats(): ThreatRecord[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(THREATS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_THREATS;
  } catch {
    return INITIAL_THREATS;
  }
}

function writeThreats(threats: ThreatRecord[]): void {
  ensureDataFiles();
  fs.writeFileSync(THREATS_FILE, JSON.stringify(threats, null, 2), 'utf-8');
}

function readHistory(): VoiceAnalysisResult[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function prependHistory(entry: VoiceAnalysisResult): void {
  const current = readHistory();
  const next = [entry, ...current].slice(0, 25);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(next, null, 2), 'utf-8');
}

function getCleanApiKey(): string {
  const apiKey = (process.env.GEMINI_API_KEY || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY konfiqurasiya edilməyib.');
  }
  return apiKey;
}

function getAiClient(useVertexExpress = false, apiVersion?: 'v1' | 'v1beta'): GoogleGenAI {
  const apiKey = getCleanApiKey();
  return new GoogleGenAI({
    ...(useVertexExpress ? { vertexai: true } : {}),
    ...(apiVersion ? { apiVersion } : {}),
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isAuthOrModelRoutingError(err: unknown): boolean {
  const msg = (err as { message?: string })?.message || '';
  const status = (err as { status?: number })?.status;
  return (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('NOT_FOUND')
  );
}

async function callGeminiWithAuthFallback<T>(
  primaryFn: (ai: GoogleGenAI) => Promise<T>,
  vertexExpressFn?: (ai: GoogleGenAI) => Promise<T>
): Promise<T> {
  const apiKey = getCleanApiKey();
  try {
    return await primaryFn(getAiClient(false));
  } catch (err1) {
    if (!apiKey.startsWith('AQ.') || !isAuthOrModelRoutingError(err1)) {
      throw err1;
    }
    try {
      return await primaryFn(getAiClient(false, 'v1beta'));
    } catch (err2) {
      try {
        const vertexClient = getAiClient(true, 'v1');
        return await (vertexExpressFn ? vertexExpressFn(vertexClient) : primaryFn(vertexClient));
      } catch (err3) {
        const msg1 = (err1 as { message?: string })?.message || '';
        const msg3 = (err3 as { message?: string })?.message || '';
        const enriched = err3 as { status?: number; message?: string; diagnosticDetail?: string };
        enriched.diagnosticDetail = `Primary(${msg1.slice(0, 90)}) | Vertex(${msg3.slice(0, 120)})`;
        throw err3;
      }
    }
  }
}

function normalizePhoneNumber(input: string): string {
  const trimmed = input.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';

  // Local Azerbaijani formats: 050..., 055..., 070..., 077..., 010..., 099..., 012...
  if (!hasPlus && digits.length === 10 && digits.startsWith('0')) {
    return `+994${digits.slice(1)}`;
  }
  if (!hasPlus && digits.length === 9 && /^(50|51|55|70|77|10|99|60|12)/.test(digits)) {
    return `+994${digits}`;
  }
  if (!hasPlus && digits.startsWith('994') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.length <= 5) {
    return digits;
  }
  return `+${digits}`;
}

const OFFICIAL_SHORTCODES: Record<string, { org: string; note: string }> = {
  '196': { org: 'Kapital Bank', note: 'Kapital Bank rəsmi məlumat mərkəzi (ancaq siz yığanda).' },
  '937': { org: 'ABB (Azərbaycan Beynəlxalq Bankı)', note: 'ABB rəsmi çağrı mərkəzi.' },
  '149': { org: 'PASHA Bank', note: 'PASHA Bank rəsmi əlaqə mərkəzi.' },
  '893': { org: 'Bank of Baku', note: 'Bank of Baku rəsmi dəstək xətti.' },
  '133': { org: 'Unibank', note: 'Unibank rəsmi çağrı mərkəzi.' },
  '102': { org: 'Daxili İşlər Nazirliyi (Polis)', note: 'Rəsmi polis qaynar xətti (DİN heç vaxt kart kodu istəmir).' },
  '108': { org: 'ASAN Xidmət', note: 'ASAN Xidmət rəsmi çağrı mərkəzi.' },
  '169': { org: 'Azərpoçt', note: 'Azərpoçt rəsmi məlumat xətti.' },
};

function inspectTelecomMetadata(normalized: string) {
  const signals: string[] = [];
  let country = 'Naməlum ölkə';
  let carrierOrType = 'Standart xətt';
  let isVoipOrVirtualRisk = false;
  let baseRisk = 15;
  let officialMatch: { matched: boolean; organization?: string; note: string } = {
    matched: false,
    note: 'Rəsmi təsdiqlənmiş bank və ya dövlət qısa nömrəsi deyil.',
  };

  if (OFFICIAL_SHORTCODES[normalized]) {
    const info = OFFICIAL_SHORTCODES[normalized];
    country = 'Azərbaycan';
    carrierOrType = 'Rəsmi Qısa Nömrə';
    baseRisk = 8;
    officialMatch = {
      matched: true,
      organization: info.org,
      note: `${info.note} Diqqət: Fırıldaqçılar bəzən rəsmi nömrəni saxtalaşdıra (spoofing) bilər.`,
    };
    signals.push(`Təsdiqlənmiş rəsmi xətt: ${info.org}`);
    return { country, carrierOrType, isVoipOrVirtualRisk, baseRisk, officialMatch, signals };
  }

  if (normalized.startsWith('+994')) {
    country = 'Azərbaycan (+994)';
    const prefix = normalized.slice(4, 6);
    if (prefix === '50' || prefix === '51' || prefix === '10') {
      carrierOrType = 'Azercell (Mobil)';
    } else if (prefix === '55' || prefix === '99') {
      carrierOrType = 'Bakcell (Mobil)';
    } else if (prefix === '70' || prefix === '77') {
      carrierOrType = 'Nar Mobile (Mobil)';
    } else if (prefix === '60') {
      carrierOrType = 'Naxtel (Mobil)';
    } else if (prefix === '12') {
      carrierOrType = 'Bakı Şəhər / Korporativ (+994 12)';
    } else {
      carrierOrType = 'Qeyri-standart yerli prefiks';
      baseRisk += 35;
      isVoipOrVirtualRisk = true;
      signals.push('Azərbaycan üçün qeyri-standart operator prefiksi aşkarlandı.');
    }

    if (normalized.length !== 13) {
      baseRisk += 30;
      signals.push('Nömrə uzunluğu standart 12 rəqəmli +994 formatına uyğun gəlmir.');
    }
  } else {
    // Foreign numbers are NOT automatically risky unless paired with complaints/scam signals
    baseRisk = 22;
    if (normalized.startsWith('+44')) {
      country = 'Böyük Britaniya (+44)';
      carrierOrType = 'Beynəlxalq xətt (+44)';
      signals.push('Xarici nömrədir: rəsmi beynəlxalq şirkət də ola bilər, yerli bank adı ilə zəng edərsə diqqətli olun.');
    } else if (normalized.startsWith('+371') || normalized.startsWith('+372') || normalized.startsWith('+48')) {
      country = 'Avropa / Baltik (+37x/+48)';
      carrierOrType = 'Beynəlxalq xətt';
      signals.push('Xarici nömrədir: şirkət xətti deyilsə və naməlumdursa ehtiyatlı yanaşın.');
    } else if (normalized.startsWith('+1')) {
      country = 'ABŞ / Kanada (+1)';
      carrierOrType = 'Şimali Amerika / Beynəlxalq xətt (+1)';
      signals.push('Beynəlxalq xəttdir (ABŞ/Kanada şirkətləri və xidmətləri də +1 istifadə edir).');
    } else if (normalized.startsWith('+7')) {
      country = 'Rusiya / Qazaxıstan (+7)';
      carrierOrType = 'Beynəlxalq xətt (+7)';
      signals.push('Xarici ölkə kodu: yerli dövlət və ya bank adı ilə zəng edərsə yoxlayın.');
    } else if (normalized.startsWith('+90')) {
      country = 'Türkiyə (+90)';
      carrierOrType = 'Türkiyə mobil / şirkət xətti (+90)';
      signals.push('Türkiyə xəttidir; rəsmi şirkət və ya kargo zəngi ola bilər.');
    } else {
      country = 'Beynəlxalq nömrə';
      carrierOrType = 'Xarici ölkə xətti';
      signals.push('Xarici nömrədir: təkbaşına risk göstəricisi deyil.');
    }
  }

  return { country, carrierOrType, isVoipOrVirtualRisk, baseRisk, officialMatch, signals };
}

function normalizeServerAudioMime(rawMime: string, base64Data: string): string {
  const cleanMime = (rawMime || '').split(';')[0].trim().toLowerCase();

  try {
    const header = Buffer.from(base64Data.slice(0, 64), 'base64');
    if (header.length >= 12) {
      const riff = header.subarray(0, 4).toString('ascii');
      const wave = header.subarray(8, 12).toString('ascii');
      if (riff === 'RIFF' && wave === 'WAVE') return 'audio/wav';
      if (riff === 'OggS') return 'audio/ogg';
      if (riff === 'fLaC') return 'audio/flac';
      if (header.subarray(4, 8).toString('ascii') === 'ftyp') return 'audio/mp4';
      if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) {
        return 'audio/webm';
      }
      if (
        header.subarray(0, 3).toString('ascii') === 'ID3' ||
        (header[0] === 0xff && (header[1] & 0xe0) === 0xe0)
      ) {
        return 'audio/mp3';
      }
    }
  } catch {
    // Fall back to MIME normalization map below.
  }

  const mimeMap: Record<string, string> = {
    'audio/mpeg': 'audio/mp3',
    'audio/mp3': 'audio/mp3',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/wav': 'audio/wav',
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/mp4': 'audio/mp4',
    'video/mp4': 'audio/mp4',
    'audio/aac': 'audio/aac',
    'audio/x-aac': 'audio/aac',
    'audio/ogg': 'audio/ogg',
    'application/ogg': 'audio/ogg',
    'audio/opus': 'audio/ogg',
    'audio/flac': 'audio/flac',
    'audio/x-flac': 'audio/flac',
    'audio/webm': 'audio/webm',
    'video/webm': 'audio/webm',
  };

  return mimeMap[cleanMime] || cleanMime || 'audio/mp3';
}

function handleGeminiError(error: unknown, res: Response): void {
  const errObj = error as { status?: number; message?: string; diagnosticDetail?: string };
  const msg = errObj?.message || 'Bilinməyən server xətası';
  console.error('Gemini API error:', msg, errObj?.diagnosticDetail || '');

  if (msg.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'AI mühərriki üçün GEMINI_API_KEY təyin olunmayıb. Zəhmət olmasa Settings > Secrets bölməsindən açarı yoxlayın.',
    });
    return;
  }
  if (
    errObj?.status === 401 ||
    errObj?.status === 403 ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID')
  ) {
    const currentKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^['"]|['"]$/g, '');
    const isAqKey = currentKey.startsWith('AQ.');
    res.status(401).json({
      error: isAqKey
        ? 'AQ. API açarı həm Gemini API, həm də Vertex Express tərəfindən qəbul edilmədi (401/403). Google Cloud Console -> APIs & Services -> Credentials bölməsindən "+ CREATE CREDENTIALS -> API key" ilə "AIza..." açarı yaradın (və Generative Language API-ni aktiv edin).'
        : 'API açarı qəbul edilmədi (401/403). Google Cloud Console -> Credentials bölməsində açarı "Don\'t restrict key" edin və Generative Language API-nin aktiv olduğunu yoxlayın.',
    });
    return;
  }
  if (errObj?.status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error:
        'AI sorğu limiti dolub. Dəqiqəlik limit adətən 1 dəqiqəyə yenilənir; gündəlik pulsuz limit dolubsa Bakı vaxtı ilə saat 12:00-da yenilənir (və ya Settings > Secrets panelindən ödənişli API açarı seçə bilərsiniz).',
    });
    return;
  }
  if (
    errObj?.status === 400 ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.toLowerCase().includes('unsupported mime')
  ) {
    res.status(400).json({
      error:
        'Bu səs faylı formatı və ya ölçüsü emal edilə bilmədi. Zəhmət olmasa MP3, WAV, M4A və ya OGG formatında daha kiçik (12 MB-a qədər) fayl yoxlayın.',
    });
    return;
  }
  res.status(500).json({
    error: `Analiz zamanı xəta baş verdi: ${msg}`,
  });
}

async function startServer(): Promise<void> {
  ensureDataFiles();
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/threats', (req: Request, res: Response) => {
    const query = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || 'Hamısı').trim();
    let threats = readThreats();

    if (category && category !== 'Hamısı') {
      threats = threats.filter((t) => t.category === category);
    }
    if (query) {
      threats = threats.filter(
        (t) =>
          t.phoneNumber.toLowerCase().includes(query) ||
          t.note.toLowerCase().includes(query) ||
          t.category.toLowerCase().includes(query)
      );
    }
    threats.sort((a, b) => new Date(b.lastReportedAt).getTime() - new Date(a.lastReportedAt).getTime());
    res.json({ threats });
  });

  app.post('/api/threats/report', (req: Request, res: Response) => {
    const rawNumber = String(req.body?.phoneNumber || '');
    const category = String(req.body?.category || 'Saxta Bank') as ThreatCategory;
    const note = String(req.body?.note || '').trim();
    const riskScore = Math.min(100, Math.max(40, Number(req.body?.riskScore) || 85));
    const source = req.body?.source === 'ai_scan' ? 'ai_scan' : 'icma';

    const normalized = normalizePhoneNumber(rawNumber);
    if (!normalized || normalized.length < 3) {
      res.status(400).json({ error: 'Düzgün telefon nömrəsi daxil edin.' });
      return;
    }

    const threats = readThreats();
    const existingIndex = threats.findIndex((t) => t.phoneNumber === normalized);
    const now = new Date().toISOString();

    if (existingIndex >= 0) {
      const existing = threats[existingIndex];
      threats[existingIndex] = {
        ...existing,
        category,
        riskScore: Math.max(existing.riskScore, riskScore),
        reportCount: existing.reportCount + 1,
        lastReportedAt: now,
        note: note || existing.note,
      };
      writeThreats(threats);
      res.json({ threat: threats[existingIndex], updated: true });
      return;
    }

    const created: ThreatRecord = {
      id: `thr-${Date.now()}`,
      phoneNumber: normalized,
      category,
      riskScore,
      reportCount: 1,
      lastReportedAt: now,
      note: note || 'İstifadəçi və ya AI analizi tərəfindən şübhəli zəng kimi qeydə alınıb.',
      source,
    };
    threats.unshift(created);
    writeThreats(threats);
    res.status(201).json({ threat: created, updated: false });
  });

  app.post('/api/threats/trust', (req: Request, res: Response) => {
    const rawNumber = String(req.body?.phoneNumber || '');
    const organization = String(req.body?.organization || '').trim();
    const normalized = normalizePhoneNumber(rawNumber);
    if (!normalized || !organization) {
      res.status(400).json({ error: 'Nömrə və şirkət/təşkilat adını daxil edin.' });
      return;
    }

    const trusted = readTrusted().filter((t) => t.phoneNumber !== normalized);
    const record: TrustedRecord = {
      phoneNumber: normalized,
      organization,
      addedAt: new Date().toISOString(),
    };
    trusted.unshift(record);
    writeTrusted(trusted);

    // Also clear from threats if user verified it as a legitimate company
    const remainingThreats = readThreats().filter((t) => t.phoneNumber !== normalized);
    writeThreats(remainingThreats);

    res.status(201).json({ trusted: record });
  });

  app.get('/api/history', (_req: Request, res: Response) => {
    res.json({ history: readHistory() });
  });

  app.delete('/api/history', (_req: Request, res: Response) => {
    ensureDataFiles();
    fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2), 'utf-8');
    res.json({ ok: true });
  });

  app.post('/api/generate-demo-audio', async (req: Request, res: Response) => {
    try {
      const script = String(req.body?.script || '').trim();
      const style = String(req.body?.style || 'Urgent, authoritative bank security caller').trim();
      if (!script) {
        res.status(400).json({ error: 'Səs yaratmaq üçün mətn daxil edin.' });
        return;
      }

      const ttsResponse = await callGeminiWithAuthFallback((ai) =>
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: script,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Charon' },
              },
            },
          },
        })
      );

      const base64Audio = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'Səs generasiya edilə bilmədi.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (error) {
      handleGeminiError(error, res);
    }
  });

  app.post('/api/analyze-call', async (req: Request, res: Response) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';
      const transcriptText = typeof req.body?.transcriptText === 'string' ? req.body.transcriptText.trim() : '';
      const rawCallerNumber = typeof req.body?.callerNumber === 'string' ? req.body.callerNumber.trim() : '';

      if (!audioBase64 && !transcriptText) {
        res.status(400).json({ error: 'Analiz üçün səs yazısı və ya danışıq mətni təqdim edin.' });
        return;
      }

      const normalizedCaller = rawCallerNumber ? normalizePhoneNumber(rawCallerNumber) : '';
      let callerContextNote = 'Zəng edən nömrə daxil edilməyib.';
      if (normalizedCaller) {
        const meta = inspectTelecomMetadata(normalizedCaller);
        const threats = readThreats();
        const found = threats.find((t) => t.phoneNumber === normalizedCaller);
        callerContextNote = `Zəng edən nömrə: ${normalizedCaller} (${meta.country}, ${meta.carrierOrType}). ${
          found
            ? `İCMA BAZASINDA ${found.reportCount} ŞİKAYƏT VAR (${found.category}: ${found.note}).`
            : meta.signals.join(' ') || 'İcma bazasında əvvəlki şikayət yoxdur.'
        }`;
      }

      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];

      if (audioBase64) {
        if (audioBase64.length > 19 * 1024 * 1024) {
          res.status(400).json({
            error: 'Səs faylı həddindən artıq böyükdür. Zəhmət olmasa daha qısa və ya sıxılmış (MP3/M4A) fayl seçin.',
          });
          return;
        }
        const resolvedMime = normalizeServerAudioMime(mimeType, audioBase64);
        parts.push({
          inlineData: {
            mimeType: resolvedMime,
            data: audioBase64,
          },
        });
      }

      const instructionPrompt = `
Sən Azərbaycanlı mobil kiber-təhlükəsizlik və sosial mühəndislik (vishing) üzrə ekspert analitikisən.
Aşağıdakı telefon danışığını (səs yazısını və/və ya mətni) diqqətlə təhlil et.

Əlavə kontekst: ${callerContextNote}
${transcriptText ? `İstifadəçinin göndərdiyi danışıq mətni:\n"""${transcriptText}"""\n` : ''}

Nəyi analiz etməlisən:
1. Danışanın əsl MƏQSƏDİ (pul, SMS/OTP kod, kart CVV, tətbiq yükləmək, qorxutmaq, yoxsa adi qanuni söhbət).
2. Səsin aydınlığı, arxa plan call-center səs-küyü və ya kəsilmələr.
3. Səsdəki/nitqdəki tərəddüd, yayınma, qeyri-səmimilik və əzbərlənmiş ssenari oxuma əlamətləri.
4. Psixoloji manipulyasiya və təzyiq taktikaları (tələsdirmə, "5 dəqiqə vaxtınız var", qorxutma, "polis/bank", "heç kimə deməyin").
5. Süni intellekt (AI Deepfake / robot səs) izləri olub-olmadığı (əgər səs deyil, yalnız mətn verilibsə, mətn strukturundakı avtomatik/şablon əlamətləri qeyd et və ədalətli qiymət ver).

Bütün cavabları səlis, aydın və peşəkar AZƏRBAYCAN DİLİNDƏ JSON formatında qaytar.
`;
      parts.push({ text: instructionPrompt });

      const analyzeSchema = {
        type: Type.OBJECT,
        properties: {
          riskScore: {
            type: Type.INTEGER,
            description: '0 ilə 100 arasında ümumi təhlükə/fırıldaqçılıq risk skoru.',
          },
          riskLevel: {
            type: Type.STRING,
            description: 'Yalnız bunlardan biri: "Təhlükəsiz", "Şübhəli", "Yüksək Risk"',
          },
          detectedIntent: {
            type: Type.STRING,
            description: 'Danışanın əsl məqsədi (qısa başlıq, məs: Maliyyə Fırıldaqçılığı / OTP Oğurluğu).',
          },
          summary: {
            type: Type.STRING,
            description: 'İstifadəçi üçün 2-3 cümləlik aydın xülasə.',
          },
          transcript: {
            type: Type.STRING,
            description: 'Səsdə eşidilənlərin (və ya mətnin) dəqiq transkripsiyası.',
          },
          voiceMetrics: {
            type: Type.OBJECT,
            properties: {
              clarityScore: { type: Type.INTEGER, description: '0-100 arası səs/ifadə aydınlığı balı.' },
              clarityNote: { type: Type.STRING, description: 'Aydınlıq və fon səsləri haqqında qısa izah.' },
              hesitationLevel: { type: Type.STRING, description: 'Yalnız: "Aşağı", "Orta", "Yüksək"' },
              hesitationDetail: { type: Type.STRING, description: 'Tərəddüd, yayınma və ya ssenari izahı.' },
              pressureLevel: { type: Type.STRING, description: 'Yalnız: "Yoxdur", "Orta", "Güclü"' },
              pressureDetail: { type: Type.STRING, description: 'Tələsdirmə və ya qorxutma taktikasının izahı.' },
              syntheticVoiceRisk: {
                type: Type.STRING,
                description: 'Yalnız: "Təbii insan səsi", "Şübhəli səs", "Yüksək AI ehtimalı"',
              },
              syntheticDetail: { type: Type.STRING, description: 'Səsin təbiiliyi və ya süni səs ehtimalı izahı.' },
            },
            required: [
              'clarityScore',
              'clarityNote',
              'hesitationLevel',
              'hesitationDetail',
              'pressureLevel',
              'pressureDetail',
              'syntheticVoiceRisk',
              'syntheticDetail',
            ],
          },
          redFlags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                severity: { type: Type.STRING, description: 'Yalnız: "Orta" və ya "Yüksək"' },
                evidence: { type: Type.STRING },
              },
              required: ['title', 'severity', 'evidence'],
            },
          },
          recommendedAction: {
            type: Type.STRING,
            description: 'İstifadəçiyə dərhal etməli olduğu konkret təhlükəsizlik addımı.',
          },
        },
        required: [
          'riskScore',
          'riskLevel',
          'detectedIntent',
          'summary',
          'transcript',
          'voiceMetrics',
          'redFlags',
          'recommendedAction',
        ],
      };

      const response = await callGeminiWithAuthFallback(
        (ai) =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: { parts },
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: analyzeSchema,
            },
          }),
        (ai) =>
          ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts },
            config: {
              responseMimeType: 'application/json',
              responseSchema: analyzeSchema,
            },
          })
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const result: VoiceAnalysisResult = {
        id: `scan-${Date.now()}`,
        createdAt: new Date().toISOString(),
        callerNumber: normalizedCaller || undefined,
        riskScore: Math.min(100, Math.max(0, Number(parsed.riskScore) || 0)),
        riskLevel:
          parsed.riskLevel === 'Yüksək Risk' || parsed.riskLevel === 'Şübhəli'
            ? parsed.riskLevel
            : 'Təhlükəsiz',
        detectedIntent: parsed.detectedIntent || 'Müəyyən edilmədi',
        summary: parsed.summary || '',
        transcript: parsed.transcript || transcriptText || '',
        voiceMetrics: parsed.voiceMetrics,
        redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags : [],
        recommendedAction: parsed.recommendedAction || 'Ehtiyatlı olun və şəxsi kodlarınızı paylaşmayın.',
        inputMode: audioBase64 ? 'audio' : 'text',
      };

      if (req.body?.saveToHistory !== false) {
        prependHistory(result);
      }
      res.json({ analysis: result });
    } catch (error) {
      handleGeminiError(error, res);
    }
  });

  app.post('/api/analyze-number', async (req: Request, res: Response) => {
    try {
      const rawPhone = String(req.body?.phoneNumber || '').trim();
      if (!rawPhone) {
        res.status(400).json({ error: 'Zəhmət olmasa yoxlanılacaq nömrəni daxil edin.' });
        return;
      }

      const normalized = normalizePhoneNumber(rawPhone);
      if (!normalized || normalized.length < 3) {
        res.status(400).json({ error: 'Nömrə formatı düzgün deyil.' });
        return;
      }

      const telecom = inspectTelecomMetadata(normalized);
      const threats = readThreats();
      const trustedList = readTrusted();
      const trustedMatch = trustedList.find((t) => t.phoneNumber === normalized);
      const matchedThreats = threats.filter((t) => t.phoneNumber === normalized);
      const communityReportsCount = matchedThreats.reduce((acc, item) => acc + item.reportCount, 0);
      const communityCategories = matchedThreats.map((t) => t.category);

      let riskScore = telecom.baseRisk;
      const signals = [...telecom.signals];
      let officialMatch = { ...telecom.officialMatch };
      let isTrustedCompany = false;

      if (trustedMatch) {
        isTrustedCompany = true;
        riskScore = 6;
        officialMatch = {
          matched: true,
          organization: trustedMatch.organization,
          note: 'İstifadəçi tərəfindən etibarlı şirkət nömrəsi kimi təsdiqlənib.',
        };
        signals.unshift(`Təsdiqlənmiş etibarlı şirkət: ${trustedMatch.organization}`);
      } else if (matchedThreats.length > 0) {
        const topThreat = matchedThreats[0];
        riskScore = Math.max(75, topThreat.riskScore);
        signals.unshift(`İcma bazasında ${communityReportsCount} şikayət qeydə alınıb (${topThreat.category}).`);
      }

      const fastPrompt = `
Azərbaycan mobil təhlükəsizlik tətbiqi üçün bu telefon nömrəsini (${normalized}) qısa qiymətləndir:
- Ölkə: ${telecom.country}
- Operator / Tip: ${telecom.carrierOrType}
- Lokal Təsdiqlənmiş Qurum: ${officialMatch.matched ? officialMatch.organization : 'Yoxdur'}
- İcma Şikayət Sayı: ${communityReportsCount}
${matchedThreats[0]?.note ? `- Şikayət Qeydi: ${matchedThreats[0].note}` : ''}

Vacib qayda:
- Yalnız xarici ölkə kodu olduğuna görə nömrəni "riskli" sayma. Bir çox rəsmi beynəlxalq şirkətlər (+1, +44, +90, +49 və s.) qanuni zənglər edir.
- Yalnız şikayət, spoofing və ya fırıldaq sübutu varsa yüksək risk qeyd et.
- Qısa, 1-2 cümləlik aydın Azərbaycan dilində izah və tövsiyə yaz.
`;

      const numberSchema = {
        type: Type.OBJECT,
        properties: {
          isLegitCompany: { type: Type.BOOLEAN },
          companyName: { type: Type.STRING },
          aiSummary: { type: Type.STRING },
          recommendedAction: { type: Type.STRING },
        },
        required: ['isLegitCompany', 'companyName', 'aiSummary', 'recommendedAction'],
      };

      let aiParsed: {
        isLegitCompany?: boolean;
        companyName?: string;
        aiSummary?: string;
        recommendedAction?: string;
      } = {};
      try {
        const stdRes = await callGeminiWithAuthFallback(
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: fastPrompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                responseMimeType: 'application/json',
                responseSchema: numberSchema,
              },
            }),
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: fastPrompt,
              config: {
                responseMimeType: 'application/json',
                responseSchema: numberSchema,
              },
            })
        );
        aiParsed = JSON.parse((stdRes.text ?? '{}').trim());
      } catch {
        // Non-blocking fallback: telecom + official + community summary handles analysis reliably.
        aiParsed = {
          aiSummary: trustedMatch
            ? `Bu nömrə (${trustedMatch.organization}) etibarlı şirkət xətti kimi təsdiqlənib.`
            : matchedThreats.length > 0
              ? `Diqqət: İcma bazasında bu nömrə üzrə ${communityReportsCount} şikayət (${matchedThreats[0].category}) qeydə alınıb.`
              : officialMatch.matched
                ? `${officialMatch.organization} rəsmi qısa nömrəsi kimi tanınır.`
                : `${telecom.country} — ${telecom.carrierOrType}. İcma bazasında aktiv şikayət tapılmayıb.`,
          recommendedAction:
            matchedThreats.length > 0
              ? 'Bu nömrədən gələn zənglərə cavab verməyin, heç bir SMS OTP və ya kart məlumatı paylaşmayın.'
              : 'Naməlum zənglərdə kart kodu, CVV və SMS OTP kodlarını heç vaxt paylaşmayın.',
        };
      }

      if (!trustedMatch && matchedThreats.length === 0 && aiParsed.isLegitCompany && aiParsed.companyName) {
        isTrustedCompany = true;
        riskScore = 10;
        officialMatch = {
          matched: true,
          organization: aiParsed.companyName,
          note: 'Rəsmi şirkət/xidmət xətti kimi qiymətləndirildi.',
        };
      }

      const finalRisk = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalRisk >= 70 ? 'Yüksək Risk' : finalRisk >= 38 ? 'Şübhəli' : 'Təhlükəsiz';

      res.json({
        result: {
          normalizedNumber: normalized,
          displayNumber: rawPhone,
          riskScore: finalRisk,
          riskLevel,
          country: telecom.country,
          carrierOrType: telecom.carrierOrType,
          isVoipOrVirtualRisk: telecom.isVoipOrVirtualRisk,
          officialMatch,
          isTrustedCompany,
          communityReportsCount,
          communityCategories,
          signals,
          aiSummary: aiParsed.aiSummary || 'Nömrə üzrə yoxlama tamamlandı.',
          recommendedAction:
            aiParsed.recommendedAction ||
            'Naməlum zənglərdə şəxsi bank kodlarınızı paylaşmayın; rəsmi şirkətdirsə təsdiqləyə bilərsiniz.',
        },
      });
    } catch (error) {
      handleGeminiError(error, res);
    }
  });

  type CloudScanStats = {
    totalEngines: number;
    malicious: number;
    suspicious: number;
    clean: number;
    cloudChecked: boolean;
  };

  type ScanFinding = {
    title: string;
    severity: 'Məlumat' | 'Orta' | 'Yüksək';
    detail: string;
  };

  const OFFICIAL_TRUSTED_DOMAINS = [
    'kapitalbank.az',
    'birbank.az',
    'abb-bank.az',
    'ibar.az',
    'pashabank.az',
    'unibank.az',
    'bankofbaku.com',
    'rabitabank.com',
    'leobank.az',
    'm10.az',
    'azerpost.az',
    'asan.gov.az',
    'e-gov.az',
    'mygov.az',
    'mia.gov.az',
    'taxes.gov.az',
    'customs.gov.az',
    'google.com',
    'youtube.com',
    'youtu.be',
    'whatsapp.com',
    'instagram.com',
    'facebook.com',
    'apple.com',
    'microsoft.com',
    'github.com',
    'onrender.com',
  ];

  const BRAND_KEYWORDS = [
    'kapital',
    'birbank',
    'abb',
    'pasha',
    'unibank',
    'leobank',
    'm10',
    'azerpost',
    'asan',
    'mygov',
    'gomruk',
    'customs',
    'polis',
    'dyp',
    'whatsapp',
    'instagram',
    'telegram',
    'paypal',
    'binance',
    'netflix',
    'apple',
    'microsoft',
    'steam',
  ];

  function isDomainExactOrSubdomain(hostname: string, official: string): boolean {
    const h = hostname.toLowerCase();
    return h === official || h.endsWith(`.${official}`);
  }

  function isPrivateIpAddress(ipRaw: string): boolean {
    const ip = ipRaw.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
    if (!ip) return true;
    if (ip === '::1' || ip === '::' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
      return true;
    }
    const v4Mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(ip);
    const v4 = v4Mapped ? v4Mapped[1] : ip;
    const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(v4);
    if (ipv4Match) {
      const a = Number(ipv4Match[1]);
      const b = Number(ipv4Match[2]);
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a >= 224
      ) {
        return true;
      }
      return false;
    }
    return false;
  }

  function isPrivateOrLocalHostname(hostname: string): boolean {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h.endsWith('.localhost')
    ) {
      return true;
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':')) {
      return isPrivateIpAddress(h);
    }
    return false;
  }

  async function resolveAndAssertPublicHostname(hostname: string): Promise<{ safe: boolean; ips: string[] }> {
    if (!hostname || isPrivateOrLocalHostname(hostname)) {
      return { safe: false, ips: [] };
    }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
      return { safe: !isPrivateIpAddress(hostname), ips: [hostname] };
    }
    try {
      const [v4, v6] = await Promise.all([
        Promise.race([
          dns.promises.resolve4(hostname).catch(() => [] as string[]),
          new Promise<string[]>((r) => setTimeout(() => r([]), 2200)),
        ]),
        Promise.race([
          dns.promises.resolve6(hostname).catch(() => [] as string[]),
          new Promise<string[]>((r) => setTimeout(() => r([]), 2200)),
        ]),
      ]);
      const allIps = [...v4, ...v6];
      if (allIps.some((ip) => isPrivateIpAddress(ip))) {
        return { safe: false, ips: allIps };
      }
      return { safe: true, ips: allIps };
    } catch {
      return { safe: true, ips: [] };
    }
  }

  function levenshteinDistance(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function normalizeHomoglyphs(input: string): string {
    return input
      .toLowerCase()
      .replace(/0/g, 'o')
      .replace(/1/g, 'l')
      .replace(/3/g, 'e')
      .replace(/5/g, 's')
      .replace(/rn/g, 'm')
      .replace(/vv/g, 'w')
      .replace(/-/g, '');
  }

  function detectLookalikeDomain(hostname: string): { targetDomain: string; reason: string } | undefined {
    const h = hostname.toLowerCase();
    if (OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(h, d))) {
      return undefined;
    }
    if (h.includes('xn--')) {
      return {
        targetDomain: 'Punycode / Homograph',
        reason: 'Domen adında gözə oxşar gizli Unicode simvolları (xn--) istifadə olunub.',
      };
    }
    const parts = h.split('.');
    const regHost = parts.length >= 2 ? parts.slice(-2).join('.') : h;
    const regLabel = parts.length >= 2 ? parts[parts.length - 2] : h;
    const normalizedLabel = normalizeHomoglyphs(regLabel);

    const normalizedFullHost = normalizeHomoglyphs(h);

    for (const official of OFFICIAL_TRUSTED_DOMAINS) {
      const oParts = official.split('.');
      const oLabel = oParts.length >= 2 ? oParts[oParts.length - 2] : official;
      if (regHost === official) continue;
      if (normalizedLabel === normalizeHomoglyphs(oLabel) && regLabel !== oLabel) {
        return {
          targetDomain: official,
          reason: `"${h}" ünvanı simvol dəyişikliyi (0/o, 1/l, rn/m və ya defis) ilə "${official}" domenini təqlid edir.`,
        };
      }
      if (oLabel.length >= 5 && levenshteinDistance(regLabel, oLabel) <= 2) {
        return {
          targetDomain: official,
          reason: `"${h}" rəsmi "${official}" domeninə hərf səhvi / oxşatma (typosquatting) səviyyəsində yaxındır.`,
        };
      }
      if (
        BRAND_KEYWORDS.some(
          (kw) => kw.length >= 4 && (h.includes(kw) || normalizedFullHost.includes(kw)) && official.includes(kw)
        )
      ) {
        return {
          targetDomain: official,
          reason: `"${h}" rəsmi "${official}" brend adını oxşadaraq təqlid edir.`,
        };
      }
    }
    return undefined;
  }

  function getThreatIntelApiKey(): string {
    return (process.env.THREAT_INTEL_API_KEY || process.env.VIRUSTOTAL_API_KEY || '')
      .trim()
      .replace(/^['"]|['"]$/g, '');
  }

  async function queryCloudUrlEngines(targetUrl: string): Promise<CloudScanStats | null> {
    const apiKey = getThreatIntelApiKey();
    if (!apiKey) return null;

    const base = 'https://www.virustotal.com/api/v3';
    const urlId = Buffer.from(targetUrl).toString('base64url');
    const headers = { 'x-apikey': apiKey };

    try {
      const lookupRes = await fetch(`${base}/urls/${urlId}`, {
        headers,
        signal: AbortSignal.timeout(7000),
      });
      if (lookupRes.ok) {
        const payload = (await lookupRes.json()) as {
          data?: { attributes?: { last_analysis_stats?: Record<string, number> } };
        };
        const stats = payload?.data?.attributes?.last_analysis_stats;
        if (stats) {
          const malicious = Number(stats.malicious || 0);
          const suspicious = Number(stats.suspicious || 0);
          const harmless = Number(stats.harmless || 0);
          const undetected = Number(stats.undetected || 0);
          const total = malicious + suspicious + harmless + undetected;
          if (total > 0) {
            return {
              totalEngines: total,
              malicious,
              suspicious,
              clean: harmless + undetected,
              cloudChecked: true,
            };
          }
        }
      }

      if (lookupRes.status === 404) {
        const submitBody = new URLSearchParams({ url: targetUrl });
        const submitRes = await fetch(`${base}/urls`, {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: submitBody.toString(),
          signal: AbortSignal.timeout(7000),
        });
        if (submitRes.ok) {
          const submitted = (await submitRes.json()) as { data?: { id?: string } };
          const analysisId = submitted?.data?.id;
          if (analysisId) {
            for (let attempt = 0; attempt < 5; attempt++) {
              await new Promise((r) => setTimeout(r, 1500));
              const pollRes = await fetch(`${base}/analyses/${encodeURIComponent(analysisId)}`, {
                headers,
                signal: AbortSignal.timeout(6000),
              });
              if (!pollRes.ok) break;
              const pollData = (await pollRes.json()) as {
                data?: {
                  attributes?: {
                    status?: string;
                    stats?: Record<string, number>;
                  };
                };
              };
              if (pollData?.data?.attributes?.status === 'completed' && pollData.data.attributes.stats) {
                const stats = pollData.data.attributes.stats;
                const malicious = Number(stats.malicious || 0);
                const suspicious = Number(stats.suspicious || 0);
                const harmless = Number(stats.harmless || 0);
                const undetected = Number(stats.undetected || 0);
                const total = malicious + suspicious + harmless + undetected;
                if (total > 0) {
                  return {
                    totalEngines: total,
                    malicious,
                    suspicious,
                    clean: harmless + undetected,
                    cloudChecked: true,
                  };
                }
              }
            }
          }
        }
      }
    } catch {
      // Non-blocking: local heuristic + AI checks still complete reliably.
    }
    return null;
  }

  async function queryCloudFileEngines(
    sha256: string,
    fileBuffer: Buffer,
    fileName: string
  ): Promise<CloudScanStats | null> {
    const apiKey = getThreatIntelApiKey();
    if (!apiKey) return null;

    const base = 'https://www.virustotal.com/api/v3';
    const headers = { 'x-apikey': apiKey };

    try {
      const lookupRes = await fetch(`${base}/files/${sha256}`, {
        headers,
        signal: AbortSignal.timeout(7000),
      });
      if (lookupRes.ok) {
        const payload = (await lookupRes.json()) as {
          data?: { attributes?: { last_analysis_stats?: Record<string, number> } };
        };
        const stats = payload?.data?.attributes?.last_analysis_stats;
        if (stats) {
          const malicious = Number(stats.malicious || 0);
          const suspicious = Number(stats.suspicious || 0);
          const harmless = Number(stats.harmless || 0);
          const undetected = Number(stats.undetected || 0);
          const total = malicious + suspicious + harmless + undetected;
          if (total > 0) {
            return {
              totalEngines: total,
              malicious,
              suspicious,
              clean: harmless + undetected,
              cloudChecked: true,
            };
          }
        }
      }

      if (lookupRes.status === 404 && fileBuffer.length <= 30 * 1024 * 1024) {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(fileBuffer)]), fileName || 'sample.bin');
        const uploadRes = await fetch(`${base}/files`, {
          method: 'POST',
          headers,
          body: form,
          signal: AbortSignal.timeout(12000),
        });
        if (uploadRes.ok) {
          const uploaded = (await uploadRes.json()) as { data?: { id?: string } };
          const analysisId = uploaded?.data?.id;
          if (analysisId) {
            for (let attempt = 0; attempt < 6; attempt++) {
              await new Promise((r) => setTimeout(r, 1500));
              const pollRes = await fetch(`${base}/analyses/${encodeURIComponent(analysisId)}`, {
                headers,
                signal: AbortSignal.timeout(6000),
              });
              if (!pollRes.ok) break;
              const pollData = (await pollRes.json()) as {
                data?: {
                  attributes?: {
                    status?: string;
                    stats?: Record<string, number>;
                  };
                };
              };
              if (pollData?.data?.attributes?.status === 'completed' && pollData.data.attributes.stats) {
                const stats = pollData.data.attributes.stats;
                const malicious = Number(stats.malicious || 0);
                const suspicious = Number(stats.suspicious || 0);
                const harmless = Number(stats.harmless || 0);
                const undetected = Number(stats.undetected || 0);
                const total = malicious + suspicious + harmless + undetected;
                if (total > 0) {
                  return {
                    totalEngines: total,
                    malicious,
                    suspicious,
                    clean: harmless + undetected,
                    cloudChecked: true,
                  };
                }
              }
            }
          }
        }
      }
    } catch {
      // Non-blocking: deterministic binary engine still completes accurately.
    }
    return null;
  }

  app.post('/api/scan-link', async (req: Request, res: Response) => {
    try {
      const rawInput = String(req.body?.url || '').trim();
      if (!rawInput) {
        res.status(400).json({ error: 'Zəhmət olmasa yoxlanılacaq linki daxil edin.' });
        return;
      }

      const candidateUrl = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawInput)
        ? rawInput
        : `https://${rawInput}`;

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(candidateUrl);
      } catch {
        res.status(400).json({ error: 'Link formatı düzgün deyil. Məsələn: https://example.com' });
        return;
      }

      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        res.status(400).json({ error: 'Yalnız http:// və ya https:// linkləri skan edilə bilər.' });
        return;
      }

      const hostname = parsedUrl.hostname.toLowerCase();
      if (!hostname || isPrivateOrLocalHostname(hostname)) {
        res.status(400).json({ error: 'Daxili və ya lokal şəbəkə ünvanları skan edilə bilməz.' });
        return;
      }

      const normalizedUrl = parsedUrl.toString();
      const findings: ScanFinding[] = [];
      let riskScore = 6;

      const isOfficial = OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(hostname, d));
      if (isOfficial) {
        riskScore = 4;
        findings.push({
          title: 'Təsdiqlənmiş Rəsmi Domen',
          severity: 'Məlumat',
          detail: `"${hostname}" tanınmış və etibarlı rəsmi domen siyahısına uyğundur.`,
        });
      }

      if (parsedUrl.username || parsedUrl.password || rawInput.includes('@')) {
        riskScore += 75;
        findings.push({
          title: 'Gizli Yönləndirmə (@) Tələsi',
          severity: 'Yüksək',
          detail: 'Linkin içində "@" işarəsi ilə saxta domen maskalanması aşkarlandı.',
        });
      }

      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
        riskScore += 62;
        findings.push({
          title: 'Domen Əvəzinə Birbaşa IP Ünvanı',
          severity: 'Yüksək',
          detail: 'Rəsmi qurumlar əvəzinə birbaşa IP ünvanı üzərindən açılan səhifələr çox vaxt zərərli olur.',
        });
      }

      if (hostname.includes('xn--')) {
        riskScore += 55;
        findings.push({
          title: 'Saxta Simvol (Punycode) Şübhəsi',
          severity: 'Yüksək',
          detail: 'Domen adında oxşar görünən gizli Unicode simvolları (homograph hücumu) istifadə olunub.',
        });
      }

      if (!isOfficial) {
        const matchedBrand = BRAND_KEYWORDS.find((kw) => hostname.includes(kw));
        if (matchedBrand) {
          riskScore += 74;
          findings.push({
            title: 'Tanınmış Brend Adının Təqlidi (Fişinq)',
            severity: 'Yüksək',
            detail: `Domen adında "${matchedBrand}" sözü keçir, lakin rəsmi ünvan deyil.`,
          });
        }
      }

      const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.work', '.icu', '.buzz', '.rest'];
      if (suspiciousTlds.some((tld) => hostname.endsWith(tld))) {
        riskScore += 32;
        findings.push({
          title: 'Yüksək Riskli Domen Sonluğu',
          severity: 'Orta',
          detail: `Domen adı tez-tez kütləvi fişinq kampaniyalarında istifadə olunan ucuz/müvəqqəti zonadadır.`,
        });
      }

      const fullLower = normalizedUrl.toLowerCase();
      const phishingWords = ['otp', 'cvv', 'pin', 'verify', 'tesdiq', 'kart', 'wallet', 'bonus', 'hediyye', 'kompensasiya', 'gomruk', 'cerime', 'login', 'signin'];
      const foundWords = phishingWords.filter((w) => fullLower.includes(w));
      if (!isOfficial && foundWords.length > 0) {
        riskScore += Math.min(40, foundWords.length * 18);
        findings.push({
          title: 'Həssas Məlumat / Tələ Təhriki',
          severity: foundWords.length >= 2 ? 'Yüksək' : 'Orta',
          detail: `Linkdə şübhəli açar sözlər aşkarlandı: ${foundWords.join(', ')}.`,
        });
      }

      const dangerousDownloads = ['.apk', '.exe', '.scr', '.bat', '.cmd', '.ps1', '.vbs', '.msi', '.hta', '.zip'];
      const matchedDl = dangerousDownloads.find((ext) => parsedUrl.pathname.toLowerCase().endsWith(ext));
      if (matchedDl) {
        riskScore += matchedDl === '.apk' || matchedDl === '.exe' ? 68 : 42;
        findings.push({
          title: `Birbaşa Fayl Endirmə Linki (${matchedDl.toUpperCase()})`,
          severity: 'Yüksək',
          detail: `Bu link birbaşa cihazınıza ${matchedDl} tipli quraşdırıcı/icra faylı endirir.`,
        });
      }

      if (parsedUrl.protocol === 'http:' && !isOfficial) {
        riskScore += 20;
        findings.push({
          title: 'Şifrələnməmiş HTTP Bağlantısı',
          severity: 'Orta',
          detail: 'Səhifə HTTPS təhlükəsizlik sertifikatı istifadə etmir; yazılan məlumatlar qorunmur.',
        });
      }

      const shorteners = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'clck.ru'];
      if (shorteners.some((s) => isDomainExactOrSubdomain(hostname, s))) {
        riskScore += 34;
        findings.push({
          title: 'Qısaldılmış Gizli Link',
          severity: 'Orta',
          detail: 'Qısa link əsl hədəf ünvanını gizlədir; açmazdan əvvəl kimdən gəldiyini dəqiqləşdirin.',
        });
      }

      async function investigateDomainInfrastructure(targetHost: string, protocol: string) {
        let dnsResolved = false;
        let resolvedPublicIp: string | null = null;
        let sslValid = false;
        let sslStatusLabel = protocol === 'http:' ? 'SSL yoxdur (HTTP)' : 'Yoxlanılmadı';
        let domainAgeDays: number | null = null;
        let domainAgeLabel = 'Məlumat açıq deyil';

        try {
          const ips = await Promise.race([
            dns.promises.resolve4(targetHost),
            new Promise<string[]>((resolve) => setTimeout(() => resolve([]), 2200)),
          ]);
          const safeIp = ips.find((ip) => !isPrivateOrLocalHostname(ip));
          if (safeIp) {
            dnsResolved = true;
            resolvedPublicIp = safeIp;
          }
        } catch {
          dnsResolved = false;
        }

        if (protocol === 'https:' && resolvedPublicIp) {
          sslStatusLabel = await new Promise<string>((resolve) => {
            let settled = false;
            const socket = tls.connect(
              {
                host: resolvedPublicIp!,
                port: 443,
                servername: targetHost,
                rejectUnauthorized: true,
              },
              () => {
                if (settled) return;
                settled = true;
                const cert = socket.getPeerCertificate();
                const issuer = cert?.issuer?.O || cert?.issuer?.CN || 'Təsdiqlənmiş CA';
                sslValid = true;
                socket.destroy();
                resolve(`Aktiv HTTPS (${issuer})`);
              }
            );
            socket.setTimeout(2200, () => {
              if (!settled) {
                settled = true;
                socket.destroy();
                resolve('SSL cavab müddəti bitdi');
              }
            });
            socket.on('error', () => {
              if (!settled) {
                settled = true;
                socket.destroy();
                resolve('Etibarsız / Öz-imzalı SSL');
              }
            });
          });
        }

        try {
          const parts = targetHost.split('.');
          const registrable = parts.length >= 2 ? parts.slice(-2).join('.') : targetHost;
          const rdapRes = await fetch(`https://rdap.org/domain/${encodeURIComponent(registrable)}`, {
            signal: AbortSignal.timeout(2500),
          });
          if (rdapRes.ok) {
            const rdapJson = (await rdapRes.json()) as {
              events?: Array<{ eventAction?: string; eventDate?: string }>;
            };
            const regEvent = rdapJson?.events?.find((ev) => ev.eventAction === 'registration');
            if (regEvent?.eventDate) {
              const createdMs = Date.parse(regEvent.eventDate);
              if (!Number.isNaN(createdMs)) {
                domainAgeDays = Math.max(0, Math.floor((Date.now() - createdMs) / 86400000));
                if (domainAgeDays >= 365) {
                  const yrs = Math.floor(domainAgeDays / 365);
                  domainAgeLabel = `${yrs} il+ (${domainAgeDays} gün)`;
                } else {
                  domainAgeLabel = `${domainAgeDays} gün`;
                }
              }
            }
          }
        } catch {
          // Optional RDAP lookup ignored if unsupported by TLD
        }

        return { dnsResolved, sslValid, sslStatusLabel, domainAgeDays, domainAgeLabel };
      }

      const siteReports = readSiteReports();
      const siteRecord = siteReports.find(
        (r) => r.domain === hostname || isDomainExactOrSubdomain(hostname, r.domain)
      );

      if (siteRecord?.trusted) {
        riskScore = Math.min(riskScore, 8);
        findings.unshift({
          title: 'İcma Tərəfindən Təsdiqlənmiş Etibarlı Sayt',
          severity: 'Məlumat',
          detail: siteRecord.note || 'İstifadəçilər bu saytı rəsmi və etibarlı mənbə kimi təsdiqləyib.',
        });
      } else if (siteRecord && siteRecord.complaints > 0) {
        riskScore = Math.max(riskScore, 82);
        findings.unshift({
          title: `İcma Şikayət Bazası (${siteRecord.complaints} şikayət)`,
          severity: 'Yüksək',
          detail: siteRecord.note || 'Bu sayt barədə istifadəçilərdən fırıldaqçılıq şikayətləri daxil olub.',
        });
      }

      const [cloudStats, infra] = await Promise.all([
        queryCloudUrlEngines(normalizedUrl),
        investigateDomainInfrastructure(hostname, parsedUrl.protocol),
      ]);

      if (infra.domainAgeDays !== null && infra.domainAgeDays < 45 && !isOfficial) {
        riskScore += 36;
        findings.push({
          title: `Yeni Yaradılmış Domen (${infra.domainAgeDays} gün)`,
          severity: infra.domainAgeDays < 14 ? 'Yüksək' : 'Orta',
          detail: `Bu domen cəmi ${infra.domainAgeDays} gün əvvəl qeydiyyata alınıb; saxta kampaniya saytları tez-tez yeni domen açır.`,
        });
      } else if (infra.domainAgeDays !== null && infra.domainAgeDays >= 730) {
        findings.push({
          title: `Köklü Domen Tarixçəsi (${infra.domainAgeLabel})`,
          severity: 'Məlumat',
          detail: 'Domen uzun müddətdir fəaliyyətdədir (birdəfəlik yeni açılmış sayt deyil).',
        });
      }

      if (parsedUrl.protocol === 'https:' && infra.dnsResolved) {
        if (infra.sslValid) {
          findings.push({
            title: 'SSL Təhlükəsizlik Sertifikatı Təsdiqləndi',
            severity: 'Məlumat',
            detail: infra.sslStatusLabel,
          });
        } else if (!isOfficial && infra.sslStatusLabel.includes('Etibarsız')) {
          riskScore += 30;
          findings.push({
            title: 'Etibarsız SSL Sertifikatı',
            severity: 'Orta',
            detail: 'Saytın təhlükəsizlik sertifikatı etibarlı mərkəz tərəfindən təsdiqlənmir.',
          });
        }
      } else if (!infra.dnsResolved && !isOfficial) {
        riskScore += 18;
        findings.push({
          title: 'Domen DNS Üzrə Tapılmadı / Aktiv Deyil',
          severity: 'Orta',
          detail: 'Bu ünvan hazırda aktiv serverə bağlanmayıb və ya artıq bağlanıb.',
        });
      }

      if (cloudStats) {
        if (cloudStats.malicious > 0) {
          riskScore = Math.max(riskScore, Math.min(100, 75 + cloudStats.malicious * 4));
          findings.unshift({
            title: `Qlobal Təhlükəsizlik Mühərrikləri (${cloudStats.malicious} xəbərdarlıq)`,
            severity: 'Yüksək',
            detail: `${cloudStats.totalEngines} mühərrikdən ${cloudStats.malicious} ədədi bu linki zərərli/fişinq kimi işarələyib.`,
          });
        } else if (cloudStats.suspicious > 0) {
          riskScore = Math.max(riskScore, 52);
          findings.unshift({
            title: `Bulud Mühərriki Şübhəsi (${cloudStats.suspicious} qeyd)`,
            severity: 'Orta',
            detail: `${cloudStats.totalEngines} mühərrikdən ${cloudStats.suspicious} ədədi bu linki şübhəli sayıb.`,
          });
        } else {
          findings.push({
            title: `Çox-Mühərrikli Bulud Yoxlaması Təmizdir`,
            severity: 'Məlumat',
            detail: `${cloudStats.totalEngines} qlobal təhlükəsizlik mühərrikində aktiv zərərli qeyd tapılmadı.`,
          });
        }
      }

      if (findings.length === 0) {
        findings.push({
          title: 'Struktur Yoxlaması Təmizdir',
          severity: 'Məlumat',
          detail: 'Domen adında təqlid, gizli yönləndirmə və ya zərərli fayl sonluğu tapılmadı.',
        });
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

      let verdict = 'Link təhlükəsiz görünür';
      if (riskLevel === 'Yüksək Risk') verdict = 'Təhlükəli / Fişinq və ya Zərərli Link';
      else if (riskLevel === 'Şübhəli') verdict = 'Şübhəli Link — Ehtiyatlı Olun';

      let siteIdentity = isOfficial ? `${hostname} (Təsdiqlənmiş Rəsmi Sayt)` : hostname;
      let reputationStatus: 'Etibarlı' | 'Naməlum / Ehtiyatlı' | 'Şübhəli / Şikayətli' =
        riskLevel === 'Yüksək Risk'
          ? 'Şübhəli / Şikayətli'
          : isOfficial || siteRecord?.trusted
            ? 'Etibarlı'
            : 'Naməlum / Ehtiyatlı';
      let complaintSummary =
        siteRecord && siteRecord.complaints > 0
          ? `İcma bazasında bu domen barədə ${siteRecord.complaints} şikayət var: ${siteRecord.note}`
          : riskLevel === 'Yüksək Risk'
            ? 'Bu linkdə fişinq, brend təqlidi və ya zərərli yükləmə əlamətləri aşkarlandı.'
            : isOfficial
              ? 'Bu domen rəsmi təşkilat/platforma kimi tanınır, sistemli fırıldaq şikayəti yoxdur.'
              : 'Lokal icma bazasında birbaşa şikayət tapılmadı, lakin naməlum saytlarda şəxsi məlumat paylaşmayın.';

      let aiSummary =
        riskLevel === 'Yüksək Risk'
          ? 'Bu linkdə fişinq, saxta brend təqlidi və ya zərərli fayl riski aşkarlandı. Linki açmayın və heç bir kod/kart məlumatı daxil etməyin.'
          : riskLevel === 'Şübhəli'
            ? 'Linkdə diqqət tələb edən əlamətlər var. Göndərən şəxsi tanımırsınızsa, klikləmədən rəsmi tətbiq və ya sayt üzərindən yoxlayın.'
            : 'Aparılan struktur, infrastruktur və etibarlılıq araşdırmasında ciddi risk əlaməti tapılmadı.';
      let recommendedAction =
        riskLevel === 'Yüksək Risk'
          ? 'Linkə basmayın, dərhal silin və şikayət kimi qeyd edin.'
          : riskLevel === 'Şübhəli'
            ? 'Şəxsi məlumat, şifrə və ya SMS OTP kodu daxil etməyin.'
            : 'Yenə də bank və ya rəsmi əməliyyatlarda brauzer ünvanını bir dəfə yoxlayın.';

      try {
        const linkPrompt = `Sən kiber-təhlükəsizlik və sayt reputasiya analitikisən. İstifadəçi bu saytı yoxlayır ki, güvənlidirmi və ya şikayət varmı:
Link: ${normalizedUrl}
Domen: ${hostname}
Domen yaşı: ${infra.domainAgeLabel}
SSL vəziyyəti: ${infra.sslStatusLabel}
DNS aktivliyi: ${infra.dnsResolved ? 'Aktiv' : 'Tapılmadı'}
İcma şikayət sayı: ${siteRecord?.complaints || 0}
Hesablanmış texniki risk: ${finalScore}/100 (${riskLevel})
Texniki tapıntılar: ${findings.map((f) => `${f.title}: ${f.detail}`).join(' | ')}

Azərbaycan dilində JSON qaytar:
1. siteIdentity: Saytın və ya brendin kimliyi (məs: "Kapital Bank rəsmi saytı", "Trendyol alış-veriş platforması", "Naməlum yeni domen" və s.).
2. reputationStatus: Yalnız "Etibarlı", "Naməlum / Ehtiyatlı" və ya "Şübhəli / Şikayətli".
3. complaintSummary: Bu sayt/domen barədə ümumi reputasiya, şikayət olub-olmadığı və etibarlılıq rəyi (2 cümlə).
4. aiSummary: İstifadəçi üçün ümumi nəticə xülasəsi (2 cümlə).
5. recommendedAction: Konkret tövsiyə.`;

        const linkSchema = {
          type: Type.OBJECT,
          properties: {
            siteIdentity: { type: Type.STRING },
            reputationStatus: { type: Type.STRING },
            complaintSummary: { type: Type.STRING },
            aiSummary: { type: Type.STRING },
            recommendedAction: { type: Type.STRING },
          },
          required: ['siteIdentity', 'reputationStatus', 'complaintSummary', 'aiSummary', 'recommendedAction'],
        };

        const aiRes = await callGeminiWithAuthFallback(
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: linkPrompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
                responseSchema: linkSchema,
              },
            }),
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: linkPrompt,
              config: {
                responseMimeType: 'application/json',
                responseSchema: linkSchema,
              },
            })
        );
        const parsed = JSON.parse((aiRes.text ?? '{}').trim());
        if (parsed.siteIdentity) siteIdentity = parsed.siteIdentity;
        if (
          parsed.reputationStatus === 'Etibarlı' ||
          parsed.reputationStatus === 'Naməlum / Ehtiyatlı' ||
          parsed.reputationStatus === 'Şübhəli / Şikayətli'
        ) {
          if (riskLevel === 'Yüksək Risk') {
            reputationStatus = 'Şübhəli / Şikayətli';
          } else if (riskLevel === 'Şübhəli' && parsed.reputationStatus === 'Etibarlı') {
            reputationStatus = 'Naməlum / Ehtiyatlı';
          } else {
            reputationStatus = parsed.reputationStatus;
          }
        }
        if (parsed.complaintSummary) complaintSummary = parsed.complaintSummary;
        if (parsed.aiSummary) aiSummary = parsed.aiSummary;
        if (parsed.recommendedAction) recommendedAction = parsed.recommendedAction;
      } catch {
        // Non-blocking fallback summary already prepared.
      }

      res.json({
        result: {
          id: `link-${Date.now()}`,
          url: normalizedUrl,
          domain: hostname,
          protocol: parsedUrl.protocol.replace(':', '').toUpperCase(),
          riskScore: finalScore,
          riskLevel,
          verdict,
          engineStats: cloudStats || {
            totalEngines: 12,
            malicious: riskLevel === 'Yüksək Risk' ? 1 : 0,
            suspicious: riskLevel === 'Şübhəli' ? 1 : 0,
            clean: riskLevel === 'Təhlükəsiz' ? 12 : 11,
            cloudChecked: false,
          },
          investigation: {
            siteIdentity,
            reputationStatus,
            complaintSummary,
            communityComplaints: siteRecord?.complaints || 0,
            isTrustedByCommunity: Boolean(siteRecord?.trusted),
            domainAgeLabel: infra.domainAgeLabel,
            sslStatusLabel: infra.sslStatusLabel,
            dnsResolved: infra.dnsResolved,
          },
          findings,
          aiSummary,
          recommendedAction,
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Link skanı zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/scan-link/report', (req: Request, res: Response) => {
    const rawDomain = String(req.body?.domain || '').trim().toLowerCase();
    const note = String(req.body?.note || '').trim().slice(0, 300);
    if (!rawDomain || !rawDomain.includes('.') || isPrivateOrLocalHostname(rawDomain)) {
      res.status(400).json({ error: 'Düzgün domen adı təqdim edilməyib.' });
      return;
    }

    const records = readSiteReports();
    const idx = records.findIndex((r) => r.domain === rawDomain);
    const now = new Date().toISOString();
    if (idx >= 0) {
      records[idx] = {
        ...records[idx],
        complaints: records[idx].complaints + 1,
        trusted: false,
        note: note || records[idx].note,
        updatedAt: now,
      };
    } else {
      records.unshift({
        domain: rawDomain,
        complaints: 1,
        trusted: false,
        note: note || 'İstifadəçi tərəfindən şübhəli / fırıldaqçı sayt kimi bildirilib.',
        updatedAt: now,
      });
    }
    writeSiteReports(records);
    res.json({ ok: true, complaints: idx >= 0 ? records[idx].complaints : 1 });
  });

  app.post('/api/scan-link/trust', (req: Request, res: Response) => {
    const rawDomain = String(req.body?.domain || '').trim().toLowerCase();
    const note = String(req.body?.note || '').trim().slice(0, 300);
    if (!rawDomain || !rawDomain.includes('.') || isPrivateOrLocalHostname(rawDomain)) {
      res.status(400).json({ error: 'Düzgün domen adı təqdim edilməyib.' });
      return;
    }

    const records = readSiteReports().filter((r) => r.domain !== rawDomain);
    records.unshift({
      domain: rawDomain,
      complaints: 0,
      trusted: true,
      note: note || 'İstifadəçi tərəfindən rəsmi/etibarlı sayt kimi təsdiqlənib.',
      updatedAt: new Date().toISOString(),
    });
    writeSiteReports(records);
    res.json({ ok: true });
  });

  app.post('/api/scan-file', async (req: Request, res: Response) => {
    try {
      const fileName = String(req.body?.fileName || 'namelum-fayl').trim().slice(0, 180);
      const declaredMime = String(req.body?.mimeType || 'application/octet-stream').trim();
      const fileBase64 = typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64 : '';

      if (!fileBase64) {
        res.status(400).json({ error: 'Skan üçün fayl məlumatı göndərilməyib.' });
        return;
      }

      const fileBuffer = Buffer.from(fileBase64, 'base64');
      if (fileBuffer.length === 0) {
        res.status(400).json({ error: 'Boş fayl skan edilə bilməz.' });
        return;
      }
      if (fileBuffer.length > 16 * 1024 * 1024) {
        res.status(400).json({ error: 'Fayl həcmi 16 MB-dan böyük olmamalıdır.' });
        return;
      }

      const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
      const findings: ScanFinding[] = [];
      let riskScore = 5;
      let detectedType = 'Naməlum / Ümumi Binar Fayl';
      let isEicar = false;

      const asciiSample = fileBuffer.subarray(0, Math.min(fileBuffer.length, 256 * 1024)).toString('latin1');
      if (asciiSample.includes('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')) {
        isEicar = true;
        riskScore = 100;
        detectedType = 'Antivirus Test İmzası (EICAR)';
        findings.push({
          title: 'Standart Zərərli Fayl Test İmzası Aşkarlandı',
          severity: 'Yüksək',
          detail: 'Faylın tərkibində rəsmi antivirus yoxlama zərərli imzası (EICAR) tapıldı.',
        });
      }

      const b0 = fileBuffer[0];
      const b1 = fileBuffer[1];
      const b2 = fileBuffer[2];
      const b3 = fileBuffer[3];
      const head4 = fileBuffer.subarray(0, 4).toString('ascii');
      const head8 = fileBuffer.subarray(0, 8).toString('ascii');

      let realKind: 'exe' | 'elf' | 'macho' | 'apk' | 'dex' | 'pdf' | 'office_macro' | 'office' | 'zip' | 'image' | 'audio' | 'text' | 'other' = 'other';

      if (b0 === 0x4d && b1 === 0x5a) {
        realKind = 'exe';
        detectedType = 'Windows İcra Faylı (PE / EXE / DLL)';
      } else if (head4 === '\x7fELF') {
        realKind = 'elf';
        detectedType = 'Linux İcra Faylı (ELF)';
      } else if (
        (b0 === 0xfe && b1 === 0xed && b2 === 0xfa && (b3 === 0xce || b3 === 0xcf)) ||
        (b0 === 0xcf && b1 === 0xfa && b2 === 0xed && b3 === 0xfe) ||
        (b0 === 0xca && b1 === 0xfe && b2 === 0xba && b3 === 0xbe)
      ) {
        realKind = 'macho';
        detectedType = 'macOS İcra Faylı (Mach-O)';
      } else if (head4 === 'PK\x03\x04') {
        if (asciiSample.includes('AndroidManifest.xml') && asciiSample.includes('classes.dex')) {
          realKind = 'apk';
          detectedType = 'Android Tətbiq Paketi (APK)';
        } else if (asciiSample.includes('vbaProject.bin')) {
          realKind = 'office_macro';
          detectedType = 'Makro Tərkibli Office Sənədi';
        } else if (
          asciiSample.includes('word/') ||
          asciiSample.includes('xl/') ||
          asciiSample.includes('ppt/')
        ) {
          realKind = 'office';
          detectedType = 'Müasir Office Sənədi (DOCX/XLSX/PPTX)';
        } else {
          realKind = 'zip';
          detectedType = 'ZIP Arxiv Faylı';
        }
      } else if (head4 === 'dex\n') {
        realKind = 'dex';
        detectedType = 'Android Dalvik Kodu (DEX)';
      } else if (head4 === '%PDF' || asciiSample.slice(0, 64).includes('%PDF-')) {
        realKind = 'pdf';
        detectedType = 'PDF Sənədi';
      } else if (b0 === 0xd0 && b1 === 0xcf && b2 === 0x11 && b3 === 0xe0) {
        if (asciiSample.includes('VBA') || asciiSample.includes('Macros') || asciiSample.includes('AutoOpen')) {
          realKind = 'office_macro';
          detectedType = 'Makrolu Köhnə Office Sənədi (OLE)';
        } else {
          realKind = 'office';
          detectedType = 'Köhnə Office Sənədi (DOC/XLS)';
        }
      } else if (
        (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47) ||
        (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) ||
        head4 === 'GIF8' ||
        (head4 === 'RIFF' && fileBuffer.subarray(8, 12).toString('ascii') === 'WEBP')
      ) {
        realKind = 'image';
        detectedType = 'Şəkil Faylı (PNG/JPEG/GIF/WEBP)';
      } else if (
        head4 === 'ID3\x03' ||
        head4 === 'ID3\x04' ||
        head4.startsWith('ID3') ||
        head4 === 'OggS' ||
        head4 === 'fLaC' ||
        (head4 === 'RIFF' && fileBuffer.subarray(8, 12).toString('ascii') === 'WAVE') ||
        head8.includes('ftyp')
      ) {
        realKind = 'audio';
        detectedType = 'Audio / Media Faylı';
      } else if (!fileBuffer.subarray(0, Math.min(fileBuffer.length, 4096)).includes(0x00)) {
        realKind = 'text';
        detectedType = 'Mətn / Skript Faylı';
      }

      const lowerName = fileName.toLowerCase();
      const parts = lowerName.split('.');
      const ext = parts.length > 1 ? parts[parts.length - 1] : '';
      const prevExt = parts.length > 2 ? parts[parts.length - 2] : '';

      const highRiskExts = new Set(['exe', 'scr', 'pif', 'bat', 'cmd', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'hta', 'ps1', 'msi', 'jar', 'lnk', 'reg', 'cpl', 'dll', 'apk', 'dex']);
      const docOrMediaExts = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'jpg', 'jpeg', 'png', 'gif', 'mp3', 'wav', 'mp4']);

      if (parts.length >= 3 && docOrMediaExts.has(prevExt) && highRiskExts.has(ext)) {
        riskScore += 88;
        findings.push({
          title: 'İkili Uzantı Maskalanması (.pdf.exe / .jpg.apk)',
          severity: 'Yüksək',
          detail: `"${fileName}" faylı sənəd və ya şəkil kimi görünüb əslində ".${ext}" icra faylıdır! Bu, klassik trojan üsuludur.`,
        });
      }

      if (
        (realKind === 'exe' || realKind === 'elf' || realKind === 'macho' || realKind === 'apk' || realKind === 'dex') &&
        docOrMediaExts.has(ext)
      ) {
        riskScore += 92;
        findings.push({
          title: 'Saxta Fayl Uzantısı (Gizli Proqram)',
          severity: 'Yüksək',
          detail: `Faylın adı ".${ext}" olsa da, daxili bayt imzası "${detectedType}" göstərir!`,
        });
      }

      if (realKind === 'exe' || realKind === 'elf' || realKind === 'macho' || realKind === 'dex') {
        riskScore = Math.max(riskScore, 78);
        findings.push({
          title: `Sistemdə Kod İcra Edən Fayl (${detectedType})`,
          severity: 'Yüksək',
          detail: 'İcra olunan fayllar birbaşa cihazda proqram işə sala bilər; naməlum mənbədən gəlibsə açmayın.',
        });
      } else if (realKind === 'apk') {
        const apkRiskyPerms = ['READ_SMS', 'RECEIVE_SMS', 'BIND_ACCESSIBILITY_SERVICE', 'SYSTEM_ALERT_WINDOW', 'REQUEST_INSTALL_PACKAGES', 'READ_CONTACTS'];
        const foundPerms = apkRiskyPerms.filter((p) => asciiSample.includes(p));
        if (foundPerms.length > 0) {
          riskScore = Math.max(riskScore, 84);
          findings.push({
            title: 'APK Daxilində Yüksək Riskli İcazələr',
            severity: 'Yüksək',
            detail: `APK içində SMS/Ekran nəzarəti icazələri tapıldı: ${foundPerms.join(', ')}.`,
          });
        } else {
          riskScore = Math.max(riskScore, 55);
          findings.push({
            title: 'Naməlum Mənbəli Android Tətbiqi (APK)',
            severity: 'Orta',
            detail: 'WhatsApp və ya linklə göndərilən APK faylları Play Store yoxlamasından keçmədiyi üçün risk daşıyır.',
          });
        }
      } else if (realKind === 'office_macro') {
        riskScore = Math.max(riskScore, 82);
        findings.push({
          title: 'Gizli Makro Kodu (VBA) Aşkarlandı',
          severity: 'Yüksək',
          detail: 'Sənədin içində açılan kimi avtomatik kod işlədə bilən VBA makro bölməsi var.',
        });
      } else if (realKind === 'pdf') {
        const pdfTriggers = ['/JavaScript', '/JS', '/OpenAction', '/Launch', '/EmbeddedFile'];
        const foundPdf = pdfTriggers.filter((t) => asciiSample.includes(t));
        if (foundPdf.length > 0) {
          riskScore = Math.max(riskScore, 78);
          findings.push({
            title: 'PDF İçində Aktiv Skript / Gizli Əmr',
            severity: 'Yüksək',
            detail: `PDF strukturunda təhlükəli əmrlər tapıldı: ${foundPdf.join(', ')}.`,
          });
        }
      } else if (highRiskExts.has(ext) && !isEicar) {
        riskScore = Math.max(riskScore, 74);
        findings.push({
          title: `Riskli Skript / Sistem Faylı (.${ext})`,
          severity: 'Yüksək',
          detail: 'Bu fayl növü cihazda gizli əmrlər işlədə bilər.',
        });
      }

      if (!isEicar && realKind === 'text') {
        const scriptSignals = ['powershell', 'invoke-expression', 'wscript.shell', 'createobject(', 'eval(atob(', '<script', 'curl ', 'wget ', 'chmod +x'];
        const lowerText = asciiSample.toLowerCase();
        const foundScript = scriptSignals.filter((s) => lowerText.includes(s));
        if (foundScript.length > 0) {
          riskScore = Math.max(riskScore, 76);
          findings.push({
            title: 'Mətn İçində Zərərli Əmr / Skript İzi',
            severity: 'Yüksək',
            detail: `Faylda sistemə müdaxilə edə biləcək əmrlər tapıldı: ${foundScript.join(', ')}.`,
          });
        }
      }

      const cloudStats = await queryCloudFileEngines(sha256, fileBuffer, fileName);
      if (cloudStats) {
        if (cloudStats.malicious > 0) {
          riskScore = Math.max(riskScore, Math.min(100, 78 + cloudStats.malicious * 3));
          findings.unshift({
            title: `Qlobal Antivirus Mühərrikləri (${cloudStats.malicious} təhlükə)`,
            severity: 'Yüksək',
            detail: `${cloudStats.totalEngines} mühərrikdən ${cloudStats.malicious} ədədi bu faylı virus/trojan kimi aşkarladı.`,
          });
        } else if (cloudStats.suspicious > 0) {
          riskScore = Math.max(riskScore, 55);
          findings.unshift({
            title: `Bulud Mühərriki Şübhəsi (${cloudStats.suspicious} qeyd)`,
            severity: 'Orta',
            detail: `${cloudStats.totalEngines} mühərrikdən ${cloudStats.suspicious} ədədi bu fayla şübhəli qeydi verib.`,
          });
        } else {
          findings.push({
            title: 'Çox-Mühərrikli Bulud Yoxlaması Təmizdir',
            severity: 'Məlumat',
            detail: `${cloudStats.totalEngines} qlobal mühərrik bu SHA-256 barmaq izində virus tapmadı.`,
          });
        }
      }

      if (findings.length === 0) {
        findings.push({
          title: 'Fayl İmzası və Tərkibi Təmizdir',
          severity: 'Məlumat',
          detail: `"${detectedType}" formatı fayl adı ilə uyğundur və gizli icra kodu tapılmadı.`,
        });
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

      let verdict = 'Fayl təhlükəsiz görünür';
      if (riskLevel === 'Yüksək Risk') verdict = 'Təhlükəli Fayl — Virus / Trojan Riski!';
      else if (riskLevel === 'Şübhəli') verdict = 'Şübhəli Fayl — Açmazdan Əvvəl Yoxlayın';

      let aiSummary =
        riskLevel === 'Yüksək Risk'
          ? 'Faylın daxili strukturunda zərərli imza, saxta uzantı və ya yüksək riskli icra əmri aşkarlandı. Bu faylı cihazınızda açmayın.'
          : riskLevel === 'Şübhəli'
            ? 'Fayl tam zərərli kimi işarələnməsə də, naməlum mənbəli tətbiq/arxiv xüsusiyyətləri daşıyır.'
            : 'Faylın rəqəmsal barmaq izi və daxili strukturu yoxlanıldı; zərərli əlamət aşkarlanmadı.';
      let recommendedAction =
        riskLevel === 'Yüksək Risk'
          ? 'Faylı açmadan dərhal cihazınızdan silin.'
          : riskLevel === 'Şübhəli'
            ? 'Yalnız rəsmi və etibarlı mənbədən gəldiyinə 100% əminsinizsə istifadə edin.'
            : 'Fayl təhlükəsiz görünür, normal şəkildə istifadə edə bilərsiniz.';

      try {
        const filePrompt = `Azərbaycanlı istifadəçi üçün bu faylın təhlükəsizlik skanını 2 qısa cümlə ilə izah et:
Fayl adı: ${fileName}
Aşkarlanan real tip: ${detectedType}
Risk Balı: ${finalScore}/100 (${riskLevel})
Tapıntılar: ${findings.map((f) => `${f.title}: ${f.detail}`).join(' | ')}`;

        const fileSchema = {
          type: Type.OBJECT,
          properties: {
            aiSummary: { type: Type.STRING },
            recommendedAction: { type: Type.STRING },
          },
          required: ['aiSummary', 'recommendedAction'],
        };

        const aiRes = await callGeminiWithAuthFallback(
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: filePrompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                responseMimeType: 'application/json',
                responseSchema: fileSchema,
              },
            }),
          (ai) =>
            ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: filePrompt,
              config: {
                responseMimeType: 'application/json',
                responseSchema: fileSchema,
              },
            })
        );
        const parsed = JSON.parse((aiRes.text ?? '{}').trim());
        if (parsed.aiSummary) aiSummary = parsed.aiSummary;
        if (parsed.recommendedAction) recommendedAction = parsed.recommendedAction;
      } catch {
        // Non-blocking fallback summary already prepared.
      }

      res.json({
        result: {
          id: `file-${Date.now()}`,
          fileName,
          fileSize: fileBuffer.length,
          declaredMime,
          detectedType,
          sha256,
          riskScore: finalScore,
          riskLevel,
          verdict,
          engineStats: cloudStats || {
            totalEngines: 14,
            malicious: riskLevel === 'Yüksək Risk' ? 1 : 0,
            suspicious: riskLevel === 'Şübhəli' ? 1 : 0,
            clean: riskLevel === 'Təhlükəsiz' ? 14 : 13,
            cloudChecked: false,
          },
          findings,
          aiSummary,
          recommendedAction,
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Fayl skanı zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/scan-message', (req: Request, res: Response) => {
    try {
      const messageText = String(req.body?.messageText || '').trim();
      const rawSender = String(req.body?.sender || '').trim();
      if (!messageText) {
        res.status(400).json({ error: 'Yoxlamaq üçün SMS və ya WhatsApp mesajını daxil edin.' });
        return;
      }
      if (messageText.length > 8000) {
        res.status(400).json({ error: 'Mesaj mətni çox uzundur (maksimum 8000 simvol).' });
        return;
      }

      const lower = messageText.toLowerCase();
      const tactics: Array<{ title: string; severity: 'Orta' | 'Yüksək'; detail: string }> = [];
      let riskScore = 6;

      // 1. Extract URLs (both http(s) and bare suspicious domains)
      const urlRegex = /(?:https?:\/\/[^\s<>"{}|\\^`[\]]+|(?:[a-zA-Z0-9-]+\.)+(?:az|com|net|org|xyz|top|click|tk|ml|ga|cf|gq|work|icu|buzz|ly|co|me|ru|info)(?:\/[^\s<>"{}|\\^`[\]]*)?)/gi;
      const rawUrlMatches = Array.from(new Set(messageText.match(urlRegex) || [])).slice(0, 6);

      const siteReports = readSiteReports();
      const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.work', '.icu', '.buzz', '.rest'];
      const shorteners = ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'rb.gy', 'is.gd', 'clck.ru'];
      const phishingWords = ['otp', 'cvv', 'pin', 'verify', 'tesdiq', 'kart', 'wallet', 'bonus', 'hediyye', 'kompensasiya', 'gomruk', 'cerime', 'login', 'signin'];

      const extractedUrls: Array<{
        url: string;
        domain: string;
        riskScore: number;
        riskLevel: 'Təhlükəsiz' | 'Şübhəli' | 'Yüksək Risk';
        verdict: string;
      }> = [];

      for (const rawU of rawUrlMatches) {
        const cleaned = rawU.replace(/[.,!?;:)\]]+$/, '');
        const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
        try {
          const u = new URL(candidate);
          const host = u.hostname.toLowerCase();
          if (!host || isPrivateOrLocalHostname(host)) continue;

          let uScore = 8;
          const isOfficial = OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(host, d));
          if (isOfficial) {
            uScore = 4;
          } else {
            if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || u.username || u.password) uScore += 75;
            if (host.includes('xn--')) uScore += 55;
            if (BRAND_KEYWORDS.some((kw) => host.includes(kw))) uScore += 74;
            if (suspiciousTlds.some((tld) => host.endsWith(tld))) uScore += 32;
            if (shorteners.some((s) => isDomainExactOrSubdomain(host, s))) uScore += 34;
            if (phishingWords.some((w) => u.toString().toLowerCase().includes(w))) uScore += 22;
            if (u.pathname.toLowerCase().endsWith('.apk') || u.pathname.toLowerCase().endsWith('.exe')) uScore += 68;
            if (cleaned.toLowerCase().startsWith('http://')) uScore += 18;
          }

          const siteRec = siteReports.find((r) => r.domain === host || isDomainExactOrSubdomain(host, r.domain));
          if (siteRec?.trusted) uScore = Math.min(uScore, 8);
          else if (siteRec && siteRec.complaints > 0) uScore = Math.max(uScore, 84);

          const capped = Math.min(100, Math.max(0, uScore));
          const uLevel = capped >= 65 ? 'Yüksək Risk' : capped >= 35 ? 'Şübhəli' : 'Təhlükəsiz';
          const uVerdict =
            uLevel === 'Yüksək Risk'
              ? 'Saxta / Fişinq və ya Zərərli Link'
              : uLevel === 'Şübhəli'
                ? 'Şübhəli Link'
                : 'Təhlükəsiz Görünür';

          extractedUrls.push({
            url: u.toString(),
            domain: host,
            riskScore: capped,
            riskLevel: uLevel,
            verdict: uVerdict,
          });
          riskScore = Math.max(riskScore, capped);
        } catch {
          // Ignore malformed URL match
        }
      }

      if (extractedUrls.some((u) => u.riskLevel === 'Yüksək Risk')) {
        tactics.push({
          title: 'Mesajda Təhlükəli / Saxta Link Var',
          severity: 'Yüksək',
          detail: 'Mesajın içində brend təqlidi, şübhəli domen və ya .apk/.exe yükləmə linki aşkarlandı.',
        });
      } else if (extractedUrls.some((u) => u.riskLevel === 'Şübhəli')) {
        tactics.push({
          title: 'Gizli və ya Şübhəli Link',
          severity: 'Orta',
          detail: 'Mesajdakı link qısaldılıb və ya naməlum sayta aparır — açmazdan əvvəl dəqiqləşdirin.',
        });
      }

      // 2. Social engineering keyword rules
      const otpTerms = ['otp', 'cvv', '3d secure', 'sms kod', '6 rəqəmli', '6 reqemli', 'kartın şifrəsi', 'kart nomresi', 'kart nömrəsi', 'pın kod', 'pin kod', 'təsdiq kodu', 'tesdiq kodu'];
      if (otpTerms.some((k) => lower.includes(k))) {
        riskScore += 55;
        tactics.push({
          title: 'Gizli Kod / Kart Məlumatı Tələbi',
          severity: 'Yüksək',
          detail: 'Mesaj sizdən SMS OTP kodu, CVV və ya kart məlumatı istəyir — rəsmi qurumlar bunu tələb etmir.',
        });
      }

      const urgencyTerms = ['dəqiqə ərzində', 'deqiqe erzinde', '10 dəqiqə', '5 dəqiqə', 'bloklanacaq', 'dondurulacaq', 'məhkəmə', 'mehkeme', 'son xəbərdarlıq', 'son xeberdarliq', 'dərhal', 'derhal', 'kəsiləcək', 'kesilecek', 'ləğv ediləcək', 'legv edilecek'];
      if (urgencyTerms.some((k) => lower.includes(k))) {
        riskScore += 28;
        tactics.push({
          title: 'Süni Panika və Tələsdirmə Taktikası',
          severity: 'Orta',
          detail: 'Sizi düşünüb yoxlamağa imkan verməmək üçün qorxu və ya "son dəqiqə" təzyiqi yaradılır.',
        });
      }

      const customsTerms = ['gömrük', 'gomruk', 'bağlama', 'baglama', 'rüsum', 'rusum', 'azərpoçt', 'azerpost', 'ünvan səhvi', 'unvan sehvi', 'çatdırılma haqqı', 'catdirilma haqqi'];
      if (customsTerms.some((k) => lower.includes(k)) && (extractedUrls.length > 0 || lower.includes('ödə') || lower.includes('ode') || lower.includes('azn'))) {
        riskScore += 32;
        tactics.push({
          title: 'Saxta Kargo / Gömrük Ödəniş Tələsi',
          severity: 'Yüksək',
          detail: 'Kiçik gömrük/çatdırılma rüsumu adı ilə kart məlumatı və 3D Secure kodu ələ keçirilməyə çalışılır.',
        });
      }

      const lureTerms = ['udmusunuz', 'qazandınız', 'qazandiniz', 'kompensasiya', 'pulsuz bonus', 'hədiyyə', 'hediyye', 'səs ver', 'ses ver', 'müsabiqə', 'musabiqe', 'anydesk', 'teamviewer', '.apk', 'vip səviyyə', 'gündəlik qazanc'];
      if (lureTerms.some((k) => lower.includes(k))) {
        riskScore += 36;
        tactics.push({
          title: 'Uduş, Səsvermə və ya Uzaqdan Giriş Tələsi',
          severity: 'Yüksək',
          detail: 'Saxta hədiyyə, "uşağa səs ver", AnyDesk və ya .apk quraşdırma tələləri ilə hesab oğurlanır.',
        });
      }

      // 3. Extract phone numbers from sender + body
      const combinedForPhones = `${rawSender} ${messageText}`;
      const phoneMatches = Array.from(
        new Set(combinedForPhones.match(/(?:\+?\d[\d\s()-]{6,16}\d)/g) || [])
      ).slice(0, 5);
      const threats = readThreats();
      const extractedPhones: Array<{ number: string; country: string; complaintCount: number }> = [];

      for (const rawP of phoneMatches) {
        const norm = normalizePhoneNumber(rawP);
        if (!norm || norm.length < 7) continue;
        const meta = inspectTelecomMetadata(norm);
        const matched = threats.filter((t) => t.phoneNumber === norm);
        const count = matched.reduce((acc, m) => acc + m.reportCount, 0);
        extractedPhones.push({
          number: norm,
          country: meta.country,
          complaintCount: count,
        });
        if (count > 0) {
          riskScore = Math.max(riskScore, 88);
          tactics.unshift({
            title: `Şikayətli Nömrədən Gəlib (${count} şikayət)`,
            severity: 'Yüksək',
            detail: `${norm} nömrəsi icma bazasında fırıldaqçı kimi qeydə alınıb.`,
          });
        }
      }

      if (tactics.length === 0 && extractedUrls.every((u) => u.riskLevel === 'Təhlükəsiz')) {
        riskScore = Math.min(riskScore, 14);
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

      const verdict =
        riskLevel === 'Yüksək Risk'
          ? 'Fişinq / Fırıldaq Mesajı — Linkə Basmayın!'
          : riskLevel === 'Şübhəli'
            ? 'Şübhəli Mesaj — Diqqətli Olun'
            : 'Mesajda Ciddi Fişinq İzi Tapılmadı';

      const summary =
        riskLevel === 'Yüksək Risk'
          ? 'Bu mesajda yüksək riskli manipulyasiya taktikası və ya saxta link aşkarlandı. Göndərənin rəsmi olduğunu iddia etsə belə reaksiya verməyin.'
          : riskLevel === 'Şübhəli'
            ? 'Mesajda tələsdirmə və ya naməlum link əlamətləri var. Şəxsi məlumat yazmadan əvvəl rəsmi tətbiqdən dəqiqləşdirin.'
            : 'Mesaj mətnində OTP oğurluğu, saxta domen və ya təhlükəli manipulyasiya əlaməti tapılmadı.';

      const recommendedAction =
        riskLevel === 'Yüksək Risk'
          ? 'Mesajdakı linkə basmayın, heç bir kod verməyin və göndərəni bloklayın.'
          : riskLevel === 'Şübhəli'
            ? 'Şübhəniz varsa rəsmi bank/kargo tətbiqini özünüz açaraq yoxlayın.'
            : 'Yenə də naməlum şəxslərlə kart və təsdiq kodlarınızı paylaşmayın.';

      res.json({
        result: {
          id: `msg-${Date.now()}`,
          messageText,
          sender: rawSender || undefined,
          riskScore: finalScore,
          riskLevel,
          verdict,
          summary,
          detectedTactics: tactics,
          extractedUrls,
          extractedPhones,
          recommendedAction,
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Mesaj skanı zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/check-password', async (req: Request, res: Response) => {
    const sha1Prefix = String(req.body?.sha1Prefix || '').trim().toUpperCase();
    const sha1Suffix = String(req.body?.sha1Suffix || '').trim().toUpperCase();
    if (!/^[0-9A-F]{5}$/.test(sha1Prefix) || !/^[0-9A-F]{35}$/.test(sha1Suffix)) {
      res.status(400).json({ error: 'Şifrə yoxlaması üçün hash formatı düzgün deyil.' });
      return;
    }

    try {
      const hibpRes = await fetch(`https://api.pwnedpasswords.com/range/${sha1Prefix}`, {
        headers: {
          'Add-Padding': 'true',
          'User-Agent': 'AegisShield-PasswordCheck',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!hibpRes.ok) {
        res.json({
          breachCount: 0,
          breachChecked: false,
          message: 'Sızıntı bazasına hazırda qoşulmaq olmadı, lakin lokal şifrə gücü yoxlaması tamamlandı.',
        });
        return;
      }

      const body = await hibpRes.text();
      let breachCount = 0;
      for (const line of body.split(/\r?\n/)) {
        const [suffix, countStr] = line.split(':');
        if (suffix && suffix.trim().toUpperCase() === sha1Suffix) {
          breachCount = Number(countStr?.trim() || 0) || 0;
          break;
        }
      }

      res.json({
        breachCount,
        breachChecked: true,
        message:
          breachCount > 0
            ? `Təhlükə! Bu şifrə qlobal məlumat sızıntılarında ${breachCount.toLocaleString('en-US')} dəfə aşkarlanıb.`
            : 'Bu şifrə məlum qlobal məlumat sızıntısı bazalarında tapılmadı.',
      });
    } catch {
      res.json({
        breachCount: 0,
        breachChecked: false,
        message: 'Sızıntı bazası cavab vermədi; lokal entropiya və zəif şablon yoxlaması aparıldı.',
      });
    }
  });

  const FREE_EMAIL_PROVIDERS = new Set([
    'gmail.com',
    'googlemail.com',
    'mail.ru',
    'inbox.ru',
    'bk.ru',
    'list.ru',
    'yandex.ru',
    'yandex.com',
    'ya.ru',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'icloud.com',
    'me.com',
    'proton.me',
    'protonmail.com',
    'rambler.ru',
    'box.az',
  ]);

  const DISPOSABLE_EMAIL_DOMAINS = new Set([
    'tempmail.com',
    'temp-mail.org',
    '10minutemail.com',
    'guerrillamail.com',
    'sharklasers.com',
    'mailinator.com',
    'yopmail.com',
    'trashmail.com',
    'getnada.com',
    'dispostable.com',
    'mohmal.com',
    'maildrop.cc',
    'throwawaymail.com',
    'fakeinbox.com',
    'mintemail.com',
  ]);

  function parseAndValidateEmail(raw: string): { email: string; localPart: string; domain: string } | null {
    const cleaned = raw.trim().toLowerCase();
    if (!cleaned || cleaned.length > 254) return null;
    if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(cleaned)) {
      return null;
    }
    const atIdx = cleaned.lastIndexOf('@');
    const localPart = cleaned.slice(0, atIdx);
    const domain = cleaned.slice(atIdx + 1);
    if (!localPart || localPart.length > 64 || !domain || domain.length > 190 || isPrivateOrLocalHostname(domain)) {
      return null;
    }
    return { email: `${localPart}@${domain}`, localPart, domain };
  }

  app.post('/api/scan-email', async (req: Request, res: Response) => {
    try {
      const parsed = parseAndValidateEmail(String(req.body?.email || ''));
      if (!parsed) {
        res.status(400).json({ error: 'Zəhmət olmasa düzgün e-poçt ünvanı daxil edin (məs: ad@numune.com).' });
        return;
      }

      const subject = String(req.body?.subject || '').trim().slice(0, 300);
      const bodyText = String(req.body?.body || '').trim().slice(0, 6000);
      const { email, localPart, domain } = parsed;

      const findings: ScanFinding[] = [];
      let riskScore = 8;

      const isOfficialDomain = OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(domain, d));
      const isFreeProvider = FREE_EMAIL_PROVIDERS.has(domain);
      const isDisposable = DISPOSABLE_EMAIL_DOMAINS.has(domain);

      const emailReports = readEmailReports();
      const emailRecord = emailReports.find((r) => r.email === email);
      const siteRecord = readSiteReports().find(
        (r) => r.domain === domain || isDomainExactOrSubdomain(domain, r.domain)
      );

      let senderType:
        | 'Rəsmi Qurum / Korporativ'
        | 'Şəxsi / Pulsuz Poçt'
        | 'Müvəqqəti (Birdəfəlik)'
        | 'Şübhəli / Saxta Domen' = 'Rəsmi Qurum / Korporativ';

      if (isDisposable) {
        senderType = 'Müvəqqəti (Birdəfəlik)';
        riskScore += 76;
        findings.push({
          title: 'Birdəfəlik / Müvəqqəti E-poçt Xidməti',
          severity: 'Yüksək',
          detail: `"${domain}" bir neçə dəqiqəlik anonim poçt qutusu yaradan saytdır; real şəxs və ya şirkət buradan yazmaz.`,
        });
      } else if (isFreeProvider) {
        senderType = 'Şəxsi / Pulsuz Poçt';
      } else if (isOfficialDomain) {
        senderType = 'Rəsmi Qurum / Korporativ';
        riskScore = 5;
        findings.push({
          title: 'Təsdiqlənmiş Rəsmi Qurum / Şirkət Domeni',
          severity: 'Məlumat',
          detail: `"${domain}" tanınmış və etibarlı rəsmi domen siyahısına uyğundur.`,
        });
      }

      // Check brand impersonation in local-part on free providers or suspicious custom domains
      const localLower = localPart.toLowerCase();
      const bodyLower = `${subject} ${bodyText}`.toLowerCase();
      const matchedBrandInLocal = BRAND_KEYWORDS.find((kw) => localLower.includes(kw));
      const matchedBrandInDomain = !isOfficialDomain && !isFreeProvider
        ? BRAND_KEYWORDS.find((kw) => domain.includes(kw))
        : undefined;

      if (matchedBrandInDomain) {
        senderType = 'Şübhəli / Saxta Domen';
        riskScore += 78;
        findings.push({
          title: 'Saxta Korporativ Domen (Brend Təqlidi)',
          severity: 'Yüksək',
          detail: `Domen adında "${matchedBrandInDomain}" adı keçsə də, bu rəsmi təşkilat ünvanı deyil.`,
        });
      }

      if (isFreeProvider && matchedBrandInLocal) {
        riskScore += 76;
        findings.push({
          title: 'Pulsuz Poçtda Rəsmi Qurum / Bank Adı İstifadəsi',
          severity: 'Yüksək',
          detail: `Heç bir bank və ya dövlət qurumu "@${domain}" kimi pulsuz e-poçt ünvanından ("${matchedBrandInLocal}") müştərilərə yazmır!`,
        });
      }

      const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.work', '.icu', '.buzz', '.rest'];
      if (!isOfficialDomain && suspiciousTlds.some((tld) => domain.endsWith(tld))) {
        senderType = 'Şübhəli / Saxta Domen';
        riskScore += 36;
        findings.push({
          title: 'Yüksək Riskli E-poçt Domen Sonluğu',
          severity: 'Orta',
          detail: `"${domain}" tez-tez saxta kampaniya və fişinq məktublarında istifadə edilən domen zonasındadır.`,
        });
      }

      if (domain.includes('xn--')) {
        senderType = 'Şübhəli / Saxta Domen';
        riskScore += 55;
        findings.push({
          title: 'Saxta Simvol (Punycode) Şübhəsi',
          severity: 'Yüksək',
          detail: 'Domen adında gözə oxşar görünən gizli Unicode simvolları istifadə olunub.',
        });
      }

      // Check local-part lure words on untrusted domains
      const suspiciousLocalTerms = ['verify', 'tesdiq', 'security', 'otp', 'support-desk', 'kiber', 'blok', 'admin-panel', 'gomruk', 'odeme'];
      if (!isOfficialDomain && suspiciousLocalTerms.some((t) => localLower.includes(t))) {
        riskScore += isFreeProvider ? 34 : 22;
        findings.push({
          title: 'Şübhəli Göndərən Adı (İnandırıcılıq Tələsi)',
          severity: isFreeProvider ? 'Yüksək' : 'Orta',
          detail: `"${localPart}" hissəsi istifadəçidə rəsmi xidmət və ya təhlükəsizlik şöbəsi təəssüratı yaratmaq üçün seçilib.`,
        });
      }

      // Optional subject/body content phishing inspection
      if (bodyLower.trim()) {
        const otpKeywords = ['otp', 'cvv', '3d secure', 'sms kod', 'kart nömrəsi', 'kart nomresi', 'şifrəni təsdiqlə', 'hesabınız bloklanacaq', 'gömrük rüsumu', 'gomruk rusumu', 'anydesk', '.apk'];
        const hits = otpKeywords.filter((k) => bodyLower.includes(k));
        if (hits.length > 0 && !isOfficialDomain) {
          riskScore += Math.min(48, hits.length * 22);
          findings.push({
            title: 'Məktub Mətnində Fişinq / Tələ İzləri',
            severity: 'Yüksək',
            detail: `Məktubda yüksək riskli ifadələr aşkarlandı: ${hits.join(', ')}.`,
          });
        }
      }

      // Live DNS MX / SPF / DMARC verification
      let hasMx = false;
      let hasSpf = false;
      let hasDmarc = false;
      let dmarcPolicy = 'Yoxdur';

      const [mxRecords, txtRecords, dmarcRecords] = await Promise.all([
        Promise.race([
          dns.promises.resolveMx(domain).catch(() => []),
          new Promise<Array<{ exchange: string; priority: number }>>((r) => setTimeout(() => r([]), 2400)),
        ]),
        Promise.race([
          dns.promises.resolveTxt(domain).catch(() => []),
          new Promise<string[][]>((r) => setTimeout(() => r([]), 2400)),
        ]),
        Promise.race([
          dns.promises.resolveTxt(`_dmarc.${domain}`).catch(() => []),
          new Promise<string[][]>((r) => setTimeout(() => r([]), 2400)),
        ]),
      ]);

      hasMx = mxRecords.length > 0;
      const flatTxt = txtRecords.map((parts) => parts.join(''));
      hasSpf = flatTxt.some((t) => t.toLowerCase().includes('v=spf1'));
      const flatDmarc = dmarcRecords.map((parts) => parts.join(''));
      const dmarcLine = flatDmarc.find((t) => t.toLowerCase().includes('v=dmarc1'));
      if (dmarcLine) {
        hasDmarc = true;
        const pMatch = /\bp=([a-z]+)/i.exec(dmarcLine);
        dmarcPolicy = pMatch ? `Aktiv (p=${pMatch[1].toLowerCase()})` : 'Aktiv';
      }

      if (!hasMx) {
        riskScore += 45;
        if (senderType === 'Rəsmi Qurum / Korporativ') senderType = 'Şübhəli / Saxta Domen';
        findings.push({
          title: 'Poçt Serveri (MX Qeydi) Mövcud Deyil',
          severity: 'Yüksək',
          detail: `"${domain}" ünvanının aktiv e-poçt serveri tapılmadı — bu ünvandan real cavab almaq və ya rəsmi yazışma aparmaq mümkün deyil.`,
        });
      } else if (!isFreeProvider) {
        if (hasSpf && hasDmarc) {
          findings.push({
            title: 'SPF və DMARC Saxtalaşdırma Qorunması Aktivdir',
            severity: 'Məlumat',
            detail: `Domenin rəsmi poçt təhlükəsizlik qeydləri mövcuddur (DMARC: ${dmarcPolicy}).`,
          });
        } else if (!isOfficialDomain) {
          riskScore += 18;
          findings.push({
            title: 'Natamam Poçt Təhlükəsizliyi (SPF / DMARC Əksikliyi)',
            severity: 'Orta',
            detail: `Domenin ${!hasSpf && !hasDmarc ? 'SPF və DMARC' : !hasSpf ? 'SPF' : 'DMARC'} qorunması yoxdur; bu ünvanın adı asanlıqla saxtalaşdırıla bilər.`,
          });
        }
      }

      // Community complaints / trust overrides
      const combinedComplaints = (emailRecord?.complaints || 0) + (siteRecord && !siteRecord.trusted ? siteRecord.complaints : 0);
      const isTrustedByCommunity = Boolean(emailRecord?.trusted || siteRecord?.trusted);

      if (emailRecord?.trusted) {
        riskScore = Math.min(riskScore, 8);
        findings.unshift({
          title: 'İcma Tərəfindən Təsdiqlənmiş Etibarlı Ünvan',
          severity: 'Məlumat',
          detail: emailRecord.note || 'İstifadəçilər bu e-poçt ünvanını real və etibarlı kimi təsdiqləyib.',
        });
      } else if (emailRecord && emailRecord.complaints > 0) {
        riskScore = Math.max(riskScore, 86);
        findings.unshift({
          title: `E-poçt Üzrə İcma Şikayəti (${emailRecord.complaints} şikayət)`,
          severity: 'Yüksək',
          detail: emailRecord.note || 'İstifadəçilər bu ünvandan saxta və ya fırıldaqçı məktub gəldiyini bildirib.',
        });
      } else if (siteRecord && !siteRecord.trusted && siteRecord.complaints > 0) {
        riskScore = Math.max(riskScore, 82);
        findings.unshift({
          title: `Göndərən Domen Şikayət Bazasında (${siteRecord.complaints} şikayət)`,
          severity: 'Yüksək',
          detail: siteRecord.note || 'Bu domen fırıldaqçılıq şikayətləri siyahısındadır.',
        });
      }

      if (findings.length === 0) {
        findings.push({
          title: isFreeProvider ? 'Şəxsi Poçt Provayderi (Aktiv və Təmiz)' : 'Texniki Poçt Qeydləri Təmizdir',
          severity: 'Məlumat',
          detail: isFreeProvider
            ? `"${domain}" tanınmış poçt xidmətidir və icma bazasında bu ünvana qarşı şikayət tapılmayıb.`
            : 'Domenin poçt serveri aktivdir və şikayət bazasında mənfi qeyd tapılmayıb.',
        });
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

      const reputationStatus: 'Etibarlı' | 'Naməlum / Ehtiyatlı' | 'Şübhəli / Şikayətli' =
        riskLevel === 'Yüksək Risk' || combinedComplaints > 0
          ? 'Şübhəli / Şikayətli'
          : isOfficialDomain || isTrustedByCommunity
            ? 'Etibarlı'
            : riskLevel === 'Şübhəli'
              ? 'Naməlum / Ehtiyatlı'
              : isFreeProvider
                ? 'Naməlum / Ehtiyatlı'
                : 'Etibarlı';

      const verdict =
        riskLevel === 'Yüksək Risk'
          ? 'Saxta / Şikayətli E-poçt — Etibar Etməyin!'
          : riskLevel === 'Şübhəli'
            ? 'Şübhəli Göndərən — Dəqiqləşdirin'
            : isOfficialDomain || isTrustedByCommunity
              ? 'Həqiqi və Etibarlı Göndərən'
              : 'Şikayət Tapılmadı (Təmiz Görünür)';

      const identityNote = isOfficialDomain
        ? `${domain} rəsmi qurum/şirkət domenidir`
        : isDisposable
          ? `Müvəqqəti/anonim poçt xidməti (${domain})`
          : isFreeProvider
            ? `Pulsuz şəxsi poçt (${domain}) — rəsmi bank/dövlət ünvanı deyil`
            : `${domain} (Fərdi / Korporativ domen)`;

      const complaintNote =
        combinedComplaints > 0
          ? emailRecord?.note || siteRecord?.note || `Bu ünvan barədə ${combinedComplaints} şikayət qeydə alınıb.`
          : isTrustedByCommunity
            ? 'İcma tərəfindən etibarlı kimi təsdiqlənib və aktiv şikayət yoxdur.'
            : 'İcma bazasında bu ünvan barədə hələ şikayət qeydə alınmayıb.';

      const summary =
        riskLevel === 'Yüksək Risk'
          ? 'Bu e-poçt ünvanında şikayət qeydi, saxta qurum təqlidi və ya etibarsız poçt strukturu aşkarlandı. Məktubdakı linklərə basmayın.'
          : riskLevel === 'Şübhəli'
            ? 'Ünvanda bəzi şübhəli siqnallar var. Əgər özünü rəsmi şirkət kimi təqdim edirsə, rəsmi saytdakı əlaqə ünvanı ilə tutuşdurun.'
            : isFreeProvider
              ? 'Bu şəxsi e-poçt ünvanı üzrə şikayət tapılmadı. Yalnız şəxsən tanıdığınız insandırsa yazışın; bank və ya rəsmi qurum adından gəlibsə inanmayın.'
              : 'E-poçt serveri aktivdir, təqlid əlaməti və şikayət bazasında mənfi qeyd tapılmadı.';

      const recommendedAction =
        riskLevel === 'Yüksək Risk'
          ? 'Məktuba cavab verməyin, fayl/link açmayın və aşağıdan şikayət kimi işarələyin.'
          : riskLevel === 'Şübhəli'
            ? 'Pul, şifrə və ya şəxsi sənəd göndərməzdən əvvəl göndərəni zənglə təsdiqləyin.'
            : 'Yenə də e-poçtla göndərilən ödəniş linklərini açmazdan əvvəl Link Skanında yoxlayın.';

      res.json({
        result: {
          id: `email-${Date.now()}`,
          email,
          localPart,
          domain,
          riskScore: finalScore,
          riskLevel,
          verdict,
          summary,
          reputation: {
            senderType,
            reputationStatus,
            identityNote,
            complaintCount: combinedComplaints,
            isTrustedByCommunity,
            complaintNote,
          },
          dnsSecurity: {
            hasMx,
            hasSpf,
            hasDmarc,
            dmarcPolicy,
          },
          findings,
          recommendedAction,
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'E-poçt yoxlanışı zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/scan-email/report', (req: Request, res: Response) => {
    const parsed = parseAndValidateEmail(String(req.body?.email || ''));
    const note = String(req.body?.note || '').trim().slice(0, 300);
    if (!parsed) {
      res.status(400).json({ error: 'Düzgün e-poçt ünvanı təqdim edilməyib.' });
      return;
    }

    const records = readEmailReports();
    const idx = records.findIndex((r) => r.email === parsed.email);
    const now = new Date().toISOString();
    if (idx >= 0) {
      records[idx] = {
        ...records[idx],
        complaints: records[idx].complaints + 1,
        trusted: false,
        note: note || records[idx].note,
        updatedAt: now,
      };
    } else {
      records.unshift({
        email: parsed.email,
        complaints: 1,
        trusted: false,
        note: note || 'İstifadəçi tərəfindən şübhəli / fırıldaqçı e-poçt kimi bildirilib.',
        updatedAt: now,
      });
    }
    writeEmailReports(records);
    res.json({ ok: true, complaints: idx >= 0 ? records[idx].complaints : 1 });
  });

  app.post('/api/scan-email/trust', (req: Request, res: Response) => {
    const parsed = parseAndValidateEmail(String(req.body?.email || ''));
    const note = String(req.body?.note || '').trim().slice(0, 300);
    if (!parsed) {
      res.status(400).json({ error: 'Düzgün e-poçt ünvanı təqdim edilməyib.' });
      return;
    }

    const records = readEmailReports().filter((r) => r.email !== parsed.email);
    records.unshift({
      email: parsed.email,
      complaints: 0,
      trusted: true,
      note: note || 'İstifadəçi tərəfindən həqiqi / etibarlı göndərən kimi təsdiqlənib.',
      updatedAt: new Date().toISOString(),
    });
    writeEmailReports(records);
    res.json({ ok: true });
  });

  // AEGIS QR DEEP SCANNER: Redirect chain, Lookalike domains, Phishing CAPTCHA walls & Login/Card traps
  app.post('/api/scan-qr-deep', async (req: Request, res: Response) => {
    try {
      const rawPayload = String(req.body?.qrPayload || '').trim();
      if (!rawPayload) {
        res.status(400).json({ error: 'QR kod məzmunu göndərilməyib.' });
        return;
      }
      if (rawPayload.length > 4096) {
        res.status(400).json({ error: 'QR kod məzmunu çox uzundur.' });
        return;
      }

      const lowerRaw = rawPayload.toLowerCase();

      // Handle non-web QR types honestly
      if (lowerRaw.startsWith('tel:')) {
        const phone = normalizePhoneNumber(rawPayload.slice(4));
        const threats = readThreats();
        const found = threats.find((t) => t.phoneNumber === phone);
        const riskScore = found ? Math.max(82, found.riskScore) : 28;
        const riskLevel = riskScore >= 65 ? 'Yüksək Risk' : 'Şübhəli';
        res.json({
          result: {
            id: `qr-${Date.now()}`,
            payloadType: 'tel',
            rawPayload,
            redirectChain: [],
            captchaTrapDetected: false,
            loginOrCardFormDetected: false,
            safeToOpen: !found,
            riskScore,
            riskLevel,
            verdict: found ? 'Şikayətli Zəng QR Kodu!' : 'Avtomatik Zəng QR Kodu',
            summary: found
              ? `Bu QR kod icma bazasında ${found.reportCount} dəfə şikayət edilmiş nömrəyə (${phone}) zəng açır.`
              : `Bu QR kod birbaşa telefon zəngi (${phone || rawPayload}) başladır. Zəng etməzdən əvvəl nömrəni yoxlayın.`,
            warnings: found ? [`Şikayət qeydi: ${found.note}`] : ['Tanımadığınız QR kodlardan birbaşa zəng açmayın.'],
            recommendedAction: found ? 'Zəng etməyin və nömrəni bloklayın.' : 'Nömrə bölməsində yoxladıqdan sonra zəng edin.',
            scannedAt: new Date().toISOString(),
          },
        });
        return;
      }

      if (lowerRaw.startsWith('wifi:')) {
        const isOpen = /T:nopass/i.test(rawPayload) || !/T:(WPA|WPA2|SAE)/i.test(rawPayload);
        res.json({
          result: {
            id: `qr-${Date.now()}`,
            payloadType: 'wifi',
            rawPayload,
            redirectChain: [],
            captchaTrapDetected: false,
            loginOrCardFormDetected: false,
            safeToOpen: !isOpen,
            riskScore: isOpen ? 58 : 22,
            riskLevel: isOpen ? 'Şübhəli' : 'Təhlükəsiz',
            verdict: isOpen ? 'Şifrəsiz / Riskli Wi-Fi QR Kodu' : 'Wi-Fi Qoşulma QR Kodu',
            summary: isOpen
              ? 'Bu QR kod cihazınızı şifrəsiz açıq Wi-Fi şəbəkəsinə bağlamağa çalışır; trafikiniz izlənə bilər.'
              : 'Bu QR kod Wi-Fi şəbəkə məlumatıdır. Yalnız etibar etdiyiniz məkanın şəbəkəsinə qoşulun.',
            warnings: isOpen ? ['Şifrəsiz Wi-Fi şəbəkələrində bank tətbiqlərinə daxil olmaq təhlükəlidir.'] : [],
            recommendedAction: 'İctimai Wi-Fi şəbəkələrində bank və kart əməliyyatı aparmayın.',
            scannedAt: new Date().toISOString(),
          },
        });
        return;
      }

      if (lowerRaw.startsWith('upi:') || rawPayload.startsWith('000201')) {
        res.json({
          result: {
            id: `qr-${Date.now()}`,
            payloadType: 'payment',
            rawPayload,
            redirectChain: [],
            captchaTrapDetected: false,
            loginOrCardFormDetected: false,
            safeToOpen: true,
            riskScore: 36,
            riskLevel: 'Şübhəli',
            verdict: 'Ödəniş QR Kodu — Məbləği Yoxlayın',
            summary: 'Bu QR kod birbaşa ödəniş əməliyyatı başladır. Fırıldaqçılar bəzən kassa QR kodlarının üzərinə öz QR kodlarını yapışdırır.',
            warnings: ['Ödənişi təsdiqləməzdən əvvəl ekranda görünən alıcı adını və məbləği mütləq yoxlayın.'],
            recommendedAction: 'Yalnız rəsmi bank tətbiqinizdə alıcı adını təsdiqlədikdən sonra ödəyin.',
            scannedAt: new Date().toISOString(),
          },
        });
        return;
      }

      const urlMatch = /^https?:\/\/[^\s]+$/i.test(rawPayload)
        ? rawPayload
        : rawPayload.match(/https?:\/\/[^\s]+/i)?.[0] ||
          (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(rawPayload) ? `https://${rawPayload}` : '');

      if (!urlMatch) {
        res.json({
          result: {
            id: `qr-${Date.now()}`,
            payloadType: 'text',
            rawPayload,
            redirectChain: [],
            captchaTrapDetected: false,
            loginOrCardFormDetected: false,
            safeToOpen: true,
            riskScore: 10,
            riskLevel: 'Təhlükəsiz',
            verdict: 'Adi Mətn QR Kodu',
            summary: 'QR kodun tərkibində veb link və ya icra əmri tapılmadı — yalnız mətn daşıyır.',
            warnings: [],
            recommendedAction: 'Mətndə şübhəli tələb yoxdursa təhlükəsizdir.',
            scannedAt: new Date().toISOString(),
          },
        });
        return;
      }

      let initialParsed: URL;
      try {
        initialParsed = new URL(urlMatch);
      } catch {
        res.status(400).json({ error: 'QR kod daxilindəki link formatı düzgün deyil.' });
        return;
      }

      if (initialParsed.protocol !== 'http:' && initialParsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Yalnız http:// və ya https:// linkləri skan edilə bilər.' });
        return;
      }

      const initialSsrCheck = await resolveAndAssertPublicHostname(initialParsed.hostname);
      if (!initialSsrCheck.safe) {
        res.status(400).json({ error: 'Daxili və ya lokal şəbəkə ünvanları skan edilə bilməz.' });
        return;
      }

      // Follow redirect chain manually & safely (max 6 hops)
      const redirectChain: Array<{ step: number; url: string; domain: string; status: number }> = [];
      let currentUrl = initialParsed.toString();
      let finalHtml = '';
      let finalContentType = '';
      let ssrfBlockedInRedirect = false;
      let hopCount = 0;

      while (hopCount < 6) {
        hopCount += 1;
        let hopUrl: URL;
        try {
          hopUrl = new URL(currentUrl);
        } catch {
          break;
        }
        if (hopUrl.protocol !== 'http:' && hopUrl.protocol !== 'https:') {
          break;
        }
        const hostSafety = await resolveAndAssertPublicHostname(hopUrl.hostname);
        if (!hostSafety.safe) {
          ssrfBlockedInRedirect = true;
          break;
        }

        try {
          const fetchRes = await fetch(hopUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
              'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/128.0 Mobile Safari/537.36',
              Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(3800),
          });

          redirectChain.push({
            step: hopCount,
            url: hopUrl.toString(),
            domain: hopUrl.hostname.toLowerCase(),
            status: fetchRes.status,
          });

          if (fetchRes.status >= 300 && fetchRes.status < 400) {
            const loc = fetchRes.headers.get('location');
            if (!loc) break;
            currentUrl = new URL(loc, hopUrl).toString();
            continue;
          }

          finalContentType = (fetchRes.headers.get('content-type') || '').toLowerCase();
          if (finalContentType.includes('text/html') || finalContentType.includes('application/xhtml') || !finalContentType) {
            const reader = fetchRes.body?.getReader();
            if (reader) {
              const chunks: Uint8Array[] = [];
              let totalBytes = 0;
              while (totalBytes < 200 * 1024) {
                const { done, value } = await reader.read();
                if (done || !value) break;
                chunks.push(value);
                totalBytes += value.length;
              }
              try {
                await reader.cancel();
              } catch {
                // ignore
              }
              finalHtml = Buffer.concat(chunks).toString('utf-8');
            }

            // Detect meta refresh redirect if any
            const metaRefresh = /<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'>\s]+)/i.exec(finalHtml);
            if (metaRefresh?.[1] && hopCount < 6) {
              const nextMetaUrl = new URL(metaRefresh[1], hopUrl).toString();
              if (nextMetaUrl !== currentUrl) {
                currentUrl = nextMetaUrl;
                continue;
              }
            }
          }
          break;
        } catch {
          redirectChain.push({
            step: hopCount,
            url: hopUrl.toString(),
            domain: hopUrl.hostname.toLowerCase(),
            status: 0,
          });
          break;
        }
      }

      const finalParsed = new URL(currentUrl);
      const finalDomain = finalParsed.hostname.toLowerCase();
      const initialDomain = initialParsed.hostname.toLowerCase();
      const isFinalOfficial = OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(finalDomain, d));

      const warnings: string[] = [];
      let riskScore = 8;

      if (ssrfBlockedInRedirect) {
        riskScore = 96;
        warnings.push('Yönləndirmə zənciri gizli daxili/lokal şəbəkə ünvanına keçməyə cəhd etdi!');
      }

      const distinctDomains = Array.from(new Set(redirectChain.map((h) => h.domain)));
      if (redirectChain.length > 1 || distinctDomains.length > 1) {
        if (!isFinalOfficial) {
          riskScore += 28;
        }
        warnings.push(
          `QR kod ${redirectChain.length} mərhələli yönləndirmə zəncirindən keçir (${initialDomain} → ${finalDomain}).`
        );
      }

      const lookalikeMatch = detectLookalikeDomain(finalDomain) || detectLookalikeDomain(initialDomain);
      if (lookalikeMatch) {
        riskScore = Math.max(riskScore, 88);
        warnings.push(lookalikeMatch.reason);
      }

      // Inspect HTML behind QR for CAPTCHA traps & Fake login/card forms
      const htmlLower = finalHtml.toLowerCase();
      const hasCaptchaMarkers =
        htmlLower.includes('g-recaptcha') ||
        htmlLower.includes('recaptcha/api.js') ||
        htmlLower.includes('hcaptcha.com') ||
        htmlLower.includes('cf-turnstile') ||
        htmlLower.includes('challenges.cloudflare.com') ||
        htmlLower.includes('verify you are human') ||
        htmlLower.includes('mən robot deyiləm') ||
        htmlLower.includes('men robot deyilem');

      let captchaTrapDetected = false;
      let captchaDetail: string | undefined;
      if (hasCaptchaMarkers && !isFinalOfficial) {
        captchaTrapDetected = true;
        riskScore = Math.max(riskScore, 84);
        captchaDetail =
          'Bu naməlum/şübhəli səhifə avtomatik təhlükəsizlik skanerləri gizlətmək üçün CAPTCHA ("Robot deyiləm") divarı arxasında açılır.';
        warnings.push(captchaDetail);
      }

      const hasForm = htmlLower.includes('<form') || htmlLower.includes('<input');
      const hasPasswordOrCard =
        htmlLower.includes('type="password"') ||
        htmlLower.includes("type='password'") ||
        /(cvv|cvc|otp|sms.?kod|kart.?n[öo]mr|pin.?kod|bank.?şifr|3d.?secure)/i.test(finalHtml);

      let loginOrCardFormDetected = false;
      let formDetail: string | undefined;
      if (hasForm && hasPasswordOrCard && !isFinalOfficial) {
        loginOrCardFormDetected = true;
        riskScore = Math.max(riskScore, 92);
        formDetail =
          'Səhifənin arxasında şifrə, bank kartı (CVV) və ya SMS OTP kodu toplayan saxta giriş forması aşkarlandı!';
        warnings.push(formDetail);
      }

      // Combine with standard link structural + community + RDAP/SSL rules on final domain
      const siteRecord = readSiteReports().find(
        (r) => r.domain === finalDomain || isDomainExactOrSubdomain(finalDomain, r.domain)
      );
      if (siteRecord?.trusted) {
        riskScore = Math.min(riskScore, 10);
      } else if (siteRecord && siteRecord.complaints > 0) {
        riskScore = Math.max(riskScore, 88);
        warnings.unshift(`İcma bazasında "${finalDomain}" barədə ${siteRecord.complaints} fırıldaq şikayəti var.`);
      }

      const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.work', '.icu', '.buzz'];
      if (!isFinalOfficial && suspiciousTlds.some((tld) => finalDomain.endsWith(tld))) {
        riskScore = Math.max(riskScore, 74);
        warnings.push(`Son hədəf domenin (${finalDomain}) sonluğu yüksək riskli fişinq zonasındadır.`);
      }

      if (finalParsed.pathname.toLowerCase().endsWith('.apk') || finalParsed.pathname.toLowerCase().endsWith('.exe')) {
        riskScore = Math.max(riskScore, 90);
        warnings.push('QR kod birbaşa zərərli ola biləcək quraşdırıcı (.APK / .EXE) fayl yükləyir!');
      }

      if (isFinalOfficial && !lookalikeMatch && !captchaTrapDetected && !loginOrCardFormDetected && !ssrfBlockedInRedirect) {
        riskScore = 5;
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';
      const safeToOpen =
        riskLevel === 'Təhlükəsiz' &&
        !lookalikeMatch &&
        !captchaTrapDetected &&
        !loginOrCardFormDetected &&
        !ssrfBlockedInRedirect;

      const verdict =
        riskLevel === 'Yüksək Risk'
          ? 'Təhlükəli QR Fişinq — Linki Açmayın!'
          : riskLevel === 'Şübhəli'
            ? 'Şübhəli QR Linki — Diqqətli Olun'
            : 'QR Linki Təhlükəsiz Görünür';

      const summary =
        riskLevel === 'Yüksək Risk'
          ? `AEGIS QR dərin araşdırması "${finalDomain}" ünvanında ciddi təhlükə (oxşadılmış domen, CAPTCHA arxası tələ və ya saxta kart/giriş forması) aşkarladı. Açmazdan əvvəl dayandırıldı.`
          : riskLevel === 'Şübhəli'
            ? `QR kod "${finalDomain}" saytına aparır, lakin yönləndirmə və ya domen etibarlılığı tam təsdiqlənmir.`
            : `QR kodun yönləndirmə zənciri və hədəf səhifəsi ("${finalDomain}") yoxlanıldı; fişinq və ya gizli tələ əlaməti tapılmadı.`;

      const recommendedAction =
        riskLevel === 'Yüksək Risk'
          ? 'Bu QR linkini qətiyyən açmayın, heç bir kart, şifrə və ya OTP kodu daxil etməyin.'
          : riskLevel === 'Şübhəli'
            ? 'Bank və ya rəsmi xidmətdirsə, QR yerinə rəsmi tətbiqin özünü açaraq əməliyyatı aparın.'
            : 'Sayt təmiz görünür, lakin ödəniş zamanı ünvan sətrini bir daha yoxlayın.';

      res.json({
        result: {
          id: `qr-${Date.now()}`,
          payloadType: 'url',
          rawPayload,
          initialUrl: initialParsed.toString(),
          finalUrl: finalParsed.toString(),
          finalDomain,
          redirectChain:
            redirectChain.length > 0
              ? redirectChain
              : [{ step: 1, url: finalParsed.toString(), domain: finalDomain, status: 0 }],
          lookalikeMatch,
          captchaTrapDetected,
          captchaDetail,
          loginOrCardFormDetected,
          formDetail,
          safeToOpen,
          riskScore: finalScore,
          riskLevel,
          verdict,
          summary,
          warnings,
          recommendedAction,
          scannedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'QR dərin araşdırma zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  // AEGIS PERMISSION INTELLIGENCE
  const PERMISSION_CATALOG: Record<
    string,
    {
      behavior: string;
      androidPermission: string;
      riskLevel: 'Yüksək' | 'Orta' | 'Aşağı';
      whyDangerous: string;
      howToDisable: string;
    }
  > = {
    BIND_ACCESSIBILITY_SERVICE: {
      behavior: 'Accessibility icazəsi',
      androidPermission: 'android.permission.BIND_ACCESSIBILITY_SERVICE',
      riskLevel: 'Yüksək',
      whyDangerous:
        'Ekrandakı bütün yazıları (bank şifrələri, mesajlar, balans) oxumağa və sizin yerinizə düymələrə basaraq pul köçürməyə imkan verir. Android bank trojanlarının əsas hücum yoludur.',
      howToDisable:
        'Ayarlar → Əlçatanlıq (Accessibility) → Quraşdırılmış tətbiqlər → Tətbiqi seçin və söndürün.',
    },
    SYSTEM_ALERT_WINDOW: {
      behavior: 'Ekran üzərinə çıxma',
      androidPermission: 'android.permission.SYSTEM_ALERT_WINDOW',
      riskLevel: 'Orta',
      whyDangerous:
        'Bank tətbiqinizin üzərinə saxta və ya görünməz pəncərə qoyaraq daxil etdiyiniz kart PIN/şifrəsini oğurlaya (Overlay / Tapjacking hücumu) bilər.',
      howToDisable:
        'Ayarlar → Tətbiqlər → Xüsusi tətbiq girişi → Digər tətbiqlərin üzərində göstər → İcazəni bağlayın.',
    },
    REQUEST_INSTALL_PACKAGES: {
      behavior: 'Naməlum mənbədən quraşdırma',
      androidPermission: 'android.permission.REQUEST_INSTALL_PACKAGES',
      riskLevel: 'Yüksək',
      whyDangerous:
        'Google Play yoxlamasından keçməyən əlavə zərərli APK fayllarını sizin xəbəriniz olmadan telefona yükləyib quraşdıra bilər.',
      howToDisable:
        'Ayarlar → Tətbiqlər → Xüsusi tətbiq girişi → Naməlum tətbiqləri quraşdır → Həmin tətbiq üçün icazəni ləğv edin.',
    },
    BIND_NOTIFICATION_LISTENER_SERVICE: {
      behavior: 'Bildiriş oxuma icazəsi',
      androidPermission: 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
      riskLevel: 'Yüksək',
      whyDangerous:
        'Bütün bildirişləri — o cümlədən bankların göndərdiyi 3D Secure və SMS OTP təsdiq kodlarını gizlicə oxuyub hücumçuya ötürə bilər.',
      howToDisable:
        'Ayarlar → Bildirişlər → Bildiriş girişi (Notification access) → Şübhəli tətbiqin icazəsini söndürün.',
    },
    READ_SMS: {
      behavior: 'SMS oxuma və ələ keçirmə',
      androidPermission: 'android.permission.READ_SMS / RECEIVE_SMS',
      riskLevel: 'Yüksək',
      whyDangerous:
        'Banklardan və dövlət xidmətlərindən gələn birdəfəlik OTP təsdiq kodlarını gizlicə oxumağa imkan verir.',
      howToDisable:
        'Ayarlar → Tətbiqlər → [Tətbiq adı] → İcazələr → SMS → "İcazə vermə" seçin.',
    },
    BIND_DEVICE_ADMIN: {
      behavior: 'Cihaz Administratoru (Device Admin)',
      androidPermission: 'android.permission.BIND_DEVICE_ADMIN',
      riskLevel: 'Yüksək',
      whyDangerous:
        'Tətbiqin telefondan adi qaydada silinməsini əngəlləyir və ekranı kilidləmək kimi tam sistem səlahiyyəti verir.',
      howToDisable:
        'Ayarlar → Təhlükəsizlik → Cihaz admin tətbiqləri → Tətbiqi deaktiv edin, sonra quraşdırmanı silin.',
    },
    READ_CONTACTS: {
      behavior: 'Kontaktlar və Zəng tarixçəsi',
      androidPermission: 'android.permission.READ_CONTACTS / READ_CALL_LOG',
      riskLevel: 'Orta',
      whyDangerous:
        'Bütün yaxınlarınızın nömrələrini toplayaraq sizin adınızdan pul istəyən və ya fişinq linkli mesajlar yaymaq üçün istifadə oluna bilər.',
      howToDisable:
        'Ayarlar → Tətbiqlər → [Tətbiq adı] → İcazələr → Kontaktlar / Zəng jurnalı → "İcazə vermə" seçin.',
    },
    RECORD_AUDIO: {
      behavior: 'Mikrofon və Kamera girişi',
      androidPermission: 'android.permission.RECORD_AUDIO / CAMERA',
      riskLevel: 'Orta',
      whyDangerous:
        'Ehtiyacı olmayan tətbiqə verildikdə arxa planda gizli səs və görüntü qeydi aparma riski yaradır.',
      howToDisable:
        'Ayarlar → Məxfilik → İcazə meneceri → Mikrofon / Kamera → "İcazə vermə" seçin.',
    },
    ACCESS_FINE_LOCATION: {
      behavior: 'Dəqiq Məkan (GPS)',
      androidPermission: 'android.permission.ACCESS_FINE_LOCATION',
      riskLevel: 'Orta',
      whyDangerous:
        'Ev, iş ünvanınızı və gündəlik hərəkət marşrutunuzu izləyir; fənər/təmizləyici kimi tətbiqlərə lazım deyil.',
      howToDisable:
        'Ayarlar → Məkan → Tətbiq icazələri → "İcazə vermə" və ya "Yalnız istifadə edərkən" seçin.',
    },
    INTERNET: {
      behavior: 'Şəbəkə / Arxa plan datası',
      androidPermission: 'android.permission.INTERNET',
      riskLevel: 'Aşağı',
      whyDangerous:
        'Təkbaşına standart icazədir, lakin SMS və ya Accessibility icazəsi ilə birləşəndə məlumatları kənar serverə göndərir.',
      howToDisable:
        'Ayarlar → Tətbiqlər → [Tətbiq adı] → Mobil data və Wi-Fi → Arxa plan məlumatını bağlayın.',
    },
  };

  app.post('/api/analyze-permissions', (req: Request, res: Response) => {
    try {
      const appName = String(req.body?.appName || 'Seçilmiş Tətbiq').trim().slice(0, 120) || 'Seçilmiş Tətbiq';
      const rawPerms = Array.isArray(req.body?.permissions)
        ? req.body.permissions.map((p: unknown) => String(p).trim().toUpperCase())
        : [];
      const apkBase64 = typeof req.body?.apkBase64 === 'string' ? req.body.apkBase64 : '';

      const detectedKeys = new Set<string>();
      let source: 'manual' | 'apk' = 'manual';

      if (apkBase64) {
        source = 'apk';
        const buf = Buffer.from(apkBase64, 'base64');
        if (buf.length === 0 || buf.length > 16 * 1024 * 1024) {
          res.status(400).json({ error: 'APK faylı boşdur və ya 16 MB-dan böyükdür.' });
          return;
        }
        const rawText = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString('latin1').toUpperCase();
        for (const key of Object.keys(PERMISSION_CATALOG)) {
          if (rawText.includes(key)) detectedKeys.add(key);
        }
        if (rawText.includes('RECEIVE_SMS')) detectedKeys.add('READ_SMS');
        if (rawText.includes('CAMERA')) detectedKeys.add('RECORD_AUDIO');
      }

      for (const p of rawPerms) {
        for (const key of Object.keys(PERMISSION_CATALOG)) {
          if (p === key || p.includes(key)) detectedKeys.add(key);
        }
        if (p === 'RECEIVE_SMS') detectedKeys.add('READ_SMS');
        if (p === 'CAMERA') detectedKeys.add('RECORD_AUDIO');
      }

      const rows = Array.from(detectedKeys)
        .map((id) => ({ id, ...PERMISSION_CATALOG[id] }))
        .sort((a, b) => {
          const rank = { Yüksək: 3, Orta: 2, Aşağı: 1 };
          return rank[b.riskLevel] - rank[a.riskLevel];
        });

      const highCount = rows.filter((r) => r.riskLevel === 'Yüksək').length;
      const medCount = rows.filter((r) => r.riskLevel === 'Orta').length;

      let riskScore = rows.length === 0 ? 5 : 10 + highCount * 28 + medCount * 12;
      let comboWarning: string | undefined;

      if (detectedKeys.has('BIND_ACCESSIBILITY_SERVICE') && (detectedKeys.has('SYSTEM_ALERT_WINDOW') || detectedKeys.has('REQUEST_INSTALL_PACKAGES'))) {
        riskScore = Math.max(riskScore, 94);
        comboWarning =
          'Kritik Kombinasiya: Accessibility + Ekran üzərinə çıxma / Naməlum quraşdırma birlikdə aşkarlandı. Bu birləşmə bank tətbiqlərini ələ keçirən trojanlar üçün xarakterikdir!';
      } else if (detectedKeys.has('READ_SMS') && detectedKeys.has('BIND_NOTIFICATION_LISTENER_SERVICE')) {
        riskScore = Math.max(riskScore, 88);
        comboWarning =
          'Kritik Kombinasiya: Həm SMS, həm də Bildiriş oxuma icazəsi eyni anda aktivdir — bütün OTP kodlarınız oxuna bilər.';
      }

      const finalScore = Math.min(100, Math.max(0, riskScore));
      const riskLevel = finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

      const verdict =
        riskLevel === 'Yüksək Risk'
          ? 'Təhlükəli İcazə Profili — Dərhal Söndürün'
          : riskLevel === 'Şübhəli'
            ? 'Orta Riskli İcazələr — Ehtiyatlı Olun'
            : 'Təhlükəsiz İcazə Səviyyəsi';

      const summary =
        rows.length === 0
          ? `${appName} üçün təhlükəli sistem icazəsi aşkarlanmadı.`
          : `${appName} üzrə ${rows.length} icazə təhlil edildi: ${highCount} Yüksək, ${medCount} Orta riskli icazə tapıldı.`;

      const recommendedAction =
        highCount > 0
          ? 'Yüksək riskli Accessibility, Naməlum quraşdırma və Bildiriş icazələrini aşağıdakı addımlarla dərhal söndürün.'
          : medCount > 0
            ? 'Tətbiqin əsas funksiyasına aid olmayan Overlay və ya Məkan icazələrini bağlayın.'
            : 'İcazə strukturu normal görünür.';

      res.json({
        result: {
          id: `perm-${Date.now()}`,
          appName,
          source,
          riskScore: finalScore,
          riskLevel,
          verdict,
          summary,
          rows,
          comboWarning,
          recommendedAction,
          analyzedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'İcazə analizi zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  // AEGIS DEVICE TRUST & PLAY INTEGRITY VERIFICATION
  app.post('/api/device-trust', (req: Request, res: Response) => {
    try {
      const userAgent = String(req.body?.userAgent || req.headers['user-agent'] || '').slice(0, 500);
      const platform = String(req.body?.platform || 'Naməlum').slice(0, 80);
      const platformVersion = String(req.body?.platformVersion || '').slice(0, 40);
      const browserMajor = Number(req.body?.browserMajor || 0) || 0;
      const isSecureContext = req.body?.isSecureContext !== false;
      const isStandalonePwa = Boolean(req.body?.isStandalonePwa);
      const isAndroid = Boolean(req.body?.isAndroid) || /android/i.test(userAgent);

      const playProtectStatus = String(req.body?.playProtectStatus || 'active'); // 'active' | 'disabled' | 'unknown'
      const patchAgeMonths = String(req.body?.patchAgeMonths || 'current'); // 'current' | '3_to_6' | 'over_6' | 'unknown'
      const unknownSourcesEnabled = Boolean(req.body?.unknownSourcesEnabled);
      const usbDebuggingEnabled = Boolean(req.body?.usbDebuggingEnabled);
      const accessibilityAbuseRisk = Boolean(req.body?.accessibilityAbuseRisk);
      const bootloaderOrRootSuspected = Boolean(req.body?.bootloaderOrRootSuspected);
      const integrityToken = String(req.body?.integrityToken || '').trim();

      let trustScore = 96;
      const checks: Array<{
        id: string;
        label: string;
        status: 'Təhlükəsiz' | 'Diqqət' | 'Risk';
        detail: string;
        actionStep?: string;
      }> = [];
      const recommendedActions: string[] = [];

      // 1. OS & Android version check
      const androidVerMatch = /Android\s+(\d+(?:\.\d+)?)/i.exec(userAgent);
      const parsedAndroidMajor = platformVersion
        ? parseInt(platformVersion, 10)
        : androidVerMatch
          ? parseInt(androidVerMatch[1], 10)
          : NaN;

      if (isAndroid && !Number.isNaN(parsedAndroidMajor)) {
        if (parsedAndroidMajor <= 11) {
          trustScore -= 24;
          checks.push({
            id: 'os-version',
            label: `Android Əməliyyat Sistemi (Android ${parsedAndroidMajor})`,
            status: 'Risk',
            detail: `Android ${parsedAndroidMajor} artıq rəsmi təhlükəsizlik yeniləmələri almır.`,
            actionStep: 'Ayarlar → Sistem → Sistem yeniləməsi bölməsindən yeni versiyanı yoxlayın.',
          });
          recommendedActions.push('Köhnəlmiş Android versiyasını yeniləyin və ya yalnız Play Store tətbiqlərindən istifadə edin.');
        } else {
          checks.push({
            id: 'os-version',
            label: `Android Əməliyyat Sistemi (Android ${parsedAndroidMajor})`,
            status: 'Təhlükəsiz',
            detail: 'Aktiv təhlükəsizlik dəstəyi olan müasir Android platformasıdır.',
          });
        }
      } else {
        checks.push({
          id: 'os-version',
          label: `Cihaz Platforması (${platform})`,
          status: 'Təhlükəsiz',
          detail: isStandalonePwa
            ? 'Quraşdırılmış tətbiq (PWA) mühitində işləyir.'
            : 'Brauzer mühitində işləyir; tam aparat yoxlaması Android APK ilə aktivləşir.',
        });
      }

      // 2. Security patch recency
      let patchLabel = 'Aktual (Son 90 gün)';
      if (patchAgeMonths === 'over_6') {
        trustScore -= 20;
        patchLabel = 'Köhnəlmiş (6+ ay)';
        checks.push({
          id: 'security-patch',
          label: 'Android Təhlükəsizlik Yeniləməsi',
          status: 'Risk',
          detail: '6 aydan köhnə təhlükəsizlik yaması məlum sistem boşluqlarına qarşı cihazı zəif qoyur.',
          actionStep: 'Ayarlar → Təhlükəsizlik və Məxfilik → Yeniləmələr → Təhlükəsizlik yeniləməsini quraşdırın.',
        });
        recommendedActions.push('Android təhlükəsizlik yamasını dərhal yeniləyin.');
      } else if (patchAgeMonths === '3_to_6' || patchAgeMonths === 'unknown') {
        trustScore -= 8;
        patchLabel = patchAgeMonths === '3_to_6' ? 'Orta köhnəlik (3-6 ay)' : 'Təsdiqlənməyib';
        checks.push({
          id: 'security-patch',
          label: 'Android Təhlükəsizlik Yeniləməsi',
          status: 'Diqqət',
          detail: 'Təhlükəsizlik yamasının son 3 ayda yeniləndiyini telefon ayarlarından yoxlayın.',
          actionStep: 'Ayarlar → Telefon haqqında → Android təhlükəsizlik yaması tarixinə baxın.',
        });
      } else {
        checks.push({
          id: 'security-patch',
          label: 'Android Təhlükəsizlik Yeniləməsi',
          status: 'Təhlükəsiz',
          detail: 'Sistem təhlükəsizlik yamaları aktualdır.',
        });
      }

      // 3. Play Protect status
      let playProtectLabel = 'Aktiv və Yoxlayır';
      if (playProtectStatus === 'disabled') {
        trustScore -= 28;
        playProtectLabel = 'Söndürülüb (Təhlükəli!)';
        checks.push({
          id: 'play-protect',
          label: 'Google Play Protect',
          status: 'Risk',
          detail: 'Play Protect söndürüldükdə zərərli APK tətbiqləri avtomatik bloklanmır.',
          actionStep: 'Google Play Store → Profil → Play Protect → Ayarlar → "Tətbiqləri Play Protect ilə skan et" aktiv edin.',
        });
        recommendedActions.push('Google Play Protect funksiyasını dərhal aktivləşdirin.');
      } else if (playProtectStatus === 'unknown') {
        trustScore -= 10;
        playProtectLabel = 'Yoxlama tələb olunur';
        checks.push({
          id: 'play-protect',
          label: 'Google Play Protect',
          status: 'Diqqət',
          detail: 'Play Protect statusu təsdiqlənməyib.',
          actionStep: 'Google Play Store → Profil → Play Protect bölməsindən "Skan et" düyməsinə basın.',
        });
      } else {
        checks.push({
          id: 'play-protect',
          label: 'Google Play Protect',
          status: 'Təhlükəsiz',
          detail: 'Zərərli tətbiq qoruması aktivdir.',
        });
      }

      // 4. Risky app & environment signals
      if (unknownSourcesEnabled) {
        trustScore -= 20;
        checks.push({
          id: 'unknown-sources',
          label: 'Naməlum Mənbədən Quraşdırma',
          status: 'Risk',
          detail: 'Brauzer və ya WhatsApp üzərindən APK quraşdırılmasına icazə açıqdır.',
          actionStep: 'Ayarlar → Tətbiqlər → Xüsusi giriş → Naməlum tətbiqləri quraşdır → WhatsApp/Chrome üçün bağlayın.',
        });
        recommendedActions.push('WhatsApp və brauzerlər üçün "Naməlum tətbiq quraşdırması" icazəsini söndürün.');
      }

      if (accessibilityAbuseRisk) {
        trustScore -= 24;
        checks.push({
          id: 'accessibility-env',
          label: 'Şübhəli Accessibility (Əlçatanlıq) Tətbiqi',
          status: 'Risk',
          detail: 'Naməlum tətbiqə Accessibility icazəsi verilməsi ekran və bank məlumatlarının oğurlanmasına yol aça bilər.',
          actionStep: 'Ayarlar → Əlçatanlıq → Quraşdırılmış tətbiqlər bölməsindən tanımadığınız xidmətləri bağlayın.',
        });
        recommendedActions.push('Tanımadığınız tətbiqlərin Accessibility icazəsini dərhal ləğv edin.');
      }

      if (usbDebuggingEnabled) {
        trustScore -= 14;
        checks.push({
          id: 'usb-debug',
          label: 'Developer Options & USB Debugging',
          status: 'Diqqət',
          detail: 'USB Debugging açıq olduqda naməlum kompüter və ya ictimai şarj kabelləri üzərindən məlumat riski artır.',
          actionStep: 'Ayarlar → Geliştirici seçimləri (Developer Options) → USB Debugging funksiyasını bağlayın.',
        });
      }

      if (bootloaderOrRootSuspected) {
        trustScore -= 30;
        checks.push({
          id: 'root-bootloader',
          label: 'Root / Bootloader Bütövlüyü',
          status: 'Risk',
          detail: 'Root və ya açıq bootloader cihazın əsas təhlükəsizlik qatını zəiflədir; Play Integrity MEETS_DEVICE_INTEGRITY keçmir.',
          actionStep: 'Bank tətbiqləri istifadə edilən əsas cihazda Root girişini deaktiv edin.',
        });
        recommendedActions.push('Root/Bootloader müdaxiləsini aradan qaldırın.');
      }

      // 5. Browser / WebView & TLS telemetry
      if (!isSecureContext) {
        trustScore -= 18;
        checks.push({
          id: 'https-context',
          label: 'Şifrəli Bağlantı (HTTPS / TLS)',
          status: 'Risk',
          detail: 'Cari bağlantı təhlükəsiz HTTPS mühitində deyil.',
        });
      } else {
        checks.push({
          id: 'https-context',
          label: 'Şifrəli Bağlantı (HTTPS / TLS)',
          status: 'Təhlükəsiz',
          detail: browserMajor > 0 ? `Brauzer / WebView mühərriki (v${browserMajor}) HTTPS qorunması ilə işləyir.` : 'TLS şifrələməsi aktivdir.',
        });
      }

      if (browserMajor > 0 && browserMajor < 126) {
        trustScore -= 10;
        checks.push({
          id: 'webview-age',
          label: `Chrome / Android WebView (v${browserMajor})`,
          status: 'Diqqət',
          detail: 'WebView mühərriki köhnədir; təhlükəsizlik yamaları üçün Play Store-dan yeniləyin.',
          actionStep: 'Google Play Store → Android System WebView və Chrome tətbiqlərini yeniləyin.',
        });
      }

      // 6. Server-side Google Play Integrity API verification readiness
      let playIntegrityStatus: {
        mode: 'verified_native' | 'ready_requires_native_apk' | 'invalid_token';
        label: string;
        detail: string;
      };

      const hasIntegrityBackendConfig = Boolean(
        process.env.GOOGLE_PLAY_INTEGRITY_SERVICE_ACCOUNT || process.env.GOOGLE_PLAY_INTEGRITY_API_KEY
      );

      if (!integrityToken) {
        playIntegrityStatus = {
          mode: 'ready_requires_native_apk',
          label: 'Server API Hazırdır (Native APK Token Gözlənilir)',
          detail:
            'Brauzer/PWA təhlükəsizlik məhdudiyyətinə görə Google Play Integrity aparat tokenini yalnız Google Play Services daxilində işləyən yerli Android APK yarada bilər. Hazırkı yoxlama real cihaz telemetriyası və sistem ayarları əsasında aparılır.',
        };
      } else if (!hasIntegrityBackendConfig) {
        playIntegrityStatus = {
          mode: 'ready_requires_native_apk',
          label: 'Token Qəbul Edildi — Google Cloud Açarı Gözlənilir',
          detail:
            'Native Play Integrity tokeni serverə çatdı, lakin deşifrə üçün server mühitində GOOGLE_PLAY_INTEGRITY_SERVICE_ACCOUNT təyin edilməyib.',
        };
      } else if (integrityToken.split('.').length >= 3) {
        playIntegrityStatus = {
          mode: 'verified_native',
          label: 'Play Integrity Token Formatı Qəbul Edildi',
          detail: 'Native APK JWS tokeni server yoxlama kanalına qəbul olundu.',
        };
      } else {
        trustScore -= 25;
        playIntegrityStatus = {
          mode: 'invalid_token',
          label: 'Etibarsız Play Integrity Tokeni',
          detail: 'Göndərilən token JWS formatına uyğun deyil.',
        };
      }

      const finalTrust = Math.min(100, Math.max(8, trustScore));
      const riskLevel = finalTrust >= 78 ? 'Təhlükəsiz' : finalTrust >= 50 ? 'Şübhəli' : 'Yüksək Risk';
      const verdict =
        riskLevel === 'Təhlükəsiz'
          ? 'Cihazın Təhlükəsizlik Vəziyyəti Etibarlıdır'
          : riskLevel === 'Şübhəli'
            ? 'Orta Etibarlılıq — Bəzi Ayarları Yoxlayın'
            : 'Riskli Cihaz Mühiti — Təcili Tədbir Lazımdır';

      const summary =
        riskLevel === 'Təhlükəsiz'
          ? 'Play Protect, sistem yeniləmələri və təhlükəsizlik mühiti sağlam vəziyyətdədir.'
          : 'Cihazınızda fırıldaqçı tətbiqlərin istifadə edə biləcəyi boşluqlar və ya riskli icazə ayarları aşkarlandı.';

      if (recommendedActions.length === 0) {
        recommendedActions.push('Play Protect və avtomatik sistem yeniləmələrini aktiv saxlayın.');
      }

      res.json({
        result: {
          id: `trust-${Date.now()}`,
          trustScore: finalTrust,
          riskLevel,
          verdict,
          summary,
          deviceSummary: `${isAndroid ? 'Android' : platform} · ${isStandalonePwa ? 'Quraşdırılmış PWA' : 'Veb Brauzer'}`,
          patchStatus: patchLabel,
          playProtectStatus: playProtectLabel,
          playIntegrityStatus,
          checks,
          recommendedActions,
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Cihaz etibarlılıq yoxlaması zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  // AEGIS NETSHIELD — Real-time domain & app connection guardian
  type NetShieldFileShape = {
    enabled: boolean;
    events: Array<{
      id: string;
      appName: string;
      domain: string;
      url?: string;
      status: 'Bloklandı' | 'İcazə Verildi';
      category: 'Phishing' | 'Malware / C2' | 'Şübhəli Domen' | 'Etibarlı';
      riskScore: number;
      reason: string;
      timestamp: string;
    }>;
  };

  function readNetShieldStore(): NetShieldFileShape {
    ensureDataFiles();
    try {
      const parsed = JSON.parse(fs.readFileSync(NETSHIELD_FILE, 'utf-8')) as NetShieldFileShape;
      return {
        enabled: parsed.enabled !== false,
        events: Array.isArray(parsed.events) ? parsed.events : [],
      };
    } catch {
      return { enabled: true, events: [] };
    }
  }

  function writeNetShieldStore(data: NetShieldFileShape): void {
    ensureDataFiles();
    fs.writeFileSync(NETSHIELD_FILE, JSON.stringify(data, null, 2), 'utf-8');
  }

  function formatNetShieldState(store: NetShieldFileShape) {
    return {
      enabled: store.enabled,
      vpnConflictNote:
        'Android cihazda arxa plan trafikini yoxlamaq üçün VpnService icazəsi tələb olunur. Android sistemində eyni anda yalnız 1 aktiv VPN xidməti işləyə bilər.',
      totalInspected: store.events.length,
      totalBlocked: store.events.filter((e) => e.status === 'Bloklandı').length,
      events: store.events,
    };
  }

  app.get('/api/netshield', (_req: Request, res: Response) => {
    res.json({ state: formatNetShieldState(readNetShieldStore()) });
  });

  app.post('/api/netshield/toggle', (req: Request, res: Response) => {
    const store = readNetShieldStore();
    const nextEnabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !store.enabled;
    store.enabled = nextEnabled;
    writeNetShieldStore(store);
    res.json({ state: formatNetShieldState(store) });
  });

  app.delete('/api/netshield/logs', (_req: Request, res: Response) => {
    const store = readNetShieldStore();
    store.events = [];
    writeNetShieldStore(store);
    res.json({ state: formatNetShieldState(store) });
  });

  app.post('/api/netshield/inspect', async (req: Request, res: Response) => {
    try {
      const appName = String(req.body?.appName || 'Naməlum Tətbiq').trim().slice(0, 80) || 'Naməlum Tətbiq';
      const rawTarget = String(req.body?.target || '').trim();
      if (!rawTarget) {
        res.status(400).json({ error: 'Yoxlanılacaq domen və ya URL daxil edin.' });
        return;
      }

      const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
      let parsed: URL;
      try {
        parsed = new URL(candidate);
      } catch {
        res.status(400).json({ error: 'Domen və ya ünvan formatı düzgün deyil.' });
        return;
      }

      const domain = parsed.hostname.toLowerCase();
      if (!domain || isPrivateOrLocalHostname(domain)) {
        res.status(400).json({ error: 'Daxili və ya lokal şəbəkə ünvanları NetShield xaricindədir.' });
        return;
      }

      const store = readNetShieldStore();
      const isOfficial = OFFICIAL_TRUSTED_DOMAINS.some((d) => isDomainExactOrSubdomain(domain, d));
      const lookalike = detectLookalikeDomain(domain);
      const siteRecord = readSiteReports().find(
        (r) => r.domain === domain || isDomainExactOrSubdomain(domain, r.domain)
      );

      let riskScore = 6;
      let category: 'Phishing' | 'Malware / C2' | 'Şübhəli Domen' | 'Etibarlı' = 'Etibarlı';
      let reason = `"${domain}" etibarlı və təhlükəsiz ünvan kimi qiymətləndirildi.`;

      if (siteRecord?.trusted) {
        riskScore = 5;
        category = 'Etibarlı';
        reason = siteRecord.note || 'İcma tərəfindən etibarlı kimi təsdiqlənmiş domen.';
      } else if (siteRecord && siteRecord.complaints > 0) {
        riskScore = 95;
        category = 'Phishing';
        reason = `${siteRecord.complaints} icma şikayəti olan fişinq/zərərli domen (${siteRecord.note}).`;
      } else if (lookalike) {
        riskScore = 92;
        category = 'Phishing';
        reason = lookalike.reason;
      } else if (!isOfficial) {
        const fullLower = parsed.toString().toLowerCase();
        const malwareC2Hints = ['c2', 'bot', 'stealer', 'payload', 'gate', 'track-otp', 'apk-dl', 'rat-'];
        const phishingHints = ['otp', 'cvv', 'verify', 'tesdiq', 'login', 'bank', 'wallet', 'gomruk'];
        const suspiciousTlds = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.work', '.icu', '.buzz'];

        if (malwareC2Hints.some((k) => fullLower.includes(k)) || parsed.pathname.toLowerCase().endsWith('.apk')) {
          riskScore = 90;
          category = 'Malware / C2';
          reason = `Zərərli fayl yükləmə və ya komanda-idarəetmə (C2) ünvanı əlaməti aşkarlandı (${domain}).`;
        } else if (
          BRAND_KEYWORDS.some((kw) => domain.includes(kw)) ||
          phishingHints.some((k) => fullLower.includes(k))
        ) {
          riskScore = 84;
          category = 'Phishing';
          reason = `"${domain}" ünvanında fişinq və ya saxta giriş/OTP səhifəsi əlamətləri var.`;
        } else if (suspiciousTlds.some((tld) => domain.endsWith(tld)) || /^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
          riskScore = 72;
          category = 'Şübhəli Domen';
          reason = `Yüksək riskli domen zonası və ya birbaşa IP bağlantısı (${domain}).`;
        } else {
          // Optional quick DNS check
          const dnsCheck = await resolveAndAssertPublicHostname(domain);
          if (!dnsCheck.safe) {
            riskScore = 88;
            category = 'Şübhəli Domen';
            reason = 'Domen özəl/lokal IP ünvanına yönlənir (DNS Rebinding şübhəsi).';
          }
        }
      }

      const shouldBlock = store.enabled && riskScore >= 60;
      const event = {
        id: `net-${Date.now()}`,
        appName,
        domain,
        url: parsed.toString(),
        status: shouldBlock ? ('Bloklandı' as const) : ('İcazə Verildi' as const),
        category,
        riskScore,
        reason:
          !store.enabled && riskScore >= 60
            ? `NetShield söndürülüb — təhlükəli domen (${domain}) bloklanmadan keçdi.`
            : reason,
        timestamp: new Date().toISOString(),
      };

      store.events.unshift(event);
      store.events = store.events.slice(0, 50);
      writeNetShieldStore(store);

      res.json({ event, state: formatNetShieldState(store) });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'NetShield yoxlaması zamanı xəta baş verdi.';
      res.status(500).json({ error: msg });
    }
  });

  // AEGIS APP CHANGE WATCH — Version-over-version permission, certificate & component diffing
  type StoredAppWatchItem = {
    id: string;
    appName: string;
    packageName: string;
    baseline: {
      versionName: string;
      signerSha256: string;
      permissions: string[];
      components: string[];
      capturedAt: string;
    };
    current: {
      versionName: string;
      signerSha256: string;
      permissions: string[];
      components: string[];
      capturedAt: string;
    };
    riskLevel: 'Təhlükəsiz' | 'Şübhəli' | 'Yüksək Risk';
    riskScore: number;
    diff: {
      addedPermissions: string[];
      addedSensitivePermissions: string[];
      removedPermissions: string[];
      certificateChanged: boolean;
      addedRiskyComponents: string[];
      summaryAlert: string;
    };
    lastCheckedAt: string;
  };

  function readAppWatchStore(): StoredAppWatchItem[] {
    ensureDataFiles();
    try {
      const parsed = JSON.parse(fs.readFileSync(APP_WATCH_FILE, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeAppWatchStore(items: StoredAppWatchItem[]): void {
    ensureDataFiles();
    fs.writeFileSync(APP_WATCH_FILE, JSON.stringify(items, null, 2), 'utf-8');
  }

  const WATCH_SENSITIVE_PERMS = new Set([
    'BIND_ACCESSIBILITY_SERVICE',
    'SYSTEM_ALERT_WINDOW',
    'REQUEST_INSTALL_PACKAGES',
    'BIND_NOTIFICATION_LISTENER_SERVICE',
    'READ_SMS',
    'RECEIVE_SMS',
    'BIND_DEVICE_ADMIN',
    'RECORD_AUDIO',
    'CAMERA',
    'READ_CONTACTS',
    'READ_CALL_LOG',
  ]);

  function computeAppWatchDiff(
    baseline: StoredAppWatchItem['baseline'],
    current: StoredAppWatchItem['current']
  ) {
    const basePerms = new Set(baseline.permissions.map((p) => p.toUpperCase()));
    const currPerms = Array.from(new Set(current.permissions.map((p) => p.toUpperCase())));
    const baseComps = new Set(baseline.components);

    const addedPermissions = currPerms.filter((p) => !basePerms.has(p));
    const addedSensitivePermissions = addedPermissions.filter((p) => WATCH_SENSITIVE_PERMS.has(p));
    const removedPermissions = Array.from(basePerms).filter((p) => !currPerms.includes(p));
    const certificateChanged =
      Boolean(baseline.signerSha256 && current.signerSha256) &&
      baseline.signerSha256.toUpperCase() !== current.signerSha256.toUpperCase();

    const addedComponents = current.components.filter((c) => !baseComps.has(c));
    const addedRiskyComponents = addedComponents.filter((c) =>
      /(Accessibility|Sms|Otp|DeviceAdmin|Installer|DexClassLoader|Overlay|Receiver)/i.test(c)
    );

    let riskScore = 6;
    if (certificateChanged) riskScore += 70;
    riskScore += addedSensitivePermissions.length * 34;
    riskScore += addedRiskyComponents.length * 18;
    if (addedPermissions.length > 0 && addedSensitivePermissions.length === 0) riskScore += 10;

    const finalScore = Math.min(100, Math.max(4, riskScore));
    const riskLevel: 'Təhlükəsiz' | 'Şübhəli' | 'Yüksək Risk' =
      finalScore >= 65 ? 'Yüksək Risk' : finalScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

    let summaryAlert = 'Əvvəlki versiya ilə müqayisədə yeni təhlükəli icazə və ya imza dəyişikliyi yoxdur.';
    if (certificateChanged && addedSensitivePermissions.length > 0) {
      summaryAlert =
        'Sertifikat imzası dəyişib və bu tətbiqin əvvəlki versiyası ilə müqayisədə yeni həssas icazə aşkarlandı!';
    } else if (certificateChanged) {
      summaryAlert = 'Diqqət: Tətbiqin imza sertifikatı (SHA-256) əvvəlki versiya ilə uyğun gəlmir!';
    } else if (addedSensitivePermissions.length > 0) {
      summaryAlert = `Bu tətbiqin əvvəlki versiyası ilə müqayisədə yeni həssas icazə aşkarlandı (${addedSensitivePermissions.join(', ')}).`;
    } else if (addedRiskyComponents.length > 0) {
      summaryAlert = `Yeniləmədə yeni riskli arxa plan komponentləri əlavə olunub (${addedRiskyComponents.join(', ')}).`;
    }

    return {
      riskScore: finalScore,
      riskLevel,
      diff: {
        addedPermissions,
        addedSensitivePermissions,
        removedPermissions,
        certificateChanged,
        addedRiskyComponents,
        summaryAlert,
      },
    };
  }

  app.get('/api/app-watch', (_req: Request, res: Response) => {
    res.json({ items: readAppWatchStore() });
  });

  app.post('/api/app-watch/check', (req: Request, res: Response) => {
    try {
      const appId = String(req.body?.appId || '').trim();
      const appName = String(req.body?.appName || 'Yoxlanılan Tətbiq').trim().slice(0, 100);
      const packageName = String(req.body?.packageName || 'com.unknown.app').trim().slice(0, 140);
      const versionName = String(req.body?.versionName || '1.1.0').trim().slice(0, 40);
      let signerSha256 = String(req.body?.signerSha256 || '').trim().slice(0, 100);
      let permissions: string[] = Array.isArray(req.body?.permissions)
        ? req.body.permissions.map((p: unknown) => String(p).trim().toUpperCase()).filter(Boolean)
        : [];
      let components: string[] = Array.isArray(req.body?.components)
        ? req.body.components.map((c: unknown) => String(c).trim()).filter(Boolean)
        : [];

      const apkBase64 = typeof req.body?.apkBase64 === 'string' ? req.body.apkBase64 : '';
      if (apkBase64) {
        const buf = Buffer.from(apkBase64, 'base64');
        if (buf.length === 0 || buf.length > 16 * 1024 * 1024) {
          res.status(400).json({ error: 'APK faylı boşdur və ya 16 MB-dan böyükdür.' });
          return;
        }
        const rawText = buf.subarray(0, Math.min(buf.length, 512 * 1024)).toString('latin1').toUpperCase();
        const extractedPerms = new Set<string>(permissions);
        for (const k of [
          'INTERNET',
          'BIND_ACCESSIBILITY_SERVICE',
          'SYSTEM_ALERT_WINDOW',
          'REQUEST_INSTALL_PACKAGES',
          'BIND_NOTIFICATION_LISTENER_SERVICE',
          'READ_SMS',
          'RECEIVE_SMS',
          'BIND_DEVICE_ADMIN',
          'READ_CONTACTS',
          'CAMERA',
          'RECORD_AUDIO',
          'ACCESS_FINE_LOCATION',
        ]) {
          if (rawText.includes(k)) extractedPerms.add(k);
        }
        permissions = Array.from(extractedPerms);

        const detectedComps = new Set<string>(components);
        for (const compHint of [
          'AccessibilityService',
          'DeviceAdminReceiver',
          'SmsReceiver',
          'NotificationListenerService',
          'DexClassLoader',
        ]) {
          if (rawText.includes(compHint.toUpperCase())) detectedComps.add(compHint);
        }
        components = Array.from(detectedComps);

        if (!signerSha256) {
          const digest = crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
          signerSha256 = digest.slice(0, 16).match(/.{2}/g)?.join(':') || digest.slice(0, 23);
        }
      }

      const now = new Date().toISOString();
      const store = readAppWatchStore();
      const idx = store.findIndex((item) => (appId && item.id === appId) || item.packageName === packageName);

      if (idx >= 0) {
        const existing = store[idx];
        const nextCurrent = {
          versionName,
          signerSha256: signerSha256 || existing.baseline.signerSha256,
          permissions,
          components,
          capturedAt: now,
        };
        const evaluation = computeAppWatchDiff(existing.baseline, nextCurrent);
        store[idx] = {
          ...existing,
          appName: appName || existing.appName,
          current: nextCurrent,
          riskLevel: evaluation.riskLevel,
          riskScore: evaluation.riskScore,
          diff: evaluation.diff,
          lastCheckedAt: now,
        };
        writeAppWatchStore(store);
        res.json({ item: store[idx], items: store });
        return;
      }

      const snap = {
        versionName,
        signerSha256: signerSha256 || '4F:20:AA:19:8C:01:BB:72',
        permissions,
        components,
        capturedAt: now,
      };
      const created: StoredAppWatchItem = {
        id: `app-${Date.now()}`,
        appName,
        packageName,
        baseline: snap,
        current: snap,
        riskLevel: 'Təhlükəsiz',
        riskScore: 5,
        diff: {
          addedPermissions: [],
          addedSensitivePermissions: [],
          removedPermissions: [],
          certificateChanged: false,
          addedRiskyComponents: [],
          summaryAlert: 'İlk baza versiyası qeydə alındı — növbəti yeniləmələrdə dəyişikliklər bu versiya ilə müqayisə ediləcək.',
        },
        lastCheckedAt: now,
      };
      store.unshift(created);
      writeAppWatchStore(store);
      res.status(201).json({ item: created, items: store });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Tətbiq dəyişiklik yoxlaması alınmadı.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/app-watch/trust-baseline', (req: Request, res: Response) => {
    const appId = String(req.body?.appId || '').trim();
    const store = readAppWatchStore();
    const idx = store.findIndex((item) => item.id === appId);
    if (idx < 0) {
      res.status(404).json({ error: 'Tətbiq tapılmadı.' });
      return;
    }
    const now = new Date().toISOString();
    const currentSnap = { ...store[idx].current, capturedAt: now };
    store[idx] = {
      ...store[idx],
      baseline: currentSnap,
      current: currentSnap,
      riskLevel: 'Təhlükəsiz',
      riskScore: 5,
      diff: {
        addedPermissions: [],
        addedSensitivePermissions: [],
        removedPermissions: [],
        certificateChanged: false,
        addedRiskyComponents: [],
        summaryAlert: 'Cari versiya yeni etibarlı baza kimi təsdiqləndi.',
      },
      lastCheckedAt: now,
    };
    writeAppWatchStore(store);
    res.json({ item: store[idx], items: store });
  });

  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const pkgName = (process.env.ANDROID_PACKAGE_NAME || 'com.aegisshield.app').trim();
    const rawFingerprints = (process.env.ANDROID_SHA256_FINGERPRINT || '')
      .split(',')
      .map((fp) => fp.trim())
      .filter(Boolean);

    if (rawFingerprints.length === 0) {
      res.json([]);
      return;
    }

    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkgName,
          sha256_cert_fingerprints: rawFingerprints,
        },
      },
    ]);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const portArgIdx = process.argv.indexOf('--port');
  const cliPort = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) : NaN;
  const port = !Number.isNaN(cliPort) && cliPort > 0 ? cliPort : Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AegisShield server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
