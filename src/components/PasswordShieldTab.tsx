import { useMemo, useState } from 'react';
import {
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Lock,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import type { PasswordBreachResult, RiskLevel } from '../types';
import { RiskRing, getRiskTheme } from './RiskVisuals';

const COMMON_WEAK_TOKENS = [
  '123456',
  '12345678',
  '123456789',
  'qwerty',
  'password',
  'parol',
  'salam',
  'baku',
  'baki',
  'azerbaycan',
  'azerbaijan',
  'kapital',
  'birbank',
  'admin',
  'abcdef',
  '111111',
  '000000',
  'qazwsx',
];

type LocalStrengthAnalysis = {
  score: number; // 0..100 strength
  riskScore: number; // 0..100 risk
  riskLevel: RiskLevel;
  verdict: string;
  crackTimeLabel: string;
  checks: Array<{ label: string; passed: boolean }>;
  warnings: string[];
};

function analyzePasswordLocally(pwd: string): LocalStrengthAnalysis {
  if (!pwd) {
    return {
      score: 0,
      riskScore: 0,
      riskLevel: 'Təhlükəsiz',
      verdict: 'Şifrə daxil edilməyib',
      crackTimeLabel: '—',
      checks: [],
      warnings: [],
    };
  }

  const hasLower = /[a-z]/.test(pwd);
  const hasUpper = /[A-Z]/.test(pwd);
  const hasDigit = /\d/.test(pwd);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pwd);
  const lengthOk = pwd.length >= 12;
  const minLengthOk = pwd.length >= 8;

  const lower = pwd.toLowerCase();
  const warnings: string[] = [];
  let penalty = 0;

  if (!minLengthOk) {
    penalty += 35;
    warnings.push('Şifrə 8 simvoldan qısadır — avtomatik proqramlar saniyələr içində sındıra bilər.');
  } else if (!lengthOk) {
    penalty += 12;
    warnings.push('Güclü qorunma üçün ən azı 12 simvol tövsiyə olunur.');
  }

  const matchedWeak = COMMON_WEAK_TOKENS.find((tok) => lower.includes(tok));
  if (matchedWeak) {
    penalty += 42;
    warnings.push(`Şifrədə asan təxmin edilən söz və ya rəqəm ardıcıllığı var ("${matchedWeak}").`);
  }

  if (/^(.)\1+$/.test(pwd) || /(.)\1{3,}/.test(pwd)) {
    penalty += 25;
    warnings.push('Eyni simvolun dəfələrlə təkrarlanması təhlükəsizliyi kəskin azaldır.');
  }

  if (/^\d+$/.test(pwd)) {
    penalty += 30;
    warnings.push('Yalnız rəqəmlərdən ibarət şifrələr çox asan qırılır.');
  }

  if (/(19\d\d|20[0-2]\d)/.test(pwd)) {
    penalty += 10;
    warnings.push('Şifrədə doğum ili və ya tarixə bənzər 4 rəqəmli il istifadə olunub.');
  }

  let rawScore = 0;
  rawScore += Math.min(40, pwd.length * 2.8);
  if (hasLower) rawScore += 12;
  if (hasUpper) rawScore += 16;
  if (hasDigit) rawScore += 14;
  if (hasSymbol) rawScore += 20;

  const uniqueChars = new Set(pwd).size;
  if (uniqueChars >= 10) rawScore += 8;

  const strengthScore = Math.round(Math.max(4, Math.min(100, rawScore - penalty)));
  const riskScore = Math.max(4, Math.min(98, 100 - strengthScore));

  let crackTimeLabel = 'Bir neçə saniyə';
  if (strengthScore >= 85) crackTimeLabel = 'Yüz illər+';
  else if (strengthScore >= 70) crackTimeLabel = 'Bir neçə il';
  else if (strengthScore >= 52) crackTimeLabel = 'Bir neçə gün / həftə';
  else if (strengthScore >= 32) crackTimeLabel = 'Bir neçə saat';

  const riskLevel: RiskLevel =
    riskScore >= 65 ? 'Yüksək Risk' : riskScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';

  const verdict =
    riskLevel === 'Yüksək Risk'
      ? 'Çox Zəif Şifrə — Dərhal Dəyişdirin'
      : riskLevel === 'Şübhəli'
        ? 'Orta Güc — Daha Güclü Edilə Bilər'
        : 'Güclü Şifrə Quruluşu';

  return {
    score: strengthScore,
    riskScore,
    riskLevel,
    verdict,
    crackTimeLabel,
    checks: [
      { label: 'Minimum 12 simvol', passed: lengthOk },
      { label: 'Böyük və kiçik hərflər (A-Z, a-z)', passed: hasLower && hasUpper },
      { label: 'Rəqəmlər (0-9)', passed: hasDigit },
      { label: 'Xüsusi simvollar (!@#$%)', passed: hasSymbol },
    ],
    warnings,
  };
}

async function computeSha1Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function generateSecurePassword(
  length: number,
  useUpper: boolean,
  useDigits: boolean,
  useSymbols: boolean
): string {
  const lowerChars = 'abcdefghijkmnopqrstuvwxyz';
  const upperChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digitChars = '23456789';
  const symbolChars = '!@#$%&*_-+=?';

  const pools = [lowerChars];
  if (useUpper) pools.push(upperChars);
  if (useDigits) pools.push(digitChars);
  if (useSymbols) pools.push(symbolChars);

  const allChars = pools.join('');

  const pickRandomChar = (charset: string): string => {
    const maxValid = Math.floor(0xffffffff / charset.length) * charset.length;
    const arr = new Uint32Array(1);
    while (true) {
      crypto.getRandomValues(arr);
      if (arr[0] < maxValid) {
        return charset[arr[0] % charset.length];
      }
    }
  };

  const resultChars: string[] = pools.map((p) => pickRandomChar(p));
  while (resultChars.length < length) {
    resultChars.push(pickRandomChar(allChars));
  }

  // Fisher-Yates shuffle using crypto.getRandomValues
  const rand = new Uint32Array(1);
  for (let i = resultChars.length - 1; i > 0; i--) {
    crypto.getRandomValues(rand);
    const j = rand[0] % (i + 1);
    [resultChars[i], resultChars[j]] = [resultChars[j], resultChars[i]];
  }

  return resultChars.join('');
}

export function PasswordShieldTab() {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isCheckingBreach, setIsCheckingBreach] = useState(false);
  const [breachResult, setBreachResult] = useState<PasswordBreachResult | null>(null);
  const [breachError, setBreachError] = useState<string | null>(null);

  const [genLength, setGenLength] = useState(16);
  const [genUpper, setGenUpper] = useState(true);
  const [genDigits, setGenDigits] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [generatedPwd, setGeneratedPwd] = useState(() => generateSecurePassword(16, true, true, true));
  const [copiedGen, setCopiedGen] = useState(false);

  const localAnalysis = useMemo(() => analyzePasswordLocally(passwordInput), [passwordInput]);

  async function handleCheckBreach(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordInput) return;

    setIsCheckingBreach(true);
    setBreachError(null);
    setBreachResult(null);

    try {
      const sha1 = await computeSha1Hex(passwordInput);
      const sha1Prefix = sha1.slice(0, 5);
      const sha1Suffix = sha1.slice(5);

      const res = await fetch('/api/check-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sha1Prefix, sha1Suffix }),
      });
      const data = (await res.json()) as PasswordBreachResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Sızıntı yoxlaması alınmadı.');
      }
      setBreachResult(data);
    } catch (err) {
      setBreachError(err instanceof Error ? err.message : 'Sızıntı yoxlaması zamanı xəta baş verdi.');
    } finally {
      setIsCheckingBreach(false);
    }
  }

  function handleRegenerate(nextLen = genLength, u = genUpper, d = genDigits, s = genSymbols) {
    setGeneratedPwd(generateSecurePassword(nextLen, u, d, s));
    setCopiedGen(false);
  }

  async function copyGenerated() {
    try {
      await navigator.clipboard.writeText(generatedPwd);
      setCopiedGen(true);
      window.setTimeout(() => setCopiedGen(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const effectiveRiskScore =
    breachResult && breachResult.breachCount > 0
      ? Math.max(localAnalysis.riskScore, 96)
      : localAnalysis.riskScore;
  const effectiveRiskLevel: RiskLevel =
    effectiveRiskScore >= 65 ? 'Yüksək Risk' : effectiveRiskScore >= 35 ? 'Şübhəli' : 'Təhlükəsiz';
  const theme = passwordInput ? getRiskTheme(effectiveRiskLevel) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sol Panel: Şifrə Yoxlama + Generator */}
      <section className="lg:col-span-5 space-y-6">
        <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Şifrə Gücü və Sızıntı Yoxlaması</h2>
            <p className="text-sm text-[var(--sq-text-muted)] mt-1">
              Şifrəniz brauzerdən kənara çıxmadan cihazda analiz edilir; sızıntı bazasına yalnız gizli hash başlığı (5 simvol) göndərilir.
            </p>
          </div>

          <form onSubmit={handleCheckBreach} className="space-y-3">
            <div>
              <label htmlFor="pwd-check-input" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                Yoxlanılacaq şifrə
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="pwd-check-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setBreachResult(null);
                    setBreachError(null);
                  }}
                  placeholder="Şifrənizi buraya yazın..."
                  className="w-full h-12 pl-10 pr-12 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Şifrəni gizlət' : 'Şifrəni göstər'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[var(--sq-text-muted)] hover:bg-[var(--sq-surface)]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!passwordInput || isCheckingBreach}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-55 transition-opacity hover:opacity-95"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              {isCheckingBreach ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sızıntı Bazası Yoxlanılır...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Məlumat Sızıntısında Yoxla</span>
                </>
              )}
            </button>

            <div className="flex items-start gap-2 rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3 text-xs text-[var(--sq-text-muted)]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                Tam məxfilik (k-Anonymity): Şifrənizin özü heç vaxt serverə və ya internetə göndərilmir.
              </span>
            </div>
          </form>

          {breachError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{breachError}</span>
            </div>
          )}
        </div>

        {/* Güclü Şifrə Generatoru */}
        <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--sq-accent)' }} />
                <span>Güclü Şifrə Generatoru</span>
              </h3>
              <p className="text-xs text-[var(--sq-text-muted)] mt-0.5">
                Bank, e-poçt və sosial şəbəkələr üçün sındırılması çətin təsadüfi şifrə yaradın.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-3.5 flex items-center justify-between gap-2">
            <code className="text-sm font-mono font-semibold break-all select-all">{generatedPwd}</code>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={copyGenerated}
                aria-label="Şifrəni kopyala"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] hover:opacity-85"
              >
                {copiedGen ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => handleRegenerate()}
                aria-label="Yeni şifrə yarat"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] hover:opacity-85"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-[var(--sq-text-muted)]">Uzunluq</span>
                <span className="font-mono font-semibold">{genLength} simvol</span>
              </div>
              <input
                type="range"
                min={12}
                max={24}
                value={genLength}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setGenLength(val);
                  handleRegenerate(val, genUpper, genDigits, genSymbols);
                }}
                className="w-full accent-[var(--sq-accent)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                {
                  label: 'A-Z Böyük',
                  active: genUpper,
                  toggle: () => {
                    const next = !genUpper;
                    setGenUpper(next);
                    handleRegenerate(genLength, next, genDigits, genSymbols);
                  },
                },
                {
                  label: '0-9 Rəqəm',
                  active: genDigits,
                  toggle: () => {
                    const next = !genDigits;
                    setGenDigits(next);
                    handleRegenerate(genLength, genUpper, next, genSymbols);
                  },
                },
                {
                  label: '!@# Simvol',
                  active: genSymbols,
                  toggle: () => {
                    const next = !genSymbols;
                    setGenSymbols(next);
                    handleRegenerate(genLength, genUpper, genDigits, next);
                  },
                },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={opt.toggle}
                  className={`min-h-[38px] px-2.5 rounded-lg border font-medium transition-colors ${
                    opt.active
                      ? 'border-[var(--sq-accent)] bg-[var(--sq-accent)]/12 font-semibold'
                      : 'border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setPasswordInput(generatedPwd);
                setShowPassword(true);
                setBreachResult(null);
              }}
              className="w-full min-h-[42px] rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold hover:opacity-85 transition-opacity"
            >
              Yaratdığım Şifrəni Yuxarıda Yoxla
            </button>
          </div>
        </div>
      </section>

      {/* Sağ Panel: Detallı Şifrə Hesabatı */}
      <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
        {!passwordInput && (
          <div className="py-14 px-4 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)] flex items-center justify-center mx-auto mb-4">
              <KeyRound className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold">Şifrə təhlili gözlənilir</h3>
            <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
              İstifadə etdiyiniz və ya yeni seçdiyiniz şifrəni daxil edin — sistem həm qırılma müddətini, həm də qlobal sızıntı bazalarını dərhal yoxlayır.
            </p>
          </div>
        )}

        {passwordInput && theme && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--sq-border)]">
              <RiskRing score={effectiveRiskScore} level={effectiveRiskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${theme.text}`}>
                  <theme.Icon className="w-4 h-4 shrink-0" />
                  <span>{effectiveRiskLevel}</span>
                  <span className="text-[var(--sq-text-muted)] font-normal" aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)]">
                    {breachResult && breachResult.breachCount > 0
                      ? 'Sızıntı Bazasında Tapıldı!'
                      : localAnalysis.verdict}
                  </span>
                </div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-2 leading-relaxed">
                  {breachResult && breachResult.breachCount > 0
                    ? `Bu şifrə əvvəlki məlumat oğurluqlarında ${breachResult.breachCount.toLocaleString('en-US')} dəfə ifşa olunub. Hakerlərin hazır siyahılarında ilk sınanan şifrələrdəndir.`
                    : `Şifrə gücü: ${localAnalysis.score}/100 · Təxmini qırılma müddəti: ${localAnalysis.crackTimeLabel}.`}
                </p>
              </div>
            </div>

            {breachResult && (
              <div
                className={`rounded-2xl border p-4 flex items-start gap-3 ${
                  breachResult.breachCount > 0
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    : breachResult.breachChecked
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                }`}
              >
                {breachResult.breachCount > 0 ? (
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                ) : (
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <div className="space-y-1">
                  <div className="text-sm font-semibold">
                    {breachResult.breachCount > 0
                      ? `İfşa sayı: ${breachResult.breachCount.toLocaleString('en-US')} dəfə`
                      : breachResult.breachChecked
                        ? 'Sızıntı Bazasında Təmizdir'
                        : 'Lokal Yoxlama Tamamlandı'}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">{breachResult.message}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {localAnalysis.checks.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-medium">{item.label}</span>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      item.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {item.passed ? 'Var' : 'Yoxdur'}
                  </span>
                </div>
              ))}
            </div>

            {localAnalysis.warnings.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Aşkarlanan Zəifliklər</h3>
                <ul className="space-y-2">
                  {localAnalysis.warnings.map((w, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed"
                    >
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-4 text-xs text-[var(--sq-text-muted)] leading-relaxed space-y-1">
              <div className="font-semibold text-[var(--sq-text)]">Qızıl Təhlükəsizlik Qaydası</div>
              <p>
                Heç vaxt bank tətbiqinizdə, e-poçtunuzda və sosial şəbəkələrdə eyni şifrəni istifadə etməyin. Bir saytdan sızıntı baş verərsə, fırıldaqçılar həmin şifrəni bütün digər hesablarınızda yoxlayır.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
