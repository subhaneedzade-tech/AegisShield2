import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  PlayCircle,
  BookOpen,
  GraduationCap,
  Video,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  Upload,
  Link2,
  Award,
  Globe,
  PhoneCall,
  MessageSquareWarning,
  FileWarning,
  Users,
  Cpu,
} from 'lucide-react';
import type { AcademyVideoItem } from '../types';
import {
  ACADEMY_COURSES,
  generateChapterQuestions,
  getChapterDifficulty,
  getChapterInfo,
  type AcademyCourseMeta,
  type AcademyQuestion,
  type CourseId,
  type DifficultyLevel,
} from '../data/academyCurriculum';

type AcademySubTab = 'courses' | 'warnings' | 'videos';
type DifficultyFilter = 'all' | DifficultyLevel;

type ChapterProgressRecord = {
  bestScore: number;
  completed: boolean;
  lastAttemptAt: string;
};

type AcademyProgressMap = Partial<Record<CourseId, Record<number, ChapterProgressRecord>>>;

const PROGRESS_STORAGE_KEY = 'aegisshield_academy_progress_v1';
const VIDEOS_STORAGE_KEY = 'aegisshield_academy_videos_v1';
const PASSING_SCORE = 7;

type ScamExampleCard = {
  id: string;
  channel: string;
  sender: string;
  message: string;
  trapUrl?: string;
  whyDangerous: string;
  whatToDo: string;
};

const SCAM_EXAMPLES: ScamExampleCard[] = [
  {
    id: 'scam-bank-sms',
    channel: 'Saxta SMS / WhatsApp',
    sender: '+44 7418 390211',
    message:
      'Hörmətli müştəri, hesabınızda şübhəli əməliyyat aşkarlandı. Kartınız bloklanmaması üçün 10 dəqiqə ərzində təsdiqləyin: http://kapital-bank-tesdiq.xyz/otp-verify',
    trapUrl: 'http://kapital-bank-tesdiq.xyz/otp-verify',
    whyDangerous:
      'Rəsmi banklar heç vaxt ".xyz" domenli link göndərmir və SMS-lə kart məlumatı / OTP kodu istəmir.',
    whatToDo: 'Linkə basmayın. Şübhəniz varsa birbaşa telefonunuzdakı rəsmi bank tətbiqini açın.',
  },
  {
    id: 'scam-post-customs',
    channel: 'Saxta Kargo / Gömrük',
    sender: 'Azerpost-Info',
    message:
      'Bağlamanız ünvan səhvinə görə gömrükdə saxlanılıb. Çatdırılma üçün 3.40 AZN rüsum ödəyin və qəbzi yükləyin: https://azerpost-gomruk.top/odeme.apk',
    trapUrl: 'https://azerpost-gomruk.top/odeme.apk',
    whyDangerous:
      'Link sonu ".apk" faylıdır — açdığınız anda telefonunuza SMS-lərinizi oxuyan gizli virus proqramı quraşdırır.',
    whatToDo: 'WhatsApp və ya SMS-dən gələn heç bir .apk faylını quraşdırmayın.',
  },
  {
    id: 'scam-whatsapp-vote',
    channel: 'WhatsApp Tanış Hesabı',
    sender: 'Tanışınız (hesabı ələ keçirilib)',
    message:
      'Salam, qızımın rəsm müsabiqəsində qalib olması üçün səs verə bilərsən? Çox vacibdir, buradan girib WhatsApp kodunu təsdiqlə.',
    whyDangerous:
      'Link sizi "WhatsApp Web qoşulma" tələsinə salır və ya 6 rəqəmli təsdiq kodunuzu alaraq WhatsApp hesabınızı oğurlayır.',
    whatToDo: 'Tanışınıza zəng edib soruşun; 6 rəqəmli WhatsApp kodunu heç kimə və heç bir sayta yazmayın.',
  },
  {
    id: 'scam-fake-antivirus',
    channel: 'Brauzer Pop-up Reklamı',
    sender: 'Sistem Xəbərdarlığı (Saxta)',
    message:
      'XƏBƏRDARLIQ! Telefonunuzda 5 təhlükəli virus tapıldı! Məlumatlarınız 2 dəqiqəyə silinəcək. İNDİ TƏMİZLƏ düyməsini basın!',
    whyDangerous:
      'Veb saytlar sizin telefonunuzun içini skan edə bilməz. Bu reklamlar sizi pullu abunəliyə və ya zərərli proqrama yönləndirir.',
    whatToDo: 'Brauzer pəncərəsini bağlayın. Yalnız AegisShield kimi güvəndiyiniz skanerdən istifadə edin.',
  },
];

function parseSafeVideoSource(
  rawUrl: string
): { safeUrl: string; sourceType: 'youtube' | 'direct' } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    let videoId = '';
    if (host.includes('youtu.be')) {
      videoId = parsed.pathname.replace('/', '').split('/')[0];
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return {
        safeUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
        sourceType: 'youtube',
      };
    }
  }

  return {
    safeUrl: parsed.toString(),
    sourceType: 'direct',
  };
}

function loadSavedVideos(): AcademyVideoItem[] {
  try {
    const raw = localStorage.getItem(VIDEOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => v.sourceType !== 'local') : [];
  } catch {
    return [];
  }
}

function loadProgress(): AcademyProgressMap {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getCourseIcon(id: CourseId) {
  switch (id) {
    case 'phishing':
      return Globe;
    case 'vishing':
      return PhoneCall;
    case 'smishing':
      return MessageSquareWarning;
    case 'malware':
      return FileWarning;
    case 'social':
      return Users;
    case 'deepfake':
      return Cpu;
  }
}

function getDifficultyBadgeClass(diff: DifficultyLevel): string {
  switch (diff) {
    case 'Asan':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'Orta':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    case 'Çətin':
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300';
    case 'Ekspert':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
  }
}

type AcademyTabProps = {
  onSendLinkToScanner: (url: string) => void;
};

export function AcademyTab({ onSendLinkToScanner }: AcademyTabProps) {
  const [subTab, setSubTab] = useState<AcademySubTab>('courses');

  // Kurslar & 50 Bölüm State
  const [progress, setProgress] = useState<AcademyProgressMap>(() => loadProgress());
  const [selectedCourseId, setSelectedCourseId] = useState<CourseId | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');

  // Aktiv Test State (10 sual)
  const [activeChapter, setActiveChapter] = useState<number | null>(null);
  const [questions, setQuestions] = useState<AcademyQuestion[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizFinished, setQuizFinished] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'mistakes' | 'all'>('mistakes');

  // Video bölməsi state
  const [videos, setVideos] = useState<AcademyVideoItem[]>(() => loadSavedVideos());
  const [showAddVideo, setShowAddVideo] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [localVideoFile, setLocalVideoFile] = useState<File | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  useEffect(() => {
    try {
      const persistable = videos.filter((v) => v.sourceType !== 'local');
      localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [videos]);

  const selectedCourse: AcademyCourseMeta | null = useMemo(
    () => ACADEMY_COURSES.find((c) => c.id === selectedCourseId) || null,
    [selectedCourseId]
  );

  function getCourseCompletedCount(courseId: CourseId): number {
    const map = progress[courseId] || {};
    return Object.values(map).filter((r) => r.completed).length;
  }

  function getNextRecommendedChapter(courseId: CourseId): number {
    const map = progress[courseId] || {};
    for (let ch = 1; ch <= 50; ch++) {
      if (!map[ch]?.completed) return ch;
    }
    return 1;
  }

  function startChapterQuiz(courseId: CourseId, chapterNumber: number) {
    const generated = generateChapterQuestions(courseId, chapterNumber);
    setSelectedCourseId(courseId);
    setActiveChapter(chapterNumber);
    setQuestions(generated);
    setQuestionIndex(0);
    setAnswers({});
    setQuizFinished(false);
    setReviewFilter('mistakes');
  }

  function handleSelectOption(optionIdx: number) {
    if (quizFinished) return;
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionIdx }));
  }

  function handleFinishQuiz() {
    if (!selectedCourseId || activeChapter === null) return;
    const score = questions.reduce((acc, q, idx) => {
      return acc + (answers[idx] === q.correctIndex ? 1 : 0);
    }, 0);

    setProgress((prev) => {
      const existingCourse = prev[selectedCourseId] || {};
      const existingChapter = existingCourse[activeChapter];
      const bestScore = Math.max(existingChapter?.bestScore ?? 0, score);
      const completed = Boolean(existingChapter?.completed) || score >= PASSING_SCORE;
      return {
        ...prev,
        [selectedCourseId]: {
          ...existingCourse,
          [activeChapter]: {
            bestScore,
            completed,
            lastAttemptAt: new Date().toISOString(),
          },
        },
      };
    });

    setQuizFinished(true);
    setReviewFilter(score === questions.length ? 'all' : 'mistakes');
  }

  const currentQuestion = questions[questionIndex];
  const selectedOption = answers[questionIndex];
  const answeredCount = Object.keys(answers).length;

  const finalScore = useMemo(() => {
    if (!quizFinished) return 0;
    return questions.reduce((acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0), 0);
  }, [quizFinished, questions, answers]);

  const mistakeEntries = useMemo(() => {
    if (!quizFinished) return [];
    return questions
      .map((q, idx) => ({
        question: q,
        index: idx,
        chosenIndex: answers[idx],
        isCorrect: answers[idx] === q.correctIndex,
      }))
      .filter((item) => !item.isCorrect);
  }, [quizFinished, questions, answers]);

  const allEntries = useMemo(() => {
    if (!quizFinished) return [];
    return questions.map((q, idx) => ({
      question: q,
      index: idx,
      chosenIndex: answers[idx],
      isCorrect: answers[idx] === q.correctIndex,
    }));
  }, [quizFinished, questions, answers]);

  function handleAddVideo(e: React.FormEvent) {
    e.preventDefault();
    setVideoError(null);

    const title = videoTitle.trim() || 'AegisShield Təlim Videosu';
    const description =
      videoDesc.trim() || 'Fırıldaqçılıq və zərərli linklərdən qorunma üzrə video təlim.';

    if (localVideoFile) {
      const localUrl = URL.createObjectURL(localVideoFile);
      setVideos((prev) => [
        {
          id: `vid-${Date.now()}`,
          title,
          description,
          sourceUrl: localUrl,
          sourceType: 'local',
          addedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setVideoTitle('');
      setVideoDesc('');
      setLocalVideoFile(null);
      setShowAddVideo(false);
      return;
    }

    const parsed = parseSafeVideoSource(videoUrlInput);
    if (!parsed) {
      setVideoError(
        'Düzgün YouTube linki və ya https:// MP4 video ünvanı daxil edin (və ya cihazdan video faylı seçin).'
      );
      return;
    }

    setVideos((prev) => [
      {
        id: `vid-${Date.now()}`,
        title,
        description,
        sourceUrl: parsed.safeUrl,
        sourceType: parsed.sourceType,
        addedAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setVideoTitle('');
    setVideoDesc('');
    setVideoUrlInput('');
    setShowAddVideo(false);
  }

  function handleDeleteVideo(id: string) {
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target?.sourceType === 'local') {
        URL.revokeObjectURL(target.sourceUrl);
      }
      return prev.filter((v) => v.id !== id);
    });
  }

  const chapterNumbers = useMemo(() => {
    const all = Array.from({ length: 50 }, (_, i) => i + 1);
    if (difficultyFilter === 'all') return all;
    return all.filter((n) => getChapterDifficulty(n) === difficultyFilter);
  }, [difficultyFilter]);

  return (
    <div className="space-y-6">
      {/* Alt Bölmə Seçicisi */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] max-w-2xl">
        <button
          type="button"
          onClick={() => setSubTab('courses')}
          className={`min-h-[44px] px-3 text-xs font-medium rounded-xl transition-colors flex items-center justify-center gap-2 ${
            subTab === 'courses'
              ? 'font-semibold shadow-sm'
              : 'text-[var(--sq-text-muted)] hover:opacity-85'
          }`}
          style={
            subTab === 'courses'
              ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
              : undefined
          }
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span className="truncate">Dərslər (50 Bölüm)</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('warnings')}
          className={`min-h-[44px] px-3 text-xs font-medium rounded-xl transition-colors flex items-center justify-center gap-2 ${
            subTab === 'warnings'
              ? 'font-semibold shadow-sm'
              : 'text-[var(--sq-text-muted)] hover:opacity-85'
          }`}
          style={
            subTab === 'warnings'
              ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
              : undefined
          }
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span className="truncate">Nələrə Basmayın</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('videos')}
          className={`min-h-[44px] px-3 text-xs font-medium rounded-xl transition-colors flex items-center justify-center gap-2 ${
            subTab === 'videos'
              ? 'font-semibold shadow-sm'
              : 'text-[var(--sq-text-muted)] hover:opacity-85'
          }`}
          style={
            subTab === 'videos'
              ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
              : undefined
          }
        >
          <Video className="w-4 h-4 shrink-0" />
          <span className="truncate">Video Bölməsi</span>
        </button>
      </div>

      {/* 1. DƏRSLƏR VƏ 50 BÖLÜMLÜK TƏLİM SİSTEMİ */}
      {subTab === 'courses' && (
        <>
          {/* 1A: 6 Aldatma Növü üzrə Dərs Seçimi */}
          {!selectedCourse && (
            <div className="space-y-4">
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold">
                    Aldatma Növlərinə Görə İnteraktiv Dərslər
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                    Hər dərsdə asandan eksperta doğru çətinləşən 50 bölüm və hər bölümdə 10 test sualı var. Sonda bütün səhvlərinizi izahı ilə görəcəksiniz.
                  </p>
                </div>
                <div className="text-xs font-mono tabular-nums px-3.5 py-2 rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] shrink-0">
                  6 Dərs · 300 Bölüm · 3,000 Sual
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {ACADEMY_COURSES.map((course) => {
                  const Icon = getCourseIcon(course.id);
                  const completedCount = getCourseCompletedCount(course.id);
                  const pct = Math.round((completedCount / course.totalChapters) * 100);
                  const nextCh = getNextRecommendedChapter(course.id);

                  return (
                    <article
                      key={course.id}
                      className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 flex flex-col justify-between space-y-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: 'var(--sq-surface-alt)', color: 'var(--sq-accent)' }}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-medium text-[var(--sq-text-muted)]">
                            {course.accentLabel} · 50 Bölüm
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-semibold leading-snug">{course.title}</h3>
                          <p className="text-xs text-[var(--sq-text-muted)] mt-1.5 leading-relaxed">
                            {course.description}
                          </p>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--sq-text-muted)]">İrəliləyiş</span>
                            <span className="font-mono font-semibold tabular-nums">
                              {completedCount} / {course.totalChapters} bölüm ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--sq-surface-alt)] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: 'var(--sq-accent)',
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCourseId(course.id);
                            setActiveChapter(null);
                            setQuizFinished(false);
                            setDifficultyFilter('all');
                          }}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold hover:opacity-85 transition-opacity"
                        >
                          50 Bölümə Bax
                        </button>
                        <button
                          type="button"
                          onClick={() => startChapterQuiz(course.id, nextCh)}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
                          style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                        >
                          <span>{completedCount > 0 ? `Bölüm ${nextCh}` : 'Başla'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1B: Seçilən Dərsin 50 Bölümü */}
          {selectedCourse && activeChapter === null && (
            <div className="space-y-5">
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCourseId(null);
                      setActiveChapter(null);
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Bütün Dərslər</span>
                  </button>

                  <div className="text-xs font-mono tabular-nums px-3 py-1.5 rounded-lg bg-[var(--sq-surface-alt)] border border-[var(--sq-border)]">
                    Tamamlandı: {getCourseCompletedCount(selectedCourse.id)} / 50
                  </div>
                </div>

                <div>
                  <h2 className="text-lg sm:text-xl font-bold">{selectedCourse.title}</h2>
                  <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                    Bölüm 1-dən 50-yə doğru suallar ged-gedə çətinləşir. İstənilən bölümü seçib 10 suallıq testi işləyin (keçid: {PASSING_SCORE}/10).
                  </p>
                </div>

                {/* Çətinlik Səviyyəsi Filtri */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {(
                    [
                      { id: 'all', label: 'Hamısı (1–50)' },
                      { id: 'Asan', label: '1–10 · Asan' },
                      { id: 'Orta', label: '11–25 · Orta' },
                      { id: 'Çətin', label: '26–40 · Çətin' },
                      { id: 'Ekspert', label: '41–50 · Ekspert' },
                    ] as const
                  ).map((f) => {
                    const active = difficultyFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setDifficultyFilter(f.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                          active
                            ? 'border-transparent'
                            : 'border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)] hover:opacity-85'
                        }`}
                        style={
                          active
                            ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
                            : undefined
                        }
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {chapterNumbers.map((num) => {
                  const diff = getChapterDifficulty(num);
                  const record = progress[selectedCourse.id]?.[num];
                  const isRecommended = num === getNextRecommendedChapter(selectedCourse.id);

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => startChapterQuiz(selectedCourse.id, num)}
                      className={`text-left rounded-2xl border p-3.5 transition-all hover:opacity-90 flex flex-col justify-between min-h-[104px] ${
                        record?.completed
                          ? 'bg-emerald-500/5 border-emerald-500/40'
                          : isRecommended
                            ? 'bg-[var(--sq-surface)] border-[var(--sq-accent)] ring-1 ring-[var(--sq-accent)]/30'
                            : 'bg-[var(--sq-surface)] border-[var(--sq-border)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold font-mono tabular-nums">
                          Bölüm {num}
                        </span>
                        {record?.completed && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                      </div>

                      <div className="space-y-1.5 mt-2">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md ${getDifficultyBadgeClass(
                            diff
                          )}`}
                        >
                          {diff}
                        </span>
                        <div className="text-[11px] text-[var(--sq-text-muted)] font-mono tabular-nums">
                          {record
                            ? `Ən yaxşı: ${record.bestScore}/10`
                            : isRecommended
                              ? 'Növbəti tövsiyə'
                              : '10 sual'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 1C: Aktiv 10 Suallıq Test */}
          {selectedCourse && activeChapter !== null && !quizFinished && currentQuestion && (
            <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 max-w-3xl space-y-6">
              {/* Üst Başlıq */}
              <div className="space-y-3 pb-4 border-b border-[var(--sq-border)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveChapter(null)}
                    className="min-h-[38px] px-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-85"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>50 Bölümə Qayıt</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${getDifficultyBadgeClass(
                        getChapterDifficulty(activeChapter)
                      )}`}
                    >
                      Bölüm {activeChapter}/50 · {getChapterDifficulty(activeChapter)}
                    </span>
                    <span className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg bg-[var(--sq-surface-alt)] border border-[var(--sq-border)]">
                      Sual {questionIndex + 1} / {questions.length}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-[var(--sq-text-muted)]">{selectedCourse.title}</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {getChapterInfo(selectedCourse.id, activeChapter).focusText}
                  </div>
                </div>

                {/* 10 Sual İrəliləyiş Nöqtələri */}
                <div className="grid grid-cols-10 gap-1.5 pt-1">
                  {questions.map((_, idx) => {
                    const hasAns = answers[idx] !== undefined;
                    const isCurrent = idx === questionIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setQuestionIndex(idx)}
                        aria-label={`Sual ${idx + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          isCurrent
                            ? 'ring-2 ring-[var(--sq-accent)]/40'
                            : hasAns
                              ? 'opacity-90'
                              : 'bg-[var(--sq-surface-alt)]'
                        }`}
                        style={
                          isCurrent || hasAns
                            ? { backgroundColor: 'var(--sq-accent)' }
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </div>

              {/* Sual Mətni və Nümunə Bloku */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--sq-text-muted)]">
                    Mövzu: {currentQuestion.topicTag}
                  </span>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-md ${getDifficultyBadgeClass(
                      currentQuestion.difficulty
                    )}`}
                  >
                    {currentQuestion.difficulty}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-semibold leading-snug">
                  {currentQuestion.prompt}
                </h3>

                {currentQuestion.snippet && (
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5 text-xs sm:text-sm font-mono break-all leading-relaxed">
                    {currentQuestion.snippet}
                  </div>
                )}

                {/* 4 Cavab Variantı */}
                <div className="space-y-2.5 pt-1">
                  {currentQuestion.options.map((optionText, optIdx) => {
                    const isSelected = selectedOption === optIdx;
                    const letter = ['A', 'B', 'C', 'D'][optIdx];
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelectOption(optIdx)}
                        className={`w-full text-left rounded-xl border p-3.5 sm:p-4 transition-all flex items-start gap-3 ${
                          isSelected
                            ? 'border-[var(--sq-accent)] bg-[var(--sq-surface-alt)] ring-2 ring-[var(--sq-accent)]/25'
                            : 'border-[var(--sq-border)] bg-[var(--sq-surface)] hover:bg-[var(--sq-surface-alt)]'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected ? '' : 'bg-[var(--sq-surface-alt)] text-[var(--sq-text-muted)]'
                          }`}
                          style={
                            isSelected
                              ? { backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }
                              : undefined
                          }
                        >
                          {letter}
                        </span>
                        <span className="text-sm leading-relaxed">{optionText}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Alt Keçid Düymələri */}
              <div className="pt-3 border-t border-[var(--sq-border)] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={questionIndex === 0}
                  onClick={() => setQuestionIndex((prev) => Math.max(0, prev - 1))}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Əvvəlki</span>
                </button>

                <div className="text-xs text-[var(--sq-text-muted)] font-mono tabular-nums">
                  Cavablandı: {answeredCount} / {questions.length}
                </div>

                {questionIndex + 1 < questions.length ? (
                  <button
                    type="button"
                    disabled={selectedOption === undefined}
                    onClick={() => setQuestionIndex((prev) => prev + 1)}
                    className="min-h-[44px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                    style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                  >
                    <span>Növbəti Sual</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={answeredCount < questions.length}
                    onClick={handleFinishQuiz}
                    className="min-h-[44px] px-5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                    style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                  >
                    <span>Nəticəni Göstər</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 1D: Test Nəticəsi və Səhvlərin Detallı İcmalı */}
          {selectedCourse && activeChapter !== null && quizFinished && (
            <div className="space-y-6 max-w-3xl">
              {/* Nəticə Kartı */}
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--sq-border)]">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                        finalScore >= PASSING_SCORE
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {finalScore >= PASSING_SCORE ? (
                        <Award className="w-7 h-7" />
                      ) : (
                        <ShieldCheck className="w-7 h-7" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-medium text-[var(--sq-text-muted)]">
                        {selectedCourse.shortTitle} · Bölüm {activeChapter}/50 ({getChapterDifficulty(activeChapter)})
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold mt-0.5">
                        Nəticəniz: {finalScore} / {questions.length} Doğru ({finalScore * 10}%)
                      </h2>
                      <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                        {finalScore === 10
                          ? 'Mükəmməl! Bütün suallara 100% düzgün cavab verdiniz.'
                          : finalScore >= PASSING_SCORE
                            ? `Təbriklər! Bölüm ${activeChapter} uğurla tamamlandı. Aşağıda səhvlərinizi nəzərdən keçirə bilərsiniz.`
                            : `Keçid balı ${PASSING_SCORE}/10-dur. Aşağıdakı səhvlərinizi oxuyub bölümü yenidən sınayın.`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Qısa Statistika */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3">
                    <div className="text-xs text-emerald-700 dark:text-emerald-300">Doğru</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                      {finalScore}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3">
                    <div className="text-xs text-rose-700 dark:text-rose-300">Səhv</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">
                      {questions.length - finalScore}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3">
                    <div className="text-xs text-[var(--sq-text-muted)]">Status</div>
                    <div className="text-sm font-bold mt-1">
                      {finalScore >= PASSING_SCORE ? 'Keçdi' : 'Təkrar'}
                    </div>
                  </div>
                </div>

                {/* Əməliyyat Düymələri */}
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => startChapterQuiz(selectedCourse.id, activeChapter)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-85"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Bu Bölümü Yenidən İşlə</span>
                  </button>

                  {activeChapter < 50 && (
                    <button
                      type="button"
                      onClick={() => startChapterQuiz(selectedCourse.id, activeChapter + 1)}
                      className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 hover:opacity-95"
                      style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
                    >
                      <span>Növbəti Bölüm (Bölüm {activeChapter + 1})</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveChapter(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-85"
                  >
                    <span>50 Bölüm Siyahısı</span>
                  </button>
                </div>
              </div>

              {/* Səhvlərin və Bütün Sualların İcmalı */}
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold">
                    {reviewFilter === 'mistakes'
                      ? `Səhv Cavablarınız (${mistakeEntries.length})`
                      : `Bütün Sualların Təhlili (${allEntries.length})`}
                  </h3>

                  <div className="inline-flex p-1 rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)]">
                    <button
                      type="button"
                      onClick={() => setReviewFilter('mistakes')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        reviewFilter === 'mistakes'
                          ? 'bg-[var(--sq-surface)] shadow-sm'
                          : 'text-[var(--sq-text-muted)]'
                      }`}
                    >
                      Yalnız Səhvlər ({mistakeEntries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewFilter('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        reviewFilter === 'all'
                          ? 'bg-[var(--sq-surface)] shadow-sm'
                          : 'text-[var(--sq-text-muted)]'
                      }`}
                    >
                      Hamısı (10)
                    </button>
                  </div>
                </div>

                {reviewFilter === 'mistakes' && mistakeEntries.length === 0 ? (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-4 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Heç bir səhviniz yoxdur! İstəsəniz "Hamısı (10)" bölməsindən izahlara baxa bilərsiniz.</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(reviewFilter === 'mistakes' ? mistakeEntries : allEntries).map((entry) => {
                      const q = entry.question;
                      const chosenText =
                        entry.chosenIndex !== undefined ? q.options[entry.chosenIndex] : 'Seçilməyib';
                      const correctText = q.options[q.correctIndex];

                      return (
                        <article
                          key={q.id}
                          className={`rounded-2xl border p-4 space-y-3 ${
                            entry.isCorrect
                              ? 'border-emerald-500/30 bg-emerald-500/5'
                              : 'border-rose-500/35 bg-rose-500/5'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                              {entry.isCorrect ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                              )}
                              <span>
                                Sual {entry.index + 1} · {q.topicTag}
                              </span>
                            </span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${getDifficultyBadgeClass(
                                q.difficulty
                              )}`}
                            >
                              {q.difficulty}
                            </span>
                          </div>

                          <p className="text-sm font-medium leading-relaxed">{q.prompt}</p>

                          {q.snippet && (
                            <div className="rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] p-2.5 text-xs font-mono break-all">
                              {q.snippet}
                            </div>
                          )}

                          <div className="space-y-1.5 text-xs leading-relaxed">
                            {!entry.isCorrect && (
                              <div className="rounded-lg bg-rose-500/10 border border-rose-500/25 p-2.5 text-rose-800 dark:text-rose-200">
                                <strong>Sizin seçiminiz: </strong>
                                {chosenText}
                              </div>
                            )}
                            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 p-2.5 text-emerald-800 dark:text-emerald-200">
                              <strong>Doğru cavab: </strong>
                              {correctText}
                            </div>
                            <div className="rounded-lg bg-[var(--sq-surface)] border border-[var(--sq-border)] p-2.5 text-[var(--sq-text-muted)]">
                              <strong className="text-[var(--sq-text)]">İzah: </strong>
                              {q.explanation}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* 2. Nələrə Basmayın (Real Nümunələr) */}
      {subTab === 'warnings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SCAM_EXAMPLES.map((item) => (
            <article
              key={item.id}
              className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{item.channel}</span>
                  </span>
                  <span className="text-xs font-mono text-[var(--sq-text-muted)] truncate">
                    {item.sender}
                  </span>
                </div>

                <div className="rounded-xl bg-[var(--sq-surface-alt)] border border-[var(--sq-border)] p-3.5 text-sm leading-relaxed">
                  {item.message}
                </div>

                <div className="space-y-2 text-xs leading-relaxed">
                  <div>
                    <span className="font-semibold text-[var(--sq-text)]">Niyə basmaq olmaz: </span>
                    <span className="text-[var(--sq-text-muted)]">{item.whyDangerous}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Doğru addım:{' '}
                    </span>
                    <span className="text-[var(--sq-text-muted)]">{item.whatToDo}</span>
                  </div>
                </div>
              </div>

              {item.trapUrl && (
                <button
                  type="button"
                  onClick={() => onSendLinkToScanner(item.trapUrl!)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-xs font-semibold inline-flex items-center justify-center gap-2 hover:opacity-85 transition-opacity"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Bu Tələ Linkini Skanerdə Yoxla</span>
                </button>
              )}
            </article>
          ))}
        </div>
      )}

      {/* 3. Video Maarifləndirmə Bölməsi */}
      {subTab === 'videos' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5">
            <div>
              <h2 className="text-base font-semibold">Video Təlim və Təqdimat Yeri</h2>
              <p className="text-xs sm:text-sm text-[var(--sq-text-muted)] mt-1">
                Hazırladığınız maarifləndirici videoları MP4 faylı kimi və ya YouTube linki ilə birbaşa bura əlavə edin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddVideo((v) => !v)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 shrink-0"
              style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
            >
              <Plus className="w-4 h-4" />
              <span>{showAddVideo ? 'Formanı Bağla' : 'Video Əlavə Et'}</span>
            </button>
          </div>

          {showAddVideo && (
            <form
              onSubmit={handleAddVideo}
              className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] p-5 space-y-4 max-w-2xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="vid-title" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                    Video başlığı
                  </label>
                  <input
                    id="vid-title"
                    type="text"
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    placeholder="Məs: Saxta Bank SMS-lərini Necə Tanımalı?"
                    className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="vid-url" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                    YouTube və ya MP4 Video Linki
                  </label>
                  <input
                    id="vid-url"
                    type="url"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full h-11 px-3.5 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="vid-desc" className="block text-xs font-medium text-[var(--sq-text-muted)] mb-1.5">
                  Qısa izah
                </label>
                <textarea
                  id="vid-desc"
                  rows={2}
                  value={videoDesc}
                  onChange={(e) => setVideoDesc(e.target.value)}
                  placeholder="Bu videoda istifadəçilərə nə göstərilir..."
                  className="w-full p-3 rounded-xl border border-[var(--sq-border)] bg-[var(--sq-surface-alt)] text-sm focus:outline-none"
                />
              </div>

              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--sq-border)] bg-[var(--sq-surface-alt)] px-4 py-3 cursor-pointer text-xs font-medium hover:border-[var(--sq-accent)]">
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setLocalVideoFile(f);
                    setVideoError(null);
                  }}
                />
                <Upload className="w-4 h-4" style={{ color: 'var(--sq-accent)' }} />
                <span>
                  {localVideoFile
                    ? `Seçilmiş video: ${localVideoFile.name}`
                    : 'Və ya cihazdan hazır video faylı (MP4/WebM) seçin'}
                </span>
              </label>

              {videoError && <div className="text-xs text-rose-600 dark:text-rose-400">{videoError}</div>}

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--sq-accent)', color: 'var(--sq-accent-text)' }}
              >
                Videonu Bölməyə Yerləşdir
              </button>
            </form>
          )}

          {videos.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-dashed border-[var(--sq-border)] p-6 flex flex-col items-center justify-center text-center min-h-[240px]">
                <PlayCircle className="w-10 h-10 mb-3 opacity-80" style={{ color: 'var(--sq-accent)' }} />
                <h3 className="text-sm font-semibold">1-ci Video Slotu Hazırdır</h3>
                <p className="text-xs text-[var(--sq-text-muted)] mt-1.5 max-w-xs leading-relaxed">
                  Öz hazırladığınız təlim videosunu ("Nələrə basmayın", "AegisShield necə işləyir?") yuxarıdakı <strong>Video Əlavə Et</strong> düyməsi ilə bura yerləşdirə bilərsiniz.
                </p>
              </div>
              <div className="bg-[var(--sq-surface)] rounded-2xl border border-dashed border-[var(--sq-border)] p-6 flex flex-col items-center justify-center text-center min-h-[240px]">
                <PlayCircle className="w-10 h-10 mb-3 opacity-80" style={{ color: 'var(--sq-accent)' }} />
                <h3 className="text-sm font-semibold">2-ci Video Slotu Hazırdır</h3>
                <p className="text-xs text-[var(--sq-text-muted)] mt-1.5 max-w-xs leading-relaxed">
                  YouTube linki (həm adi video, həm Shorts) və ya birbaşa MP4 video faylı dəstəklənir.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {videos.map((vid) => (
                <article
                  key={vid.id}
                  className="bg-[var(--sq-surface)] rounded-2xl border border-[var(--sq-border)] overflow-hidden flex flex-col"
                >
                  <div className="aspect-video bg-black">
                    {vid.sourceType === 'youtube' ? (
                      <iframe
                        src={vid.sourceUrl}
                        title={vid.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video controls src={vid.sourceUrl} className="w-full h-full object-contain" />
                    )}
                  </div>
                  <div className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold">{vid.title}</h3>
                      <p className="text-xs text-[var(--sq-text-muted)] mt-1 leading-relaxed">
                        {vid.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteVideo(vid.id)}
                      aria-label="Videonu sil"
                      className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-[var(--sq-text-muted)] hover:text-rose-500 hover:bg-[var(--sq-surface-alt)] shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
