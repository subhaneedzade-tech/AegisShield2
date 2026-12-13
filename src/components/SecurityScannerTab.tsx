import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Link2,
  FileSearch,
  MessageSquareText,
  QrCode,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Upload,
  FlaskConical,
  Brain,
  Flag,
  CheckCircle2,
  Globe,
  Lock,
  Calendar,
  Camera,
  CameraOff,
  Phone,
  ArrowUpRight,
  Mail,
  ExternalLink,
  Route,
  Ban,
} from 'lucide-react';
import type { EmailScanResult, FileScanResult, LinkScanResult, MessageScanResult, QrDeepScanResult } from '../types';
import { RiskRing, getRiskTheme } from './RiskVisuals';

type ScannerMode = 'link' | 'file' | 'message' | 'qr' | 'email';

type SecurityScannerTabProps = {
  initialLink?: string;
  riskSensitivity?: 'normal' | 'strict';
  onInspectPhone?: (phoneNumber: string) => void;
};

const SAMPLE_MESSAGES = [
  {
    label: 'Saxta Bank SMS',
    sender: '+994509910412',
    text: 'Diqqet! Kapital Bank kartiniz 10 deqiqe erzinde bloklanacaq. Derhal http://kapital-bank-tesdiq.xyz/otp-verify daxil olub SMS OTP kodu tesdiqleyin.',
  },
  {
    label: 'Saxta Gömrük SMS',
    sender: 'Azerpost-Info',
    text: 'Hormetli musteri, baglamaniz unvan sehvi sebebinden gomrukde saxlanilib. 2.40 AZN rusum odemek ucun linkden kecin: https://azerpost-gomruk.top/odeme.apk',
  },
  {
    label: 'Təmiz Kuryer',
    sender: 'Wolt',
    text: 'Sifarişiniz hazırdır və kuryer 12 dəqiqə ərzində ünvanınızda olacaq. Rəsmi tətbiqdən izləyə bilərsiniz: https://kapitalbank.az',
  },
];

export function SecurityScannerTab({
  initialLink = '',
  riskSensitivity = 'normal',
  onInspectPhone,
}: SecurityScannerTabProps) {
  const [mode, setMode] = useState<ScannerMode>('link');
  const [urlInput, setUrlInput] = useState(initialLink);

  useEffect(() => {
    if (initialLink) {
      setMode('link');
      setUrlInput(initialLink);
    }
  }, [initialLink]);

  const [isScanningLink, setIsScanningLink] = useState(false);
  const [linkResult, setLinkResult] = useState<LinkScanResult | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanningFile, setIsScanningFile] = useState(false);
  const [fileResult, setFileResult] = useState<FileScanResult | null>(null);

  const [msgSender, setMsgSender] = useState('');
  const [msgText, setMsgText] = useState('');
  const [isScanningMsg, setIsScanningMsg] = useState(false);
  const [msgResult, setMsgResult] = useState<MessageScanResult | null>(null);

  const [qrDecodedText, setQrDecodedText] = useState<string | null>(null);
  const [qrManualInput, setQrManualInput] = useState('');
  const [qrDeepResult, setQrDeepResult] = useState<QrDeepScanResult | null>(null);
  const [isScanningQr, setIsScanningQr] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);

  const [emailInput, setEmailInput] = useState('');
  const [emailBodyInput, setEmailBodyInput] = useState('');
  const [isScanningEmail, setIsScanningEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<EmailScanResult | null>(null);
  const [emailFeedbackState, setEmailFeedbackState] = useState<'idle' | 'saving' | 'reported' | 'trusted'>('idle');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState(false);
  const [siteFeedbackState, setSiteFeedbackState] = useState<'idle' | 'saving' | 'reported' | 'trusted'>('idle');

  function stopQrCamera() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  useEffect(() => {
    if (mode !== 'qr') {
      stopQrCamera();
    }
    return () => {
      stopQrCamera();
    };
  }, [mode]);

  async function requestLinkAnalysis(targetUrl: string): Promise<LinkScanResult> {
    const res = await fetch('/api/scan-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: targetUrl }),
    });
    const text = await res.text();
    let data: { error?: string; result?: LinkScanResult } = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Server cavabı oxunmadı (HTTP ${res.status}).`);
    }
    if (!res.ok || !data.result) {
      throw new Error(data.error || 'Link skanı zamanı xəta baş verdi.');
    }
    const next = { ...data.result };
    if (riskSensitivity === 'strict' && next.riskScore >= 25 && next.riskLevel === 'Təhlükəsiz') {
      next.riskLevel = 'Şübhəli';
    }
    return next;
  }

  async function handleSiteFeedback(action: 'report' | 'trust', targetResult: LinkScanResult) {
    setSiteFeedbackState('saving');
    try {
      const endpoint = action === 'report' ? '/api/scan-link/report' : '/api/scan-link/trust';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: targetResult.domain }),
      });
      if (!res.ok) {
        throw new Error('Əməliyyat tamamlanmadı.');
      }
      await scanUrl(targetResult.url, true);
      setSiteFeedbackState(action === 'report' ? 'reported' : 'trusted');
    } catch {
      setSiteFeedbackState('idle');
    }
  }

  async function scanUrl(targetUrl: string, preserveFeedback = false) {
    const clean = targetUrl.trim();
    if (!clean) return;
    setError(null);
    setIsScanningLink(true);
    setLinkResult(null);
    if (!preserveFeedback) {
      setSiteFeedbackState('idle');
    }

    try {
      const next = await requestLinkAnalysis(clean);
      setLinkResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Link skanı alınmadı.');
    } finally {
      setIsScanningLink(false);
    }
  }

  function fileToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const str = typeof reader.result === 'string' ? reader.result : '';
        const idx = str.indexOf(',');
        resolve(idx >= 0 ? str.slice(idx + 1) : str);
      };
      reader.onerror = () => reject(new Error('Fayl oxuna bilmədi.'));
      reader.readAsDataURL(blob);
    });
  }

  async function scanFileBlob(fileName: string, mimeType: string, blob: Blob) {
    if (blob.size > 16 * 1024 * 1024) {
      setError('Fayl həcmi 16 MB-dan böyük olmamalıdır.');
      return;
    }

    setError(null);
    setIsScanningFile(true);
    setFileResult(null);

    try {
      const fileBase64 = await fileToBase64(blob);
      const res = await fetch('/api/scan-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, mimeType, fileBase64 }),
      });
      const text = await res.text();
      let data: { error?: string; result?: FileScanResult } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(
          res.status === 413
            ? 'Fayl ölçüsü server limiti üçün çox böyükdür.'
            : `Server cavabı oxunmadı (HTTP ${res.status}).`
        );
      }
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Fayl skanı zamanı xəta baş verdi.');
      }

      const next = { ...data.result };
      if (riskSensitivity === 'strict' && next.riskScore >= 25 && next.riskLevel === 'Təhlükəsiz') {
        next.riskLevel = 'Şübhəli';
      }
      setFileResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fayl skanı alınmadı.');
    } finally {
      setIsScanningFile(false);
    }
  }

  async function handleRunBuiltInFileTest(kind: 'safe' | 'eicar' | 'spoof') {
    if (kind === 'safe') {
      const safeBlob = new Blob(['AegisShield təhlükəsiz mətn sənədi yoxlaması.\nHeç bir gizli əmr yoxdur.'], {
        type: 'text/plain',
      });
      const f = new File([safeBlob], 'hesabat-temiz.txt', { type: 'text/plain' });
      setSelectedFile(f);
      await scanFileBlob(f.name, f.type, f);
      return;
    }

    if (kind === 'eicar') {
      const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
      const f = new File([eicar], 'test-virus-imzasi.com', { type: 'application/octet-stream' });
      setSelectedFile(f);
      await scanFileBlob(f.name, f.type, f);
      return;
    }

    const fakePdfExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x50, 0x45]);
    const f = new File([fakePdfExe], 'faktura.pdf.exe', { type: 'application/pdf' });
    setSelectedFile(f);
    await scanFileBlob(f.name, f.type, f);
  }

  async function scanMessage(senderOverride?: string, textOverride?: string) {
    const sender = (senderOverride ?? msgSender).trim();
    const messageText = (textOverride ?? msgText).trim();
    if (!messageText) {
      setError('Yoxlamaq üçün SMS və ya WhatsApp mesajını daxil edin.');
      return;
    }

    setError(null);
    setIsScanningMsg(true);
    setMsgResult(null);

    try {
      const res = await fetch('/api/scan-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender, messageText }),
      });
      const data = (await res.json()) as { error?: string; result?: MessageScanResult };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Mesaj skanı alınmadı.');
      }

      const next = { ...data.result };
      if (riskSensitivity === 'strict' && next.riskScore >= 25 && next.riskLevel === 'Təhlükəsiz') {
        next.riskLevel = 'Şübhəli';
      }
      setMsgResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mesaj skanı zamanı xəta baş verdi.');
    } finally {
      setIsScanningMsg(false);
    }
  }

  async function processDecodedQrPayload(rawText: string) {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    setQrDecodedText(cleaned);
    setQrManualInput(cleaned);
    setQrDeepResult(null);
    setSiteFeedbackState('idle');
    setError(null);
    setIsScanningQr(true);

    try {
      const res = await fetch('/api/scan-qr-deep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrPayload: cleaned }),
      });
      const text = await res.text();
      let data: { error?: string; result?: QrDeepScanResult } = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error(`Server cavabı oxunmadı (HTTP ${res.status}).`);
      }
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'QR dərin araşdırma zamanı xəta baş verdi.');
      }
      const next = { ...data.result };
      if (riskSensitivity === 'strict' && next.riskScore >= 25 && next.riskLevel === 'Təhlükəsiz') {
        next.riskLevel = 'Şübhəli';
        next.safeToOpen = false;
      }
      setQrDeepResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'QR kod araşdırıla bilmədi.');
    } finally {
      setIsScanningQr(false);
    }
  }

  async function startQrCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Bu cihazda və ya brauzerdə kamera dəstəyi yoxdur; aşağıdan QR şəkli yükləyə bilərsiniz.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      const attachAndScan = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (!video.srcObject) {
          video.srcObject = streamRef.current;
          video.play().catch(() => {});
        }

        if (video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (decoded?.data) {
              stopQrCamera();
              void processDecodedQrPayload(decoded.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(attachAndScan);
      };

      rafRef.current = requestAnimationFrame(attachAndScan);
    } catch {
      stopQrCamera();
      setError('Kamera icazəsi verilmədi və ya kamera məşğuldur. QR şəklini fayldan seçərək yoxlaya bilərsiniz.');
    }
  }

  function handleQrImageFile(file: File | null) {
    if (!file) return;
    setError(null);
    setQrDecodedText(null);
    setQrDeepResult(null);

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setError('Şəkil oxunarkən qrafik xəta baş verdi.');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (!decoded?.data) {
          setError('Bu şəkildə etibarlı QR kod tapılmadı. Daha aydın QR şəkli seçin.');
          return;
        }
        void processDecodedQrPayload(decoded.data);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setError('Seçilmiş şəkil faylı açılmadı.');
    };
    img.src = objectUrl;
  }

  async function copySha256(hash: string) {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  }

  async function scanEmailAddress(targetEmail?: string, targetBody?: string, preserveFeedback = false) {
    const cleanEmail = (targetEmail ?? emailInput).trim();
    const cleanBody = (targetBody ?? emailBodyInput).trim();
    if (!cleanEmail) {
      setError('Yoxlamaq üçün e-poçt ünvanını daxil edin.');
      return;
    }

    setError(null);
    setIsScanningEmail(true);
    setEmailResult(null);
    if (!preserveFeedback) {
      setEmailFeedbackState('idle');
    }

    try {
      const res = await fetch('/api/scan-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, body: cleanBody }),
      });
      const data = (await res.json()) as { error?: string; result?: EmailScanResult };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'E-poçt yoxlanışı zamanı xəta baş verdi.');
      }
      const next = { ...data.result };
      if (riskSensitivity === 'strict' && next.riskScore >= 25 && next.riskLevel === 'Təhlükəsiz') {
        next.riskLevel = 'Şübhəli';
      }
      setEmailResult(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-poçt yoxlanışı alınmadı.');
    } finally {
      setIsScanningEmail(false);
    }
  }

  async function handleEmailFeedback(action: 'report' | 'trust') {
    if (!emailResult) return;
    setEmailFeedbackState('saving');
    try {
      const endpoint = action === 'report' ? '/api/scan-email/report' : '/api/scan-email/trust';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailResult.email }),
      });
      if (!res.ok) {
        throw new Error('Əməliyyat tamamlanmadı.');
      }
      await scanEmailAddress(emailResult.email, emailBodyInput, true);
      setEmailFeedbackState(action === 'report' ? 'reported' : 'trusted');
    } catch {
      setEmailFeedbackState('idle');
    }
  }

  const activeLinkOrFile =
    mode === 'link' ? linkResult : mode === 'file' ? fileResult : null;
  const linkOrFileTheme = activeLinkOrFile ? getRiskTheme(activeLinkOrFile.riskLevel) : null;
  const msgTheme = msgResult ? getRiskTheme(msgResult.riskLevel) : null;
  const emailTheme = emailResult ? getRiskTheme(emailResult.riskLevel) : null;
  const qrTheme = qrDeepResult ? getRiskTheme(qrDeepResult.riskLevel) : null;

  const isBusy =
    (mode === 'link' && isScanningLink) ||
    (mode === 'file' && isScanningFile) ||
    (mode === 'message' && isScanningMsg) ||
    (mode === 'qr' && isScanningQr) ||
    (mode === 'email' && isScanningEmail);

  const hasRightContent =
    (mode === 'link' && Boolean(linkResult)) ||
    (mode === 'file' && Boolean(fileResult)) ||
    (mode === 'message' && Boolean(msgResult)) ||
    (mode === 'qr' && Boolean(qrDecodedText || qrDeepResult)) ||
    (mode === 'email' && Boolean(emailResult));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Sol Panel: 5 Rejimli Giriş */}
      <section className="lg:col-span-5 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold">Skan Növünü Seçin</h2>
          <p className="text-xs text-[var(--sq-text-muted)] mt-1">
            Açmazdan əvvəl link, QR kod, SMS, fayl və e-poçtu təhlükəsizlik yoxlamasından keçirin.
          </p>
        </div>

        {/* 5 Rejim Seçimi */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1 p-1 bg-[var(--sq-surface-alt)] rounded-xl border border-[var(--sq-border)]">
          {(
            [
              { id: 'link', label: 'Link', Icon: Link2 },
              { id: 'file', label: 'Fayl', Icon: FileSearch },
              { id: 'message', label: 'SMS', Icon: MessageSquareText },
              { id: 'email', label: 'E-poçt', Icon: Mail },
              { id: 'qr', label: 'QR Kod', Icon: QrCode },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
                className={`min-h-[42px] px-1.5 text-xs font-medium rounded-lg transition-colors flex items-center justify-center gap-1 ${
                  active ? 'bg-[var(--sq-surface)] shadow-sm font-semibold' : 'text-[var(--sq-text-muted)] hover:opacity-85'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. LINK REJİMİ */}
        {mode === 'link' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                scanUrl(urlInput);
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="scan-url-input" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Şübhəli URL / Sayt linki
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="scan-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://numune-sayt.com/..."
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isScanningLink || !urlInput.trim()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                {isScanningLink ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Link Skan Edilir...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Linki Skan Et</span>
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-[var(--sq-border)] space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Sınaq linkləri ilə test edin:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Rəsmi Bank', url: 'https://kapitalbank.az' },
                  { label: 'Saxta Fişinq', url: 'http://kapital-bank-tesdiq.xyz/otp-verify' },
                  { label: 'Saxta Kargo APK', url: 'https://azerpost-gomruk.top/odeme.apk' },
                ].map((sample) => (
                  <button
                    key={sample.url}
                    type="button"
                    onClick={() => {
                      setUrlInput(sample.url);
                      scanUrl(sample.url);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 transition-opacity"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. FAYL REJİMİ */}
        {mode === 'file' && (
          <div className="space-y-4">
            <label className="block rounded-2xl border border-dashed border-[var(--sq-border)] hover:border-[var(--sq-accent)] bg-[var(--sq-surface-alt)] p-6 text-center cursor-pointer transition-colors">
              <input
                type="file"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setSelectedFile(f);
                  setError(null);
                  setFileResult(null);
                }}
              />
              <Upload className="w-8 h-8 mx-auto mb-2.5" style={{ color: 'var(--sq-accent)' }} />
              <div className="text-sm font-medium break-all">
                {selectedFile ? selectedFile.name : 'Skan etmək üçün istənilən faylı seçin'}
              </div>
              <p className="text-xs text-[var(--sq-text-muted)] mt-1">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB · Skan edilməyə hazırdır`
                  : 'APK, PDF, DOCX, ZIP, EXE, Şəkil və ya Mətn · Maksimum 16 MB'}
              </p>
            </label>

            {selectedFile && (
              <button
                type="button"
                disabled={isScanningFile}
                onClick={() => scanFileBlob(selectedFile.name, selectedFile.type, selectedFile)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                {isScanningFile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Fayl Dərin Skan Edilir...</span>
                  </>
                ) : (
                  <>
                    <FileSearch className="w-4 h-4" />
                    <span>Faylı Viruslara Qarşı Yoxla</span>
                  </>
                )}
              </button>
            )}

            <div className="pt-2 border-t border-[var(--sq-border)] space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Test faylları ilə yoxlayın:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isScanningFile}
                  onClick={() => handleRunBuiltInFileTest('safe')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 disabled:opacity-60"
                >
                  Təmiz Sənəd
                </button>
                <button
                  type="button"
                  disabled={isScanningFile}
                  onClick={() => handleRunBuiltInFileTest('eicar')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 disabled:opacity-60"
                >
                  Test Virus İmzası
                </button>
                <button
                  type="button"
                  disabled={isScanningFile}
                  onClick={() => handleRunBuiltInFileTest('spoof')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 disabled:opacity-60"
                >
                  Saxta .pdf.exe
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. SMS / WHATSAPP MESAJ REJİMİ */}
        {mode === 'message' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                scanMessage();
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="msg-sender-input" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Göndərən nömrə və ya ad (istəyə bağlı)
                </label>
                <input
                  id="msg-sender-input"
                  type="text"
                  value={msgSender}
                  onChange={(e) => setMsgSender(e.target.value)}
                  placeholder="Məs: +994 50 991 04 12 və ya Azerpost-Info"
                  className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
              </div>

              <div>
                <label htmlFor="msg-body-input" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  SMS və ya WhatsApp mesaj mətni
                </label>
                <textarea
                  id="msg-body-input"
                  rows={4}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="Sizə gələn şübhəli mesajı bura yapışdırın..."
                  className="w-full rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-3 text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
              </div>

              <button
                type="submit"
                disabled={isScanningMsg || !msgText.trim()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                {isScanningMsg ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mesaj Analiz Edilir...</span>
                  </>
                ) : (
                  <>
                    <MessageSquareText className="w-4 h-4" />
                    <span>Mesajı Fişinqə Qarşı Yoxla</span>
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-[var(--sq-border)] space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Sınaq mesajları ilə test edin:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_MESSAGES.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setMsgSender(sample.sender);
                      setMsgText(sample.text);
                      void scanMessage(sample.sender, sample.text);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 transition-opacity"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. AEGIS QR DƏRİN SKAN REJİMİ */}
        {mode === 'qr' && (
          <div className="space-y-4">
            <div className="space-y-3">
              {cameraActive ? (
                <div className="space-y-3">
                  <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                    <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                  <button
                    type="button"
                    onClick={stopQrCamera}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <CameraOff className="w-4 h-4" />
                    <span>Kameranı Dayandır</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startQrCamera}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
                  style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                >
                  <Camera className="w-4 h-4" />
                  <span>Kameranı Aç və QR Kod Oxut</span>
                </button>
              )}

              <label className="block w-full min-h-[44px] px-4 py-3 rounded-xl border border-dashed border-[var(--sq-border)] hover:border-[var(--sq-accent)] bg-[var(--sq-surface-alt)] text-center text-xs font-semibold cursor-pointer transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    handleQrImageFile(f);
                    e.currentTarget.value = '';
                  }}
                />
                <span>Qalereyadan QR Şəkli Seçin / Foto Çəkin</span>
              </label>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void processDecodedQrPayload(qrManualInput);
              }}
              className="pt-3 border-t border-[var(--sq-border)] space-y-2.5"
            >
              <label htmlFor="qr-manual-input" className="block text-xs font-medium text-[var(--sq-text-muted)]">
                Və ya QR-dən çıxan linki / mətni birbaşa araşdırın
              </label>
              <div className="flex gap-2">
                <input
                  id="qr-manual-input"
                  type="text"
                  value={qrManualInput}
                  onChange={(e) => setQrManualInput(e.target.value)}
                  placeholder="https://... və ya QR mətni"
                  className="flex-1 min-w-0 h-11 px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={isScanningQr || !qrManualInput.trim()}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-semibold shrink-0 disabled:opacity-55"
                  style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                >
                  Araşdır
                </button>
              </div>
            </form>

            <div className="pt-2 border-t border-[var(--sq-border)] space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Sınaq QR ssenariləri:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void processDecodedQrPayload('https://kapitalbank.az/qr-pay')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85"
                >
                  Rəsmi Bank QR
                </button>
                <button
                  type="button"
                  onClick={() => void processDecodedQrPayload('https://kapita1bank-tesdiq.xyz/login')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85"
                >
                  Oxşadılmış Domen QR
                </button>
                <button
                  type="button"
                  onClick={() => void processDecodedQrPayload('http://birbank-park-odeme.xyz/cvv-tesdiq')}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85"
                >
                  Saxta Ödəniş QR
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. E-POÇT YOXLA REJİMİ */}
        {mode === 'email' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void scanEmailAddress();
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="scan-email-input" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Yoxlanılacaq e-poçt ünvanı
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--sq-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="scan-email-input"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="numune@sirket.az və ya ad@gmail.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="scan-email-body" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Gələn məktubun mətni (istəyə bağlı)
                </label>
                <textarea
                  id="scan-email-body"
                  rows={3}
                  value={emailBodyInput}
                  onChange={(e) => setEmailBodyInput(e.target.value)}
                  placeholder="Əgər şübhəli məktub yazıbsa, mətnini buraya yapışdıra bilərsiniz..."
                  className="w-full rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-3 text-sm placeholder:text-[var(--sq-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sq-accent)]/30"
                />
              </div>

              <button
                type="submit"
                disabled={isScanningEmail || !emailInput.trim()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                {isScanningEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>E-poçt Araşdırılır...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>E-poçtu və Şikayətləri Yoxla</span>
                  </>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-[var(--sq-border)] space-y-2">
              <div className="text-xs font-medium text-[var(--sq-text-muted)] flex items-center gap-1.5">
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Sınaq e-poçtları ilə test edin:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Rəsmi Bank', email: 'info@kapitalbank.az', body: '' },
                  {
                    label: 'Şikayətli Gmail',
                    email: 'kapitalbank.tesdiq@gmail.com',
                    body: 'Kartınız bloklanacaq, təcili SMS OTP kodunu göndərin.',
                  },
                  { label: 'Saxta Domen', email: 'security@birbank-verify.xyz', body: '' },
                ].map((sample) => (
                  <button
                    key={sample.email}
                    type="button"
                    onClick={() => {
                      setEmailInput(sample.email);
                      setEmailBodyInput(sample.body);
                      void scanEmailAddress(sample.email, sample.body);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-medium hover:opacity-85 transition-opacity"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Sağ Panel: Skan Hesabatı */}
      <section className="lg:col-span-7 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6">
        {!hasRightContent && !isBusy && (
          <div className="py-12 px-4 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)] flex items-center justify-center mx-auto mb-4">
              {mode === 'link' ? (
                <Link2 className="w-6 h-6" />
              ) : mode === 'file' ? (
                <FileSearch className="w-6 h-6" />
              ) : mode === 'message' ? (
                <MessageSquareText className="w-6 h-6" />
              ) : mode === 'email' ? (
                <Mail className="w-6 h-6" />
              ) : (
                <QrCode className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-semibold">Skan hesabatı burada görünəcək</h3>
            <p className="text-sm text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
              AegisShield linkləri, faylları, SMS mesajlarını, QR kodları və e-poçt göndərənlərin həqiqi olub-olmadığını və şikayət bazasını yoxlayır.
            </p>
          </div>
        )}

        {isBusy && (
          <div className="py-14 px-4 text-center max-w-sm mx-auto">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" style={{ color: 'var(--sq-accent)' }} />
            <h3 className="text-base font-semibold">Təhlükəsizlik mühərrikləri yoxlayır</h3>
            <p className="text-sm text-[var(--sq-text-muted)] mt-1">
              Rəqəmsal imza, struktur analizi və təhlükə bazası üzrə yoxlama aparılır...
            </p>
          </div>
        )}

        {/* E-POÇT NƏTİCƏSİ */}
        {mode === 'email' && emailResult && emailTheme && !isBusy && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--sq-border)]">
              <RiskRing score={emailResult.riskScore} level={emailResult.riskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${emailTheme.text}`}>
                  <emailTheme.Icon className="w-4 h-4 shrink-0" />
                  <span>{emailResult.riskLevel}</span>
                  <span className="text-[var(--sq-text-muted)] font-normal" aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)]">{emailResult.verdict}</span>
                </div>
                <div className="text-xs font-mono text-[var(--sq-text-muted)] mt-1 truncate">{emailResult.email}</div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-2 leading-relaxed">{emailResult.summary}</p>
              </div>
            </div>

            {/* Göndərən Kimliyi və Şikayət Statusu */}
            <div className="border-t border-[var(--sq-border)] pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Brain className="w-4 h-4 shrink-0" style={{ color: 'var(--sq-accent)' }} />
                  <span>Göndərən Həqiqiliyi və Şikayət Bazası</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    emailResult.reputation.reputationStatus === 'Etibarlı'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : emailResult.reputation.reputationStatus === 'Şübhəli / Şikayətli'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {emailResult.reputation.reputationStatus}
                </span>
              </div>

              <div className="text-xs leading-relaxed">
                <span className="text-[var(--sq-text-muted)]">Kimlik təhlili: </span>
                <span className="font-semibold text-[var(--sq-text)]">{emailResult.reputation.identityNote}</span>
              </div>

              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] leading-relaxed">
                {emailResult.reputation.complaintNote}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                <div className="p-3">
                  <div className="text-[var(--sq-text-muted)]">Göndərən Növü</div>
                  <div className="font-semibold mt-0.5 truncate">{emailResult.reputation.senderType}</div>
                </div>
                <div className="p-3">
                  <div className="text-[var(--sq-text-muted)]">İcma Şikayəti</div>
                  <div className="font-semibold font-mono tabular-nums mt-0.5">
                    {emailResult.reputation.complaintCount} şikayət
                  </div>
                </div>
                <div className="p-3">
                  <div className="text-[var(--sq-text-muted)]">Poçt Serveri & Qoruma</div>
                  <div className="font-semibold mt-0.5 truncate">
                    {emailResult.dnsSecurity.hasMx
                      ? emailResult.dnsSecurity.hasSpf && emailResult.dnsSecurity.hasDmarc
                        ? 'MX + SPF + DMARC Aktiv'
                        : 'MX Aktiv (Zəif Qoruma)'
                      : 'Poçt Serveri Yoxdur'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs text-[var(--sq-text-muted)]">
                  Bu e-poçt ünvanı barədə rəyinizlə icmanı məlumatlandırın:
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={emailFeedbackState === 'saving'}
                    onClick={() => void handleEmailFeedback('report')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 disabled:opacity-60"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{emailFeedbackState === 'reported' ? 'Şikayət Edildi' : 'Şikayət Et'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={emailFeedbackState === 'saving'}
                    onClick={() => void handleEmailFeedback('trust')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{emailFeedbackState === 'trusted' ? 'Təsdiqləndi' : 'Həqiqi / Etibarlıdır'}</span>
                  </button>
                </div>
              </div>
            </div>

            {emailResult.findings.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2.5">Aşkarlanan Texniki və Təhlükəsizlik Siqnalları</h3>
                <div className="divide-y divide-[var(--sq-border)] rounded-xl border border-[var(--sq-border)]">
                  {emailResult.findings.map((finding, idx) => (
                    <div key={idx} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{finding.title}</span>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            finding.severity === 'Yüksək'
                              ? 'text-rose-700 dark:text-rose-400'
                              : finding.severity === 'Orta'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {finding.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">{finding.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={`rounded-xl border p-4 ${emailTheme.surface} ${emailTheme.border}`}>
              <div className={`text-xs font-semibold ${emailTheme.text}`}>Tövsiyə edilən addım</div>
              <p className="text-sm mt-1 leading-relaxed">{emailResult.recommendedAction}</p>
            </div>
          </div>
        )}

        {/* SMS / WhatsApp Nəticəsi */}
        {mode === 'message' && msgResult && msgTheme && !isBusy && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--sq-border)]">
              <RiskRing score={msgResult.riskScore} level={msgResult.riskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${msgTheme.text}`}>
                  <msgTheme.Icon className="w-4 h-4 shrink-0" />
                  <span>{msgResult.riskLevel}</span>
                  <span className="text-[var(--sq-text-muted)] font-normal" aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)]">{msgResult.verdict}</span>
                </div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-2 leading-relaxed">{msgResult.summary}</p>
              </div>
            </div>

            {msgResult.extractedUrls.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold">Mesajdan Çıxarılan Linklər</h3>
                <div className="space-y-2">
                  {msgResult.extractedUrls.map((u) => {
                    const ut = getRiskTheme(u.riskLevel);
                    return (
                      <div
                        key={u.url}
                        className="rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className={`text-xs font-semibold inline-flex items-center gap-1.5 ${ut.text}`}>
                            <ut.Icon className="w-3.5 h-3.5" />
                            <span>{u.verdict} ({u.riskScore}%)</span>
                          </div>
                          <div className="text-xs font-mono truncate text-[var(--sq-text)]">{u.url}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('link');
                            setUrlInput(u.url);
                            void scanUrl(u.url);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:opacity-85"
                        >
                          <span>Linki Dərin Araşdır</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {msgResult.extractedPhones.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold">Mesajdakı Telefon Nömrələri</h3>
                <div className="space-y-2">
                  {msgResult.extractedPhones.map((p) => (
                    <div
                      key={p.number}
                      className="rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-mono font-semibold flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[var(--sq-text-muted)]" />
                          <span>{p.number}</span>
                        </div>
                        <div className="text-xs text-[var(--sq-text-muted)]">
                          {p.country} · {p.complaintCount > 0 ? `${p.complaintCount} icma şikayəti var` : 'Şikayət tapılmayıb'}
                        </div>
                      </div>
                      {onInspectPhone && (
                        <button
                          type="button"
                          onClick={() => onInspectPhone(p.number)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[var(--sq-border)] bg-[var(--sq-surface)] text-xs font-semibold shrink-0 hover:opacity-85"
                        >
                          Nömrəni Yoxla
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {msgResult.detectedTactics.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2.5">Aşkarlanan Manipulyasiya Taktikaları</h3>
                <div className="divide-y divide-[var(--sq-border)] rounded-xl border border-[var(--sq-border)]">
                  {msgResult.detectedTactics.map((t, i) => (
                    <div key={i} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{t.title}</span>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            t.severity === 'Yüksək'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {t.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">{t.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={`rounded-xl border p-4 ${msgTheme.surface} ${msgTheme.border}`}>
              <div className={`text-xs font-semibold ${msgTheme.text}`}>Tövsiyə edilən addım</div>
              <p className="text-sm mt-1 leading-relaxed">{msgResult.recommendedAction}</p>
            </div>
          </div>
        )}

        {/* AEGIS QR DƏRİN HESABATI */}
        {mode === 'qr' && qrDeepResult && qrTheme && !isBusy && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[var(--sq-border)]">
              <RiskRing score={qrDeepResult.riskScore} level={qrDeepResult.riskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${qrTheme.text}`}>
                  <qrTheme.Icon className="w-4 h-4 shrink-0" />
                  <span>{qrDeepResult.riskLevel}</span>
                  <span className="text-[var(--sq-text-muted)] font-normal" aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)]">{qrDeepResult.verdict}</span>
                </div>
                <div className="text-xs font-mono text-[var(--sq-text-muted)] mt-1 break-all">
                  {qrDeepResult.finalUrl || qrDeepResult.rawPayload}
                </div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-2 leading-relaxed">{qrDeepResult.summary}</p>
              </div>
            </div>

            {/* Xüsusi Təhlükə Siqnalları: Oxşadılmış domen, CAPTCHA tələsi, Saxta forma */}
            {(qrDeepResult.lookalikeMatch || qrDeepResult.captchaTrapDetected || qrDeepResult.loginOrCardFormDetected) && (
              <div className="divide-y divide-rose-500/25 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-800 dark:text-rose-200">
                {qrDeepResult.lookalikeMatch && (
                  <div className="p-3.5">
                    <div className="font-semibold">Oxşadılmış Domen ({qrDeepResult.lookalikeMatch.targetDomain})</div>
                    <p className="mt-0.5 opacity-90">{qrDeepResult.lookalikeMatch.reason}</p>
                  </div>
                )}
                {qrDeepResult.captchaTrapDetected && qrDeepResult.captchaDetail && (
                  <div className="p-3.5">
                    <div className="font-semibold">CAPTCHA Arxasında Gizlənən Səhifə</div>
                    <p className="mt-0.5 opacity-90">{qrDeepResult.captchaDetail}</p>
                  </div>
                )}
                {qrDeepResult.loginOrCardFormDetected && qrDeepResult.formDetail && (
                  <div className="p-3.5">
                    <div className="font-semibold">Saxta Giriş / Kart / OTP Forması</div>
                    <p className="mt-0.5 opacity-90">{qrDeepResult.formDetail}</p>
                  </div>
                )}
              </div>
            )}

            {/* Yönləndirmə Zənciri */}
            {qrDeepResult.redirectChain.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2.5 flex items-center gap-1.5">
                  <Route className="w-4 h-4 text-[var(--sq-text-muted)]" />
                  <span>Yönləndirmə Zənciri ({qrDeepResult.redirectChain.length} addım)</span>
                </h3>
                <div className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                  {qrDeepResult.redirectChain.map((hop) => (
                    <div key={hop.step} className="p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-[var(--sq-text-muted)] mr-2">#{hop.step}</span>
                        <span className="font-semibold">{hop.domain}</span>
                        <div className="font-mono text-[11px] text-[var(--sq-text-muted)] truncate mt-0.5">
                          {hop.url}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-[var(--sq-text-muted)] shrink-0">
                        {hop.status > 0 ? `HTTP ${hop.status}` : 'Çıxış'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {qrDeepResult.warnings.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2">Aşkarlanan Tapıntılar</h3>
                <ul className="divide-y divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                  {qrDeepResult.warnings.map((w, idx) => (
                    <li key={idx} className="p-3 leading-relaxed">
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className={`rounded-xl border p-4 ${qrTheme.surface} ${qrTheme.border}`}>
              <div className={`text-xs font-semibold ${qrTheme.text}`}>Tövsiyə edilən addım</div>
              <p className="text-sm mt-1 leading-relaxed">{qrDeepResult.recommendedAction}</p>
            </div>

            {qrDeepResult.finalUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {qrDeepResult.safeToOpen ? (
                  <a
                    href={qrDeepResult.finalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-2 hover:opacity-85"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Təsdiqlənmiş Linki Aç ({qrDeepResult.finalDomain})</span>
                  </a>
                ) : (
                  <div className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-2">
                    <Ban className="w-4 h-4" />
                    <span>Təhlükəsizlik üçün linkin açılması bloklandı</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Link / Fayl Hesabatı */}
        {activeLinkOrFile && linkOrFileTheme && !isBusy && (
          <div className="space-y-6">

            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[var(--sq-border)]">
              <RiskRing score={activeLinkOrFile.riskScore} level={activeLinkOrFile.riskLevel} />
              <div className="flex-1 min-w-0">
                <div className={`inline-flex items-center gap-1.5 text-sm font-semibold ${linkOrFileTheme.text}`}>
                  <linkOrFileTheme.Icon className="w-4 h-4 shrink-0" />
                  <span>{activeLinkOrFile.riskLevel}</span>
                  <span className="text-[var(--sq-text-muted)] font-normal" aria-hidden="true">·</span>
                  <span className="text-[var(--sq-text)] truncate">{activeLinkOrFile.verdict}</span>
                </div>
                <p className="text-sm text-[var(--sq-text-muted)] mt-2 leading-relaxed">
                  {activeLinkOrFile.aiSummary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                <div className="text-xs text-[var(--sq-text-muted)]">Təhlükəsizlik Nəticəsi</div>
                <div className="text-sm font-semibold mt-1 font-mono tabular-nums flex items-center gap-1.5">
                  {activeLinkOrFile.engineStats.malicious > 0 ? (
                    <>
                      <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>
                        {activeLinkOrFile.engineStats.malicious} / {activeLinkOrFile.engineStats.totalEngines} xəbərdarlıq
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>
                        {activeLinkOrFile.engineStats.clean} / {activeLinkOrFile.engineStats.totalEngines} təmiz
                      </span>
                    </>
                  )}
                </div>
              </div>

              {(mode === 'link' || mode === 'qr') && 'domain' in activeLinkOrFile ? (
                <>
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                    <div className="text-xs text-[var(--sq-text-muted)]">Domen</div>
                    <div className="text-sm font-semibold mt-1 font-mono truncate">{activeLinkOrFile.domain}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                    <div className="text-xs text-[var(--sq-text-muted)]">Protokol</div>
                    <div className="text-sm font-semibold mt-1 font-mono">{activeLinkOrFile.protocol}</div>
                  </div>
                </>
              ) : 'sha256' in activeLinkOrFile ? (
                <>
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                    <div className="text-xs text-[var(--sq-text-muted)]">Aşkarlanan Real Tip</div>
                    <div className="text-xs font-semibold mt-1">{activeLinkOrFile.detectedType}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5">
                    <div className="flex items-center justify-between text-xs text-[var(--sq-text-muted)]">
                      <span>SHA-256 Barmaq İzi</span>
                      <button
                        type="button"
                        onClick={() => copySha256(activeLinkOrFile.sha256)}
                        className="inline-flex items-center gap-1 hover:opacity-80"
                      >
                        {copiedSha ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="text-xs font-mono mt-1 truncate">{activeLinkOrFile.sha256}</div>
                  </div>
                </>
              ) : null}
            </div>

            {mode === 'link' && 'investigation' in activeLinkOrFile && activeLinkOrFile.investigation && (
              <div className="border-t border-[var(--sq-border)] pt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold">
                    <Brain className="w-4 h-4 shrink-0" style={{ color: 'var(--sq-accent)' }} />
                    <span>Sayt Araşdırma və Etibarlılıq Mühərriki</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      activeLinkOrFile.investigation.reputationStatus === 'Etibarlı'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : activeLinkOrFile.investigation.reputationStatus === 'Şübhəli / Şikayətli'
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {activeLinkOrFile.investigation.reputationStatus}
                  </span>
                </div>

                <div className="text-xs leading-relaxed">
                  <span className="text-[var(--sq-text-muted)]">Sayt kimliyi: </span>
                  <span className="font-semibold text-[var(--sq-text)]">
                    {activeLinkOrFile.investigation.siteIdentity}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] leading-relaxed">
                  {activeLinkOrFile.investigation.complaintSummary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--sq-border)] border border-[var(--sq-border)] rounded-xl text-xs">
                  <div className="p-3 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[var(--sq-text-muted)]">Domen Yaşı</div>
                      <div className="font-semibold truncate">{activeLinkOrFile.investigation.domainAgeLabel}</div>
                    </div>
                  </div>
                  <div className="p-3 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[var(--sq-text-muted)]">SSL / Təhlükəsizlik</div>
                      <div className="font-semibold truncate">{activeLinkOrFile.investigation.sslStatusLabel}</div>
                    </div>
                  </div>
                  <div className="p-3 flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[var(--sq-text-muted)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[var(--sq-text-muted)]">İcma Şikayəti</div>
                      <div className="font-semibold font-mono tabular-nums">
                        {activeLinkOrFile.investigation.communityComplaints} şikayət
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <span className="text-xs text-[var(--sq-text-muted)]">
                    Bu sayt barədə rəyinizlə icmanı məlumatlandırın:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={siteFeedbackState === 'saving'}
                      onClick={() => handleSiteFeedback('report', activeLinkOrFile)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 disabled:opacity-60"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{siteFeedbackState === 'reported' ? 'Şikayət Edildi' : 'Şikayət Et'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={siteFeedbackState === 'saving'}
                      onClick={() => handleSiteFeedback('trust', activeLinkOrFile)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{siteFeedbackState === 'trusted' ? 'Təsdiqləndi' : 'Etibarlıdır'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeLinkOrFile.findings.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold mb-2.5">Aşkarlanan Texniki Siqnallar</h3>
                <div className="divide-y divide-[var(--sq-border)] rounded-xl border border-[var(--sq-border)]">
                  {activeLinkOrFile.findings.map((finding, idx) => (
                    <div key={idx} className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{finding.title}</span>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            finding.severity === 'Yüksək'
                              ? 'text-rose-700 dark:text-rose-400'
                              : finding.severity === 'Orta'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {finding.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">{finding.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={`rounded-xl border p-4 ${linkOrFileTheme.surface} ${linkOrFileTheme.border}`}>
              <div className={`text-xs font-semibold ${linkOrFileTheme.text}`}>Tövsiyə edilən addım</div>
              <p className="text-sm mt-1 leading-relaxed">{activeLinkOrFile.recommendedAction}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
