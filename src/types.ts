export type RiskLevel = 'Təhlükəsiz' | 'Şübhəli' | 'Yüksək Risk';

export type VoiceMetrics = {
  clarityScore: number;
  clarityNote: string;
  hesitationLevel: 'Aşağı' | 'Orta' | 'Yüksək';
  hesitationDetail: string;
  pressureLevel: 'Yoxdur' | 'Orta' | 'Güclü';
  pressureDetail: string;
  syntheticVoiceRisk: 'Təbii insan səsi' | 'Şübhəli səs' | 'Yüksək AI ehtimalı';
  syntheticDetail: string;
};

export type RedFlag = {
  title: string;
  severity: 'Orta' | 'Yüksək';
  evidence: string;
};

export type VoiceAnalysisResult = {
  id: string;
  createdAt: string;
  callerNumber?: string;
  riskScore: number;
  riskLevel: RiskLevel;
  detectedIntent: string;
  summary: string;
  transcript: string;
  voiceMetrics: VoiceMetrics;
  redFlags: RedFlag[];
  recommendedAction: string;
  inputMode: 'audio' | 'text';
};

export type NumberLookupResult = {
  normalizedNumber: string;
  displayNumber: string;
  riskScore: number;
  riskLevel: RiskLevel;
  country: string;
  carrierOrType: string;
  isVoipOrVirtualRisk: boolean;
  officialMatch: {
    matched: boolean;
    organization?: string;
    note: string;
  };
  isTrustedCompany?: boolean;
  communityReportsCount: number;
  communityCategories: string[];
  signals: string[];
  webSources?: Array<{ title: string; uri: string }>;
  aiSummary: string;
  recommendedAction: string;
};

export type ThreatCategory =
  | 'Saxta Bank'
  | 'Dövlət / Polis Adı'
  | 'Saxta Kargo / SMS'
  | 'VoIP / Xarici Fırıldaq'
  | 'Deepfake / Robot Zəng';

export type ThreatRecord = {
  id: string;
  phoneNumber: string;
  category: ThreatCategory;
  riskScore: number;
  reportCount: number;
  lastReportedAt: string;
  note: string;
  source: 'icma' | 'ai_scan';
};

export type ThemePreset = 'light' | 'dark';

export type AppSettings = {
  themePreset: ThemePreset;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  accentColor: string;
  fontScale: 'small' | 'normal' | 'large';
  riskSensitivity: 'normal' | 'strict';
  autoSaveHistory: boolean;
};

export type ScanFinding = {
  title: string;
  severity: 'Məlumat' | 'Orta' | 'Yüksək';
  detail: string;
};

export type LinkScanResult = {
  id: string;
  url: string;
  domain: string;
  protocol: string;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  engineStats: {
    totalEngines: number;
    malicious: number;
    suspicious: number;
    clean: number;
    cloudChecked: boolean;
  };
  investigation: {
    siteIdentity: string;
    reputationStatus: 'Etibarlı' | 'Naməlum / Ehtiyatlı' | 'Şübhəli / Şikayətli';
    complaintSummary: string;
    communityComplaints: number;
    isTrustedByCommunity: boolean;
    domainAgeLabel: string;
    sslStatusLabel: string;
    dnsResolved: boolean;
  };
  findings: ScanFinding[];
  aiSummary: string;
  recommendedAction: string;
  scannedAt: string;
};

export type FileScanResult = {
  id: string;
  fileName: string;
  fileSize: number;
  declaredMime: string;
  detectedType: string;
  sha256: string;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  engineStats: {
    totalEngines: number;
    malicious: number;
    suspicious: number;
    clean: number;
    cloudChecked: boolean;
  };
  findings: ScanFinding[];
  aiSummary: string;
  recommendedAction: string;
  scannedAt: string;
};

export type AcademyVideoItem = {
  id: string;
  title: string;
  description: string;
  sourceUrl: string;
  sourceType: 'youtube' | 'direct' | 'local';
  durationLabel?: string;
  addedAt: string;
};

export type MessageTactic = {
  title: string;
  severity: 'Orta' | 'Yüksək';
  detail: string;
};

export type MessageScanResult = {
  id: string;
  messageText: string;
  sender?: string;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  detectedTactics: MessageTactic[];
  extractedUrls: Array<{
    url: string;
    domain: string;
    riskScore: number;
    riskLevel: RiskLevel;
    verdict: string;
  }>;
  extractedPhones: Array<{
    number: string;
    country: string;
    complaintCount: number;
  }>;
  recommendedAction: string;
  scannedAt: string;
};

export type PasswordBreachResult = {
  breachCount: number;
  breachChecked: boolean;
  message: string;
};

export type EmailScanResult = {
  id: string;
  email: string;
  localPart: string;
  domain: string;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  reputation: {
    senderType: 'Rəsmi Qurum / Korporativ' | 'Şəxsi / Pulsuz Poçt' | 'Müvəqqəti (Birdəfəlik)' | 'Şübhəli / Saxta Domen';
    reputationStatus: 'Etibarlı' | 'Naməlum / Ehtiyatlı' | 'Şübhəli / Şikayətli';
    identityNote: string;
    complaintCount: number;
    isTrustedByCommunity: boolean;
    complaintNote: string;
  };
  dnsSecurity: {
    hasMx: boolean;
    hasSpf: boolean;
    hasDmarc: boolean;
    dmarcPolicy: string;
  };
  findings: ScanFinding[];
  recommendedAction: string;
  scannedAt: string;
};

export type QrRedirectHop = {
  step: number;
  url: string;
  domain: string;
  status: number;
};

export type QrDeepScanResult = {
  id: string;
  payloadType: 'url' | 'tel' | 'wifi' | 'payment' | 'text';
  rawPayload: string;
  initialUrl?: string;
  finalUrl?: string;
  finalDomain?: string;
  redirectChain: QrRedirectHop[];
  lookalikeMatch?: {
    targetDomain: string;
    reason: string;
  };
  captchaTrapDetected: boolean;
  captchaDetail?: string;
  loginOrCardFormDetected: boolean;
  formDetail?: string;
  safeToOpen: boolean;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  warnings: string[];
  linkAnalysis?: LinkScanResult;
  recommendedAction: string;
  scannedAt: string;
};

export type PermissionRiskRow = {
  id: string;
  behavior: string;
  androidPermission: string;
  riskLevel: 'Yüksək' | 'Orta' | 'Aşağı';
  whyDangerous: string;
  howToDisable: string;
};

export type PermissionAuditResult = {
  id: string;
  appName: string;
  source: 'manual' | 'apk';
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  rows: PermissionRiskRow[];
  comboWarning?: string;
  recommendedAction: string;
  analyzedAt: string;
};

export type DeviceTrustCheck = {
  id: string;
  label: string;
  status: 'Təhlükəsiz' | 'Diqqət' | 'Risk';
  detail: string;
  actionStep?: string;
};

export type DeviceTrustResult = {
  id: string;
  trustScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  summary: string;
  deviceSummary: string;
  patchStatus: string;
  playProtectStatus: string;
  playIntegrityStatus: {
    mode: 'verified_native' | 'ready_requires_native_apk' | 'invalid_token';
    label: string;
    detail: string;
  };
  checks: DeviceTrustCheck[];
  recommendedActions: string[];
  checkedAt: string;
};

export type NetShieldEvent = {
  id: string;
  appName: string;
  domain: string;
  url?: string;
  status: 'Bloklandı' | 'İcazə Verildi';
  category: 'Phishing' | 'Malware / C2' | 'Şübhəli Domen' | 'Etibarlı';
  riskScore: number;
  reason: string;
  timestamp: string;
};

export type NetShieldState = {
  enabled: boolean;
  vpnConflictNote: string;
  totalInspected: number;
  totalBlocked: number;
  events: NetShieldEvent[];
};

export type NotificationSource = 'WhatsApp' | 'SMS' | 'Telegram' | 'Bank Bildirişi';

export type NotificationShieldResult = {
  id: string;
  sourceApp: NotificationSource;
  senderTitle: string;
  messageText: string;
  riskScore: number;
  riskLevel: RiskLevel;
  verdict: string;
  detectedThreats: Array<{
    title: string;
    severity: 'Orta' | 'Yüksək';
    detail: string;
  }>;
  recommendedAction: string;
  analyzedAt: string;
  analyzedOnDeviceOnly: true;
};

export type AppSnapshotRecord = {
  versionName: string;
  signerSha256: string;
  permissions: string[];
  components: string[];
  capturedAt: string;
};

export type AppChangeWatchDiff = {
  addedPermissions: string[];
  addedSensitivePermissions: string[];
  removedPermissions: string[];
  certificateChanged: boolean;
  addedRiskyComponents: string[];
  summaryAlert: string;
};

export type AppChangeWatchItem = {
  id: string;
  appName: string;
  packageName: string;
  baseline: AppSnapshotRecord;
  current: AppSnapshotRecord;
  riskLevel: RiskLevel;
  riskScore: number;
  diff: AppChangeWatchDiff;
  lastCheckedAt: string;
};

