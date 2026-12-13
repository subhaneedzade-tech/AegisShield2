export type CourseId =
  | 'phishing'
  | 'vishing'
  | 'smishing'
  | 'malware'
  | 'social'
  | 'deepfake';

export type DifficultyLevel = 'Asan' | 'Orta' | 'Çətin' | 'Ekspert';

export type AcademyCourseMeta = {
  id: CourseId;
  title: string;
  shortTitle: string;
  description: string;
  totalChapters: number;
  questionsPerChapter: number;
  accentLabel: string;
};

export type AcademyQuestion = {
  id: string;
  difficulty: DifficultyLevel;
  topicTag: string;
  prompt: string;
  snippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type ChapterSummaryInfo = {
  chapterNumber: number;
  difficulty: DifficultyLevel;
  title: string;
  focusText: string;
};

export const ACADEMY_COURSES: AcademyCourseMeta[] = [
  {
    id: 'phishing',
    title: 'Fişinq və Saxta Linklərə Qarşı Müdafiə',
    shortTitle: 'Fişinq Linkləri',
    description:
      'Saxta bank saytları, bənzər domenlər, @ tələsi, Punycode və gizli yönləndirmələri ayırt etməyi öyrənin.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'Web & Link',
  },
  {
    id: 'vishing',
    title: 'Saxta Bank və OTP Zəngləri (Vishing)',
    shortTitle: 'Bank & OTP Zəngləri',
    description:
      'Özünü bank əməkdaşı, polis və ya təhlükəsizlik xidməti kimi təqdim edən fırıldaqçı zəngləri tanıyın.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'Telefon Zəngi',
  },
  {
    id: 'smishing',
    title: 'SMS, Kargo və Gömrük Tələləri',
    shortTitle: 'Kargo & SMS',
    description:
      'Saxta bağlama rüsumu, cərimə, kommunal borc və rəsmi qurum adından gələn SMS-ləri analiz edin.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'SMS & Mesaj',
  },
  {
    id: 'malware',
    title: 'Zərərli Fayl, .APK və İcazə Tələləri',
    shortTitle: 'APK & Fayl Virusları',
    description:
      'İkili uzantılar (.pdf.exe), riskli Android icazələri, makrolu sənədlər və PDF skript təhlükələrini tapın.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'Fayl & Tətbiq',
  },
  {
    id: 'social',
    title: 'Sosial Şəbəkə, Hədiyyə və İş Fırıldaqları',
    shortTitle: 'Sosial & Kripto',
    description:
      'WhatsApp səsvermə tələsi, saxta uduş, kripto piramida və uzaqdan iş elanı dələduzluğunu tanıyın.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'Sosial Şəbəkə',
  },
  {
    id: 'deepfake',
    title: 'AI Deepfake Səs və Psixoloji Təzyiq',
    shortTitle: 'AI Deepfake & Təzyiq',
    description:
      'Süni intellektlə klonlanmış yaxın qohum/rəhbər səsləri və təcili panika ssenarilərini ifşa edin.',
    totalChapters: 50,
    questionsPerChapter: 10,
    accentLabel: 'AI & Manipulyasiya',
  },
];

export function getChapterDifficulty(chapterNumber: number): DifficultyLevel {
  if (chapterNumber <= 10) return 'Asan';
  if (chapterNumber <= 25) return 'Orta';
  if (chapterNumber <= 40) return 'Çətin';
  return 'Ekspert';
}

export function getChapterInfo(courseId: CourseId, chapterNumber: number): ChapterSummaryInfo {
  const difficulty = getChapterDifficulty(chapterNumber);
  const tierLabels: Record<DifficultyLevel, string> = {
    Asan: 'Əsas Qaydalar və Açıq İşarələr',
    Orta: 'Oxşar Brendlər və Tələ Detalları',
    Çətin: 'Gizli Texniki Maskalanmalar',
    Ekspert: 'Hibrid Hücumlar və İncə Fərqlər',
  };
  const coursePrefix: Record<CourseId, string> = {
    phishing: 'Link Təhlili',
    vishing: 'Zəng Ssenarisi',
    smishing: 'SMS & Bildiriş',
    malware: 'Fayl & İcazə',
    social: 'Sosial Mühəndislik',
    deepfake: 'AI & Təzyiq Analizi',
  };
  return {
    chapterNumber,
    difficulty,
    title: `${coursePrefix[courseId]} — Bölüm ${chapterNumber}`,
    focusText: tierLabels[difficulty],
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type QuestionTemplate = {
  id: string;
  difficulty: DifficultyLevel;
  build: (rng: () => number, chapter: number) => Omit<AcademyQuestion, 'id' | 'difficulty' | 'options' | 'correctIndex'> & {
    correctOption: string;
    wrongOptions: [string, string, string];
  };
};

const FAKE_TLDS = ['.xyz', '.top', '.click', '.icu', '.buzz', '.work', '.tk'] as const;
const BANKS = [
  { name: 'Kapital Bank', official: 'kapitalbank.az', fake: 'kapita1-bank', phone: '196' },
  { name: 'ABB Bank', official: 'abb-bank.az', fake: 'abb-tesdiq', phone: '937' },
  { name: 'Unibank', official: 'unibank.az', fake: 'un1bank-az', phone: '117' },
  { name: 'Leobank', official: 'leobank.az', fake: 'le0bank-bonus', phone: '*777' },
  { name: 'Paşa Bank', official: 'pashabank.az', fake: 'pasha-kabinet', phone: '*9123' },
] as const;

const COURIERS = [
  { name: 'Azərpoçt', official: 'azerpost.az', fake: 'azerpost-gomruk' },
  { name: 'Trendyol Kargo', official: 'trendyol.com', fake: 'trendyol-kargo-az' },
  { name: 'DHL Çatdırılma', official: 'dhl.com', fake: 'dhl-baglama-az' },
  { name: '166 Kargo', official: '166.az', fake: 'kargo166-odeme' },
] as const;

const AMOUNTS = ['3.40 AZN', '4.80 AZN', '6.20 AZN', '2.90 AZN'] as const;
const BIG_AMOUNTS = ['640 AZN', '1,250 AZN', '890 AZN', '450 AZN'] as const;
const FOREIGN_NUMBERS = ['+44 7418 390211', '+371 2689 1402', '+48 512 884 190', '+372 5812 9044'] as const;

// ---------------------------------------------------------------------------
// 1. PHISHING (Fişinq və Saxta Linklər)
// ---------------------------------------------------------------------------
const PHISHING_TEMPLATES: QuestionTemplate[] = [
  // ASAN
  {
    id: 'ph-a1',
    difficulty: 'Asan',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      const tld = pickFrom(FAKE_TLDS, rng);
      return {
        topicTag: 'Domen Sonluğu',
        prompt: `${bank.name} adından gələn SMS-də aşağıdakı linkə basmağınız istənir. İlk baxışda əsas təhlükə nədir?`,
        snippet: `http://${bank.fake}${tld}/otp-tesdiq`,
        correctOption: `Rəsmi ".az" əvəzinə şübhəli "${tld}" domenindən və şifrələnməmiş HTTP bağlantısından istifadə edilib.`,
        wrongOptions: [
          'Linkin sonuna "/otp-tesdiq" yazıldığı üçün sistem avtomatik bloklanacaq.',
          'Sadəcə uzun olduğuna görə təhlükəlidir, domen adı əslində doğrudur.',
          'Mobil telefondan açanda bütün HTTP saytlar avtomatik HTTPS-ə çevrilir.',
        ],
        explanation: `Azərbaycan bankları yalnız rəsmi ".az" domenlərindən istifadə edir. "${tld}" kimi ucuz domenlər və "http://" bağlantısı klassik fişinq əlamətidir.`,
      };
    },
  },
  {
    id: 'ph-a2',
    difficulty: 'Asan',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Rəsmi Sayt Seçimi',
        prompt: `${bank.name} internet bankçılığına daxil olmaq üçün brauzerdə hansı ünvana güvənmək olar?`,
        snippet: `Axtarış nəticələrindən seçin (${bank.name})`,
        correctOption: `https://${bank.official}`,
        wrongOptions: [
          `http://${bank.fake}.xyz`,
          `https://${bank.official}.login-bonus.top`,
          `https://free-${bank.fake}.click`,
        ],
        explanation: `Yalnız dəqiq rəsmi domen ("${bank.official}") və HTTPS protokolu etibarlıdır. Sonuna əlavə söz və ya başqa domen əlavə edilən ünvanlar saxtadır.`,
      };
    },
  },
  {
    id: 'ph-a3',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Şəxsi Məlumat Tələbi',
      prompt: 'Açdığınız bir kampaniya səhifəsi sizdən kartın 16 rəqəmini, bitmə tarixini və arxasındakı 3 rəqəmli CVV kodunu istəyir. Bu nə deməkdir?',
      snippet: 'Form: [Kart nömrəsi] [Ay/İl] [CVV] -> "Hədiyyəni Al"',
      correctOption: 'Fişinq saytıdır — hədiyyə və ya pul göndərmək üçün heç vaxt CVV kodu tələb olunmur.',
      wrongOptions: [
        'Təhlükəsizlik təsdiqi üçün CVV yazmaq normaldır, pul yalnız onda köçür.',
        'Əgər səhifədə yaşıl rəng varsa, deməli rəsmi bank səhifəsidir.',
        'Yalnız kartda balans 0 AZN deyilsə təhlükəlidir.',
      ],
      explanation: 'Pul qəbul etmək üçün yalnız 16 rəqəmli kart nömrəsi kifayətdir. CVV və SMS OTP tələb edən hər bir səhifə kartdan pul çıxarmaq üçündür.',
    }),
  },
  {
    id: 'ph-a4',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Qısaldılmış Link',
      prompt: 'Tanımadığınız nömrədən "Bax gör sənin haqqında nə yazıblar" mesajı ilə bit.ly qısa linki gəlib. Ən doğru addım hansıdır?',
      snippet: 'https://bit.ly/3xK9mPz',
      correctOption: 'Linkə basmadan əvvəl kimdən gəldiyini dəqiqləşdirmək və ya link skanerində yoxlamaq.',
      wrongOptions: [
        'Qısa linklər kiçik olduğu üçün virus daşıya bilməz, rahat açmaq olar.',
        'İnkoqnito (Gizli) rejimdə açsanız heç bir zərəri olmaz.',
        'Linkə basıb içində nə olduğuna baxıb dərhal çıxmaq.',
      ],
      explanation: 'bit.ly, tinyurl və oxşar servislər əsl zərərli saytın adını gizlədir. Açmadan əvvəl AegisShield Link Skanı ilə yoxlamaq lazımdır.',
    }),
  },
  {
    id: 'ph-a5',
    difficulty: 'Asan',
    build: (rng) => {
      const courier = pickFrom(COURIERS, rng);
      return {
        topicTag: 'Rəsmi Portal Yoxlaması',
        prompt: `${courier.name} bağlamanızı izləmək üçün ən təhlükəsiz yol hansıdır?`,
        snippet: `Gələn SMS linki: http://${courier.fake}.top/izle`,
        correctOption: `SMS-dəki linkə basmamaq, ${courier.official} rəsmi saytını və ya rəsmi tətbiqi özünüz açmaq.`,
        wrongOptions: [
          'SMS-dəki linkə basıb yalnız telefon nömrənizi yazmaq.',
          'Linki kopyalayıb başqa brauzerdə açmaq.',
          'Sayt açılan kimi "İcazə ver" düyməsini basmaq.',
        ],
        explanation: 'Şübhəli bildirişlərdə heç vaxt mesajdakı linkə basmayın — şirkətin rəsmi tətbiqinə və ya rəsmi ünvanına birbaşa özünüz daxil olun.',
      };
    },
  },
  // ORTA
  {
    id: 'ph-o1',
    difficulty: 'Orta',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Hərf Bənzətməsi (Typosquatting)',
        prompt: 'Aşağıdakı ünvanı diqqətlə oxuyun. Niyə bu link təhlükəlidir?',
        snippet: `https://${bank.fake}.az/giris`,
        correctOption: 'Brendin adında hərf/rəqəm dəyişikliyi və ya əlavə söz istifadə edən saxta təqlid domenidir.',
        wrongOptions: [
          'HTTPS olduğu üçün tamamilə rəsmi saytdır, sadəcə yeni filial ünvanıdır.',
          '".az" ilə bitən bütün saytlar dövlət tərəfindən qorunduğu üçün təhlükəsizdir.',
          'Yalnız "/giris" bölməsi təhlükəlidir, ana səhifəsi etibarlıdır.',
        ],
        explanation: `Fırıldaqçılar "l" əvəzinə "1", "o" əvəzinə "0" və ya "${bank.fake}" kimi oxşar adlar alaraq rəsmi ${bank.official} saytını təqlid edirlər.`,
      };
    },
  },
  {
    id: 'ph-o2',
    difficulty: 'Orta',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Açıq Yönləndirmə',
        prompt: 'Bu linkə baxdıqda hansı məqam şübhəli görünməlidir?',
        snippet: `https://google.com/url?q=http://${bank.fake}.click/login`,
        correctOption: 'Əvvəlində google.com görünsə də, istifadəçini əslində saxta ".click" saytına yönləndirir.',
        wrongOptions: [
          'Google.com olduğu üçün açılacaq səhifə də Google-a məxsusdur.',
          'Bu link yalnız kompüterdə işləyir, telefonda zərərsizdir.',
          '"?q=" parametri linki avtomatik şifrələyir.',
        ],
        explanation: 'Açıq yönləndirmə (open redirect) üsulu ilə etibarlı saytın arxasında saxta fişinq ünvanı gizlədilir. Həmişə "?q=" və ya "redirect=" hissəsinə baxın.',
      };
    },
  },
  {
    id: 'ph-o3',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'HTTPS Yanılgısı',
      prompt: 'Brauzerdə saytın yanında kilid işarəsi (HTTPS) görünməsi nə deməkdir?',
      snippet: 'https://bonus-kart-azerbaycan.xyz (Kilid işarəsi aktivdir)',
      correctOption: 'Sadəcə bağlantının şifrələndiyini göstərir; saytın rəsmi və ya etibarlı olduğunu SÜBUT ETMİR.',
      wrongOptions: [
        'Kilid işarəsi varsa, deməli sayt 100% təhlükəsizdir və bank tərəfindən təsdiqlənib.',
        'Fırıldaqçılar heç vaxt HTTPS sertifikatı ala bilmirlər.',
        'HTTPS saytlar heç vaxt kart məlumatı oğurlaya bilməz.',
      ],
      explanation: 'Günümüzdə fırıldaq saytlarının əksəriyyəti pulsuz SSL (HTTPS) sertifikatı alır. Kilid işarəsi saytın doğruluğunu deyil, yalnız trafik şifrəsini göstərir.',
    }),
  },
  {
    id: 'ph-o4',
    difficulty: 'Orta',
    build: (rng) => {
      const courier = pickFrom(COURIERS, rng);
      const amt = pickFrom(AMOUNTS, rng);
      return {
        topicTag: 'Saxta Ödəniş Səhifəsi',
        prompt: `E-poçtla "${courier.name}: ${amt} ödəniş tamamlanmayıb" bildirişi gəlib. Linkə basmadan bunu necə yoxlamalısınız?`,
        snippet: `Göndərən: support@mail-${courier.fake}.com`,
        correctOption: 'Göndərənin e-poçt domenini rəsmi domenlə müqayisə etmək və rəsmi tətbiqdən yoxlamaq.',
        wrongOptions: [
          'E-poçtun içində "support@" yazılıbsa rəsmi dəstək xidmətidir.',
          `${amt} kiçik məbləğ olduğu üçün ödəyib yoxlamaq daha rahatdır.`,
          'E-poçtdakı "Unsubscribe" linkinə basıb çıxmaq.',
        ],
        explanation: 'Kiçik məbləğli (3-5 AZN) ödəniş tələləri kart məlumatınızı və 3D Secure kodunuzu ələ keçirib hesabınızdan böyük məbləğ çıxarmaq üçündür.',
      };
    },
  },
  {
    id: 'ph-o5',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Rəsmi Dövlət Domeni',
      prompt: 'Azərbaycanda dövlət elektron xidmətləri (myGov, ASAN, Vergi) üçün hansı domen strukturu rəsmidir?',
      snippet: 'asan.gov.az vs asan-xidmet-portal.com',
      correctOption: 'Yalnız ".gov.az" ilə bitən rəsmi dövlət domenləri (məs: mygov.az, asan.gov.az).',
      wrongOptions: [
        'İçində "asan" və ya "gov" sözü keçən bütün ".com" saytları.',
        '".gov-az.net" kimi tire ilə ayrılmış domenlər.',
        'Telegram kanallarında paylaşılan birbaşa IP ünvanları.',
      ],
      explanation: 'Dövlət portalları ".gov.az" və rəsmi təsdiqlənmiş ".az" domenlərində yerləşir. "asan-portal.com" kimi kənar domenlər saxtadır.',
    }),
  },
  // ÇƏTİN
  {
    id: 'ph-c1',
    difficulty: 'Çətin',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Subdomen Maskalanması',
        prompt: 'Bu linkdə brauzer əslində HANSI əsas domenə qoşulur?',
        snippet: `https://${bank.official}.tehlukesizlik-yoxlama.com/auth`,
        correctOption: `"tehlukesizlik-yoxlama.com" domeninə — "${bank.official}" sadəcə aldadıcı alt-domendir.`,
        wrongOptions: [
          `"${bank.official}" domeninə, çünki ilk sırada o yazılıb.`,
          'İki domen birləşdiyi üçün birgə bank portalına.',
          '".com" sonluğu təhlükəsizlik sertifikatını bildirir.',
        ],
        explanation: 'URL-də əsas domen həmişə birinci "/" işarəsindən əvvəlki son iki hissədir (tehlukesizlik-yoxlama.com). Fırıldaqçılar əvvələ rəsmi adı subdomen kimi yazırlar.',
      };
    },
  },
  {
    id: 'ph-c2',
    difficulty: 'Çətin',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: '@ İşarəsi Tələsi',
        prompt: 'Aşağıdakı URL strukturu brauzeri əslində hara aparır?',
        snippet: `https://${bank.official}@91.203.44.18/panel`,
        correctOption: 'Birbaşa "91.203.44.18" IP ünvanına — "@" işarəsindən əvvəlki hissə istifadəçi adı kimi rədd edilir.',
        wrongOptions: [
          `"${bank.official}" saytının e-poçt bölməsinə.`,
          'Bankın təhlükəsiz şifrələnmiş serverinə.',
          '"@" işarəsi iki saytı eyni anda açır.',
        ],
        explanation: 'URL standartında "user@host" formatı istifadə olunur. Fırıldaqçılar "@"-dan əvvəl rəsmi bank adını yazaraq əsl hədəfi (IP və ya saxta domen) gizlədirlər.',
      };
    },
  },
  {
    id: 'ph-c3',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Punycode (Homograph) Hücumu',
      prompt: 'Linki kopyaladıqda ünvan çubuğunda "xn--" ilə başlayan qəribə kod görünürsə, bu nəyə işarədir?',
      snippet: 'https://xn--kptlbank-5za.az/login',
      correctOption: 'Latın hərflərinə oxşayan başqa əlifba simvolları (məs. Kiril "а", "е") ilə saxta domen yaradılıb.',
      wrongOptions: [
        'Mobil brauzerin sürətləndirmə (AMP) rejimidir.',
        'Bankın yeni şifrələmə protokoludur.',
        'Yalnız Safari brauzerində görünən normal texniki prefiksdir.',
      ],
      explanation: 'Homograph hücumunda görünüşcə eyni, kodca fərqli Unicode hərflər işlədilir. Təhlükəsizlik sistemləri bunu "xn--" (Punycode) kimi üzə çıxarır.',
    }),
  },
  {
    id: 'ph-c4',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'QR Kod (Quishing) Təhlükəsi',
      prompt: 'Avtoparkinq ödəniş aparatının üzərinə sonradan yapışdırılmış QR stiker görürsünüz. Skan edəndə hansı risk var?',
      snippet: 'QR Hədəf: https://park-pay-az.top/card',
      correctOption: 'Fırıldaqçılar orijinal QR kodun üstünə saxta fişinq QR stikeri yapışdıraraq kart məlumatını oğurlaya bilər.',
      wrongOptions: [
        'QR kodlar yalnız rəsmi şirkətlər tərəfindən yaradıla bildiyi üçün təhlükəsizdir.',
        'Telefon kamerası zərərli QR kodu avtomatik silir.',
        'QR koddan açılan səhifələr telefonun yaddaşında saxlanılmır deyə risk yoxdur.',
      ],
      explanation: '"Quishing" hücumunda fiziki QR stikerlər saxta ödəniş linkinə yönləndirilir. QR açmamışdan əvvəl görünən URL domenini yoxlayın.',
    }),
  },
  {
    id: 'ph-c5',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'İki Faktorlu Keçid (AiTM)',
      prompt: 'Saxta bank səhifəsi sizdən həm şifrəni, həm də telefonunuza gələn OTP kodu istəyir və ikisini də qəbul edir. Arxa planda nə baş verir?',
      snippet: 'Reverse-Proxy Fişinq: İstifadəçi <-> Saxta Sayt <-> Real Bank',
      correctOption: 'Fırıldaqçı "ortadakı adam" kimi OTP kodunu anında real banka ötürüb aktiv sessiya (cookie) oğurlayır.',
      wrongOptions: [
        'OTP qəbul edildisə, deməli sayt əslində rəsmi imiş.',
        'Bank OTP-ni verdiyi üçün heç bir pul çıxarıla bilməz.',
        'Saxta saytlar SMS OTP kodunu real vaxtda yoxlaya bilməz.',
      ],
      explanation: 'Müasir AiTM (Adversary-in-the-Middle) fişinq saytları canlı olaraq sizin OTP kodunuzu real sayta daxil edib sessiyanı ələ keçirir.',
    }),
  },
  // EKSPERT
  {
    id: 'ph-e1',
    difficulty: 'Ekspert',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Yeni Domen + Aktiv SSL',
        prompt: `AegisShield Link Skanı bir sayt üçün "Aktiv HTTPS (Let's Encrypt)" amma "Domen yaşı: 3 gün" və "Brend sözü uyğunsuzluğu" göstərir. Qərarınız nə olmalıdır?`,
        snippet: `https://${bank.fake}-2026.com · SSL: Aktiv · Yaş: 3 gün`,
        correctOption: 'Yüksək riskli fişinq saytıdır — aktiv SSL olması onun 3 günlük saxta kampaniya saytı olmasını dəyişmir.',
        wrongOptions: [
          'SSL sertifikatı aktiv olduğu üçün etibarlıdır.',
          'Yeni açılan bütün rəsmi bank kampaniyaları 3 günlük domenlərdən istifadə edir.',
          'Yalnız 30 gündən köhnə saytlar virus yaya bilər.',
        ],
        explanation: 'Ekspert yoxlamasında təkcə HTTPS kilidinə baxılmır. Domenin yeni olması (<30 gün) və rəsmi olmayan domendə brend adı daşıması güclü fişinq sübutudur.',
      };
    },
  },
  {
    id: 'ph-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'OAuth İcazə Fişinqi',
      prompt: 'Bir sayt parol istəmir, sadəcə "Google / Microsoft ilə davam et" pəncərəsi açıb hesabınızdakı bütün məktubları oxumaq və göndərmək icazəsi istəyir.',
      snippet: 'Tətbiq tələbi: "Read, compose, send and permanently delete all your email"',
      correctOption: 'OAuth Fişinqidir — parolunuzu bilmədən belə icazəni təsdiqləsəniz, bütün e-poçtlarınıza tam giriş qazanacaq.',
      wrongOptions: [
        'Parol yazmadığınız üçün hesabınız tamamilə təhlükəsizdir.',
        'Google loqosu görünürsə, həmin sayt Google-un özünə məxsusdur.',
        'İcazə versəniz belə 1 saat sonra avtomatik ləğv olunur.',
      ],
      explanation: 'Təhlükəli OAuth tətbiqləri parol oğurlamadan tokendən istifadə edərək hesabınızı idarə edir. İcazə ekranındakı səlahiyyətləri həmişə oxuyun.',
    }),
  },
  {
    id: 'ph-e3',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Tərk Edilmiş Subdomen / Səhv Qayda',
      prompt: 'Tanınmış xəbər saytının köhnə "promo.xeber-numune.az" alt-domeni fırıldaqçıların əlinə keçib ("Subdomain Takeover") və orada kripto tələsi yerləşdirilib. Bunu necə ayırt etməli?',
      snippet: 'https://promo.xeber-numune.az -> "Təcili kripto depoziti yatır"',
      correctOption: 'Əsas domen tanınsa da, məzmun qurumun rəsmi xəttinə ziddirsə (qazanc/OTP tələbi) etibar etməmək və əsas saytdan yoxlamaq.',
      wrongOptions: [
        'Əsas domen tanınmış olduğu üçün oradakı hər yatırım təklifi dövlət zəmanətlidir.',
        'Subdomenlər əsas saytla eyni təhlükəsizlik komandası tərəfindən idarə olunmur deyə mümkün deyil.',
        'Sadəcə reklam bloklayıcı qoşmaq kifayətdir.',
      ],
      explanation: 'Bəzən istifadəsiz qalmış köhnə subdomenlər ələ keçirilir. Domen adına baxmaqla kifayətlənməyib məzmunun məntiqini və rəsmi elanları yoxlayın.',
    }),
  },
  {
    id: 'ph-e4',
    difficulty: 'Ekspert',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Doğru vs Saxta Müqayisəsi',
        prompt: 'Aşağıdakı 4 linkdən YALNIZ BİRİ həqiqətən təhlükəsiz və rəsmi ünvandır. Hansını seçərdiniz?',
        snippet: 'Diqqətlə simvol-simvol yoxlayın',
        correctOption: `https://${bank.official}/az/fərdi-müştərilər`,
        wrongOptions: [
          `https://${bank.official}.az-portal.com/az`,
          `https://${bank.official}@login-secure.top`,
          `http://${bank.official.replace('a', 'а')}/login`,
        ],
        explanation: `Yalnız "${bank.official}/..." rəsmi domendir. Digərləri subdomen hiyləsi, "@" yönləndirməsi və Kiril "а" hərfi ilə maskalanmış saxta ünvanlardır.`,
      };
    },
  },
];

// ---------------------------------------------------------------------------
// 2. VISHING (Saxta Bank və OTP Zəngləri)
// ---------------------------------------------------------------------------
const VISHING_TEMPLATES: QuestionTemplate[] = [
  // ASAN
  {
    id: 'vi-a1',
    difficulty: 'Asan',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      const amt = pickFrom(BIG_AMOUNTS, rng);
      return {
        topicTag: 'OTP Kod Tələbi',
        prompt: `Zəng edən şəxs özünü ${bank.name} təhlükəsizlik xidməti kimi təqdim edib deyir: "Kartınızdan ${amt} çıxılır, ləğv etmək üçün indi gələn 6 rəqəmli SMS kodunu deyin." Doğru cavab nədir?`,
        snippet: `Zəng: ${pickFrom(FOREIGN_NUMBERS, rng)} -> "Təcili SMS kodunu oxuyun!"`,
        correctOption: 'Dərhal danışığı kəsmək — əsl bank əməkdaşı əməliyyatı ləğv etmək üçün heç vaxt SMS OTP kodu istəmir.',
        wrongOptions: [
          'Pul çıxılmasın deyə 6 rəqəmli kodu tez söyləmək.',
          'Yalnız son 3 rəqəmini demək, hamısını deməmək.',
          'Zəng edəndən öz adını soruşub sonra kodu vermək.',
        ],
        explanation: 'SMS OTP kodu əməliyyatı ləğv etmək üçün deyil, pul çıxarışını TƏSDİQLƏMƏK üçündür. Onu verdiyiniz an pul kartdan çıxılır.',
      };
    },
  },
  {
    id: 'vi-a2',
    difficulty: 'Asan',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Rəsmi Əlaqə Yoxlaması',
        prompt: `Zəngdə ${bank.name} adından zəng gəldiyini deyib təcili məlumat istəyirlər. Bunu 100% necə dəqiqləşdirmək olar?`,
        snippet: `Rəsmi qaynar xətt: ${bank.phone}`,
        correctOption: `Zəngi söndürüb kartın arxasında yazılan rəsmi ${bank.phone} nömrəsinə özünüz zəng etmək.`,
        wrongOptions: [
          'Zəng edən şəxsdən "Doğrudan bankdansınız?" deyə soruşmaq.',
          'Eyni nömrəyə WhatsApp-da yazıb profil şəklinə baxmaq.',
          'Səsi ciddidirsə və arxada ofis səsi varsa inanmaq.',
        ],
        explanation: 'Heç vaxt sizə gələn zəngin içində təsdiq axtarmayın. Dəstəyi qoyub bankın rəsmi qaynar xəttinə özünüz zəng edin.',
      };
    },
  },
  {
    id: 'vi-a3',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Uzaqdan İdarəetmə Tətbiqi',
      prompt: 'Zəng edən "təhlükəsizlik mütəxəssisi" probleminizi həll etmək üçün telefonunuza AnyDesk və ya TeamViewer yükləməyinizi istəyir. Niyə olmaz?',
      snippet: '"Play Store-dan AnyDesk yükləyin, ekran kodunu deyin ki, virusu təmizləyək."',
      correctOption: 'Bu proqramlar telefonunuzun ekranını və bank tətbiqlərini tamamilə qarşı tərəfin nəzarətinə verir.',
      wrongOptions: [
        'Yalnız internet trafikini çox işlətdiyi üçün məsləhət deyil.',
        'Play Store-da olduğu üçün bank əməkdaşlarının rəsmi alətidir.',
        'Şifrələri gizlətdiyiniz müddətcə problem yoxdur.',
      ],
      explanation: 'AnyDesk, TeamViewer və RustDesk kimi ekran paylaşma proqramları ilə fırıldaqçı telefonunuzdan sizin yerinizə bank köçürmələri edir.',
    }),
  },
  {
    id: 'vi-a4',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Psixoloji Tələsdirmə',
      prompt: '"Cəmi 2 dəqiqə vaxtınız var, yoxsa hesabınız dondurulacaq və cərimə yazılacaq!" ifadəsi hansı taktikadır?',
      snippet: '"Heç kimə deməyin, xətdən ayrılmayın!"',
      correctOption: 'Fırıldaqçıların sizi düşünüb yoxlamağa imkan verməmək üçün qurduğu süni panika və təzyiq taktikasıdır.',
      wrongOptions: [
        'Bankların sürətli xidmət standartıdır.',
        'Mərkəzi Bankın yeni qanuni proseduru belədir.',
        'Yalnız gecə saatlarında tətbiq olunan qayda.',
      ],
      explanation: 'Qanuni bank və dövlət qurumları sizi 2 dəqiqə içində qərar verməyə məcbur etmir və yaxınlarınızla məsləhətləşməyi qadağan etmir.',
    }),
  },
  // ORTA
  {
    id: 'vi-o1',
    difficulty: 'Orta',
    build: (rng) => {
      const num = pickFrom(FOREIGN_NUMBERS, rng);
      return {
        topicTag: 'WhatsApp Loqolu Zəng',
        prompt: `WhatsApp-da profil şəklinə bank və ya polis loqosu qoymuş ${num} nömrəsindən zəng gəlir. Nəyə diqqət etməlisiniz?`,
        snippet: `WhatsApp Zəng · Profil: "Təhlükəsizlik Departamenti" · ${num}`,
        correctOption: 'Rəsmi banklar və polis heç vaxt WhatsApp üzərindən zəng edib istintaq və ya kart əməliyyatı aparmır.',
        wrongOptions: [
          'Profil şəkli rəsmi loqodursa deməli təsdiqlənmiş biznes hesabıdır.',
          'Xarici nömrə olması beynəlxalq şöbədən zəng edildiyini göstərir.',
          'WhatsApp zəngləri şifrəli olduğu üçün fırıldaqçı zəng edə bilməz.',
        ],
        explanation: 'İstənilən şəxs WhatsApp profilinə bank və ya polis loqosu qoya bilər. Rəsmi qurumlar belə zəngləri adi telefon/rəsmi qaynar xətlə edir.',
      };
    },
  },
  {
    id: 'vi-o2',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Təhlükəsiz Hesab Yalanı',
      prompt: 'Zəng edən deyir: "Bank işçiləri arasından sızıntı var, pulunuzu qorumaq üçün vəsaiti dövlətin təhlükəsiz ehtiyat kartına köçürün." Bu nədir?',
      snippet: '"Polis nəzarəti altındayıq, heç bir bank filialına getməyin, pulu bu karta atın."',
      correctOption: 'Ən təhlükəli vishing ssenarilərindən biridir — "ehtiyat hesab" deyə bir şey yoxdur, pul birbaşa dələduza gedir.',
      wrongOptions: [
        'Həqiqətən bank daxilində sızıntı olanda belə edilir.',
        'Əgər zəng edən şəxs sizin tam adınızı və doğum tarixinizi bilirsə, deməli doğrudur.',
        'Pulu yarısını göndərib yoxlamaq olar.',
      ],
      explanation: 'Dələduzlar bəzən sızmış baza məlumatlarından adınızı bilə bilirlər. Lakin heç bir dövlət və ya bank pulunuzu "ehtiyat karta" köçürməyi tələb etmir.',
    }),
  },
  {
    id: 'vi-o3',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Sim-kart / E-SIM Tələsi',
      prompt: 'Mobil operator adından zəng edib "Tarifiniz bitir, uzatmaq üçün telefonunuza gələn kodu deyin" deyirlər. Kodu versəniz nə baş verər?',
      snippet: '"Nömrəniz 1 saata bağlanacaq, *# və ya SMS təsdiq kodunu oxuyun."',
      correctOption: 'Dələduz sizin adınıza e-SIM aktivləşdirib və ya şəxsi kabinetə girib bütün bank SMS-lərinizi ələ keçirə bilər.',
      wrongOptions: [
        'Sadəcə balansınızdan 2 AZN çıxılar.',
        'Operator zənglərində kod demək normaldır.',
        'Telefonun şəbəkəsi güclənər.',
      ],
      explanation: 'Operator hesabına gələn təsdiq kodu ilə nömrənin yönləndirilməsi (call/SMS forwarding) və ya e-SIM köçürülməsi edilə bilər.',
    }),
  },
  {
    id: 'vi-o4',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Normal Zəngi Ayırt Etmək',
      prompt: 'Kuryer sizə zəng edib "Sifarişiniz binanın qarşısındadır, 3 dəqiqəyə düşə bilərsiniz?" deyir və heç bir kod, link və ya ödəniş istəmir. Bu zəng necə qiymətləndirilir?',
      snippet: '+994 55 XXX XX XX · "Sifarişi aşağıda təhvil alarsınız."',
      correctOption: 'Təhlükəsiz normal zəngdir — gizli kod, təzyiq və ya maliyyə tələbi yoxdur.',
      wrongOptions: [
        'Bütün naməlum nömrələrdən gələn zənglər avtomatik virusdur.',
        'Kuryer zəngi olduğu üçün dərhal telefonunuzu söndürməlisiniz.',
        'Şəxsiyyət vəsiqəsinin PİN kodunu zəngdə demək lazımdır.',
      ],
      explanation: 'Hər naməlum zəng fırıldaq deyil. Əsas meyar: qarşı tərəf sizdən OTP, CVV, şifrə, linkə basmaq və ya tələsik pul köçürmək istəyirmi?',
    }),
  },
  // ÇƏTİN
  {
    id: 'vi-c1',
    difficulty: 'Çətin',
    build: (rng) => {
      const bank = pickFrom(BANKS, rng);
      return {
        topicTag: 'Nömrə Saxtalaşdırma (Caller ID Spoofing)',
        prompt: `Telefon ekranında zəng edənin nömrəsi eynilə ${bank.name}-ın rəsmi nömrəsi (${bank.phone}) kimi görünür, amma danışan sizdən tətbiq şifrənizi və SMS kodu tələb edir. Bu mümkündürmü?`,
        snippet: `Ekranda görünən nömrə: ${bank.phone} · Tələb: "Tətbiq PİN və SMS kodunu deyin"`,
        correctOption: 'Bəli! VoIP texnologiyası ilə ekranda görünən nömrə saxtalaşdırıla bilər (Caller ID Spoofing). Kod istəyən hər kəs fırıldaqçıdır.',
        wrongOptions: [
          'Xeyr, ekranda rəsmi nömrə görünürsə texniki olaraq saxtalaşdırmaq mümkün deyil.',
          'Rəsmi nömrədirsə şifrəni demək olar, təhlükəsizdir.',
          'Yalnız telefon Android olduqda nömrə saxtalaşır.',
        ],
        explanation: 'Caller ID Spoofing zamanı dələduzlar xüsusi VoIP xətləri ilə ekranınızda rəsmi nömrəni göstərə bilirlər. Qayda dəyişmir: dəstəyi qoyub özünüz geri zəng edin.',
      };
    },
  },
  {
    id: 'vi-c2',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Kredit Tələsi (İkili Zəng)',
      prompt: 'Əvvəl "polis" zəng edib hesabınıza hücum olduğunu deyir, 5 dəqiqə sonra "bank təhlükəsizlik" zəng edib adınıza saxta kredit çıxarılmaması üçün SİZİN özünüzün kredit götürüb başqa hesaba köçürmənizi istəyir.',
      snippet: '"Fırıldaqçılar kredit limitinizi doldurmasın deyə tez özünüz kredit götürüb təhlükəsiz hesaba atın."',
      correctOption: 'Bu klassik ikili (polis + bank) psixoloji mühasirə fırıldağıdır; götürdüyünüz kredit sizin adınıza borc qalacaq.',
      wrongOptions: [
        'İki fərqli qurum zəng etdiyi üçün vəziyyət həqiqətən ciddidir.',
        'Kredit limitini sıfırlamaq üçün banklar bu üsulu tətbiq edir.',
        'Pulu götürüb nağdlaşdırmasanız borc sayılmır.',
      ],
      explanation: 'Dələduzlar qurbanı təcrid etmək üçün ardıcıl "polis" və "bank" rollarını oynayırlar. Heç vaxt başqasının göstərişi ilə kredit götürüb köçürməyin.',
    }),
  },
  {
    id: 'vi-c3',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Səs Yazısı İzləri',
      prompt: 'AegisShield Səs Analizi bir zəngdə "Aşağı səs aydınlığı, arxa plan call-center səs-küyü, yüksək təzyiq və mətn oxuma tərəddüdü" aşkarlayır. Bu nəyi göstərir?',
      snippet: 'Metrik: Təzyiq = Güclü · Tərəddüd = Yüksək · Fon = Call-center səs-küyü',
      correctOption: 'Ssenari üzrə işləyən mütəşəkkil fırıldaq mərkəzindən (scam call-center) gələn zəng ehtimalı çox yüksəkdir.',
      wrongOptions: [
        'Sadəcə mobil şəbəkə zəif olduğu üçün belə çıxıb.',
        'Təbii insan səsi olduğu üçün təhlükə yoxdur.',
        'Call-center səsi yalnız rəsmi dövlət idarələrində olur.',
      ],
      explanation: 'Fırıldaq mərkəzlərində çoxlu operator eyni otaqdan ssenari oxuduğu üçün arxa fon səsi, süni təzyiq və qəribə tərəddüdlər müşahidə olunur.',
    }),
  },
  // EKSPERT
  {
    id: 'vi-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Kross-Kanal Təsdiqləmə',
      prompt: 'Sizə zəng edən şəxs özünü bank rəhbərliyindən təqdim edir, hətta telefonunuza HƏQİQİ bankdan SMS OTP gəlir ("Əməliyyatı təsdiqləmək üçün kod: 482910"). Şəxs deyir: "Baxın, sizə rəsmi bankdan SMS göndərdik ki, inanasınız — indi kodu deyin." Həqiqət nədir?',
      snippet: 'Rəsmi Bank SMS-i: "Kartdan 900 AZN köçürmə təsdiq kodu: 482910. Heç kimlə paylaşmayın."',
      correctOption: 'Fırıldaqçı sizin məlumatlarınızla özü ödəniş başladıb, rəsmi SMS-i isə "güvən sübutu" kimi istifadə edərək kodu sizdən qoparmaq istəyir.',
      wrongOptions: [
        'SMS həqiqi bank nömrəsindən gəlibsə, deməli zəng edən də bank işçisidir.',
        'Kodu oxumayıb sadəcə SMS-in skrinşotunu atsanız təhlükəsizdir.',
        'Rəsmi bank SMS-i yalnız zəng edənlə əlaqəli olduqda gəlir.',
      ],
      explanation: 'Fırıldaqçıların ən hiyləgər fəndlərindən biri budur: real bankdan gələn OTP SMS-ni "baxın, sistemimizdən gəldi" deyib qurbana oxutdurmaq.',
    }),
  },
  {
    id: 'vi-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Səssiz Zəng + Geri Zəng Tələsi',
      prompt: 'Xarici naməlum ölkə kodundan (+881 / +243) 1 saniyəlik zəng gəlib kəsilir ("Wangiri" tələsi). Geri zəng etsəniz nə baş verə bilər?',
      snippet: 'Buraxılmış zəng: +243 81 XXX XXXX (1 saniyə)',
      correctOption: 'Yüksək tarifli ödənişli xəttə bağlanıb mobil balansınızdan böyük məbləğ silinə bilər.',
      wrongOptions: [
        'Sadəcə səhv düşüblər, geri zəng edib soruşmaq nəzakət qaydasıdır.',
        'Geri zəng edəndə yalnız qarşı tərəf pul ödəyir.',
        'Azərbaycandan xaricə zənglər həmişə pulsuzdur.',
      ],
      explanation: 'Wangiri fırıldağında məqsəd maraq oyadıb sizi bahalı premium nömrəyə geri zəng etdirmək və xətdə saxlayaraq balansınızı boşaltmaqdır.',
    }),
  },
  {
    id: 'vi-e3',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'NFC / Kart Təmas Tələsi',
      prompt: 'Zəngdə "kartınızı yeniləmək üçün telefona xüsusi tətbiq yükləyib bank kartınızı telefonun arxasına (NFC) yaxınlaşdırın" deyilir. Bu hansı hücumdur?',
      snippet: '"Tətbiqi açın və plastik kartınızı telefonun arxasına tutun ki, çip təmizlənsin."',
      correctOption: 'NFC Relay hücumu — kart məlumatlarınızı real vaxtda fırıldaqçının POS terminalına / bankomatına ötürür.',
      wrongOptions: [
        'Kartın çipini uzaqdan yeniləmək üçün müasir bank üsuludur.',
        'NFC yalnız metrolarda işləyir, bank kartını oxuya bilmir.',
        'PİN kodu deməsəniz kart məlumatı keçmir.',
      ],
      explanation: 'Yeni nəsil zərərli Android tətbiqləri NFC vasitəsilə kartınızı oxuyub başqa ölkədəki dələduzun cihazına canlı ötürə bilir.',
    }),
  },
];

// ---------------------------------------------------------------------------
// 3. SMISHING (SMS, Kargo və Gömrük Tələləri)
// ---------------------------------------------------------------------------
const SMISHING_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'sm-a1',
    difficulty: 'Asan',
    build: (rng) => {
      const courier = pickFrom(COURIERS, rng);
      const amt = pickFrom(AMOUNTS, rng);
      return {
        topicTag: 'Gömrük Rüsumu SMS-i',
        prompt: `${courier.name} adından "Bağlamanız gömrükdə qalıb, ${amt} ödəyin" SMS-i gəlib. Hansı əlamət bunun saxta olduğunu göstərir?`,
        snippet: `SMS: "Bağlamanız dayandırılıb. ${amt} rüsum üçün: http://${courier.fake}.xyz"`,
        correctOption: 'Link rəsmi domen deyil (".xyz") və siz heç bir bağlama gözləmədiyiniz halda təcili ödəniş istənir.',
        wrongOptions: [
          'Azərbaycanda gömrük rüsumları həmişə SMS-dəki .xyz linki ilə ödənilir.',
          `${amt} çox az olduğu üçün yoxlamağa dəyməz, ödəmək olar.`,
          'SMS-in uzunluğu 160 simvoldan az olduğu üçün təhlükəsizdir.',
        ],
        explanation: 'Rəsmi gömrük və poçt ödənişləri Smart Customs və ya rəsmi ".gov.az" / rəsmi tətbiqlər üzərindən aparılır, təsadüfi ".xyz" linklərlə yox.',
      };
    },
  },
  {
    id: 'sm-a2',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Saxta Cərimə SMS-i',
      prompt: '"DYP / Polis: 80 AZN cəriməniz var, 24 saat ərzində bu linkdən ödəməsəniz məhkəməyə veriləcəksiniz" mesajına reaksiya nə olmalıdır?',
      snippet: 'http://dyp-cerime-odeme.top/az-4821',
      correctOption: 'Linkə basmadan cərimələri yalnız rəsmi ASAN Pay / e-gov.az / mobil bank tətbiqinizdən yoxlamaq.',
      wrongOptions: [
        'Məhkəməyə düşməmək üçün dərhal linkdən ödəmək.',
        'Linkin sonunda rəqəmlər varsa, deməli sizin protokol nömrənizdir.',
        'SMS göndərənin adına cavab yazıb maşının nömrəsini göndərmək.',
      ],
      explanation: 'Dövlət cərimələri heç vaxt ".top" kimi linklərlə ödənilmir. Həmişə rəsmi bank tətbiqinin "Hökumət ödənişləri" bölməsindən yoxlayın.',
    }),
  },
  {
    id: 'sm-a3',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Sosial Yardım / Kompensasiya',
      prompt: '"Dövlət tərəfindən hər vətəndaşa 250 AZN kompensasiya ayrılıb, almaq üçün qeydiyyatdan keçin" mesajı gəlib. Nə etməli?',
      snippet: 'https://sosial-yardim-250azn.click/kart',
      correctOption: 'Saxta tələdir — sosial ödənişlər linklə kart məlumatı toplayan saytlarla verilmir.',
      wrongOptions: [
        'Şəxsiyyət vəsiqəsi və kart nömrəsini yazıb yoxlamaq.',
        'Linki 10 dosta göndərsəniz məbləğ artar.',
        'Saytın içində Azərbaycan bayrağı varsa rəsmidir.',
      ],
      explanation: 'Pulsuz dövlət yardımı adı ilə kart nömrəsi istəyən mesajların hamısı fişinqdir. Rəsmi qərarlar yalnız dövlət xəbər portallarında elan edilir.',
    }),
  },
  {
    id: 'sm-o1',
    difficulty: 'Orta',
    build: (rng) => {
      const courier = pickFrom(COURIERS, rng);
      return {
        topicTag: 'Fərqli Ölkə Kodu',
        prompt: `Azərbaycan kargo şirkəti (${courier.name}) adından SMS gəlib, amma mesaj +63 (Filippin) və ya +371 nömrəsindən göndərilib. Bu nəyi sübut edir?`,
        snippet: `Göndərən: +63 917 822 1041 -> "${courier.name}: ünvanınızı yeniləyin"`,
        correctOption: 'Kütləvi fişinq kampaniyasıdır — yerli şirkət xarici fərdi mobil nömrədən bağlama SMS-i göndərməz.',
        wrongOptions: [
          'Kargo şirkəti serverlərini xaricə köçürüb.',
          'Sadəcə rouminqdə olan kuryerin nömrəsidir.',
          'Xarici nömrədən gələn SMS-lər daha güvənlidir.',
        ],
        explanation: 'Yerli şirkətlər rəsmi Alfa-ad (məsələn, marka adı ilə) və ya rəsmi qısa nömrə ilə SMS göndərir, xarici +63 / +371 nömrələrdən yox.',
      };
    },
  },
  {
    id: 'sm-o2',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'SMS İplik Qarışması',
      prompt: 'Telefonunuzda əvvəl gəlmiş rəsmi bank SMS-lərinin düz altında eyni söhbət pəncərəsində şübhəli linkli yeni SMS görünüb. Bu necə ola bilər?',
      snippet: 'Eyni "Bank" başlıqlı mesaj qutusunda şübhəli xarici link',
      correctOption: 'Alfa-Sender ID spoofing mümkündür — mesaj eyni qutuda görünsə belə, içindəki linkin domeninə baxmaq vacibdir.',
      wrongOptions: [
        'Eyni SMS qutusuna düşübsə 100% bankın özü yazıb.',
        'Telefonunuzda antivirus olmadığı üçün mesaj köçürülüb.',
        'Bankın köhnə əməkdaşı şəxsi telefondan yazıb.',
      ],
      explanation: 'Bəzən saxta SMS xidmətləri eyni başlıq adını (Sender ID) təqlid edib köhnə mesajlarla birləşdirə bilir. Həmişə mesajdakı URL-i yoxlayın.',
    }),
  },
  {
    id: 'sm-o3',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Ünvan Səhvi Bəhanəsi',
      prompt: '"Bağlamanız ünvan səhvinə görə anbarda qalıb, yenidən göndərilməsi üçün kart məlumatlarınızı təsdiqləyin" mesajı niyə məntiqsizdir?',
      snippet: '"Ünvanı dəqiqləşdirmək üçün kartınızı bağlayın: https://unvan-yenile.work"',
      correctOption: 'Ünvan dəqiqləşdirmək üçün heç vaxt bank kartı məlumatı tələb olunmur.',
      wrongOptions: [
        'Kargo şirkəti yeni ünvanın sahibini kartla yoxlayır.',
        'Sadəcə 1 qəpik çıxıb geri qaytaracaqlar deyə normaldır.',
        'Yalnız xaricdən gələn sifarişlərdə belə olur.',
      ],
      explanation: 'Dələduzlar "ünvan səhvdir" bəhanəsi ilə sizi narahat edib ödəniş səhifəsinə çəkirlər.',
    }),
  },
  {
    id: 'sm-c1',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Rəsmi vs Saxta Kargo SMS-i',
      prompt: 'Həqiqətən sifariş verdiyiniz mağazadan SMS gəlib: "Sifarişiniz #4821 təsdiqləndi. Kuryer gəlmədən 15 dəq əvvəl zəng edəcək." Heç bir link və kod tələbi yoxdur. Nə etməli?',
      snippet: 'Göndərən: Rəsmi Mağaza · Mətn: "Sifariş #4821 yoldadır." (Link yoxdur)',
      correctOption: 'Bu normal məlumatlandırma SMS-idir; link və məlumat tələbi olmadığı üçün təhlükəsizdir.',
      wrongOptions: [
        'Sifarişi dərhal ləğv edib kartı bloklatmaq.',
        'Kuryer zəng edəndə əvvəlcə kartın CVV kodunu ona demək.',
        'SMS gəldiyi üçün telefon virusa yoluxub.',
      ],
      explanation: 'Ağıllı müdafiə həqiqi bildirişləri də tanımağı bacarmaqdır: rəsmi məlumat SMS-lərində linkə tələsdirmə və gizli kod istəyi olmur.',
    }),
  },
  {
    id: 'sm-c2',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'WhatsApp Biznes Tələsi',
      prompt: 'SMS əvəzinə WhatsApp-dan "Kommunal borcunuz var, bu gün işığınız kəsiləcək" mesajı və PDF fayl gəlib. Diqqət etməli əsas nöqtə nədir?',
      snippet: 'Fayl: "Isiq_Borcu_Qebz.pdf.apk" (14.2 MB)',
      correctOption: 'Rəsmi kommunal qurumlar WhatsApp-dan .apk faylı göndərmir — bu, cihazı ələ keçirən troyan tətbiqidir.',
      wrongOptions: [
        'Ölçüsü 14 MB olduğuna görə yüksək keyfiyyətli rəsmi qəbzdir.',
        'Adında ".pdf" olduğu üçün yalnız sənəd oxuyucuda açılacaq.',
        'İşıq kəsilməsin deyə tez açıb baxmaq.',
      ],
      explanation: '14 MB ölçüdə ".pdf.apk" faylı qətiyyən sənəd deyil; sonuncu nöqtədən sonrakı ".apk" onun gizli Android proqramı olduğunu göstərir.',
    }),
  },
  {
    id: 'sm-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'iMessage / RCS Link Bloklama Bypassı',
      prompt: 'Fırıldaqçılar SMS-də belə hiylə işlədir: "Bu mesaja 1 yazın və ya linkə basmaq üçün əvvəl cavab verin". Niyə sizdən əvvəlcə "1" yazmağınızı istəyirlər?',
      snippet: '"Link aktivləşməsi üçün bu mesaja \'BƏLİ\' və ya \'1\' cavabı yazın."',
      correctOption: 'Telefonun/operatorun spam filtrini aldatmaq üçün — siz cavab yazdığınız an nömrə "güvənli kontakt" sayılır və link kliklənə bilir.',
      wrongOptions: [
        'Sistem avtomatik tərcümə etsin deyə yazılır.',
        'Sadəcə sizin canlı insan olduğunuzu yoxlayırlar, zərərsizdir.',
        'Cavab yazsanız 1 AZN bonus qazanırsınız.',
      ],
      explanation: 'Müasir telefonlar (iPhone/Android) naməlum göndərənlərdən gələn linkləri deaktiv edir. İstifadəçini cavab yazmağa sövq etməklə bu qorumanı keçirlər.',
    }),
  },
  {
    id: 'sm-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Real Zamanlı Bağlama Uyğunluğu',
      prompt: 'Tam da xaricdən bağlama gözlədiyiniz gün gömrük ödənişi SMS-i gəlir. Bunun sadəcə təsadüf/kütləvi spam olduğunu necə yoxlamalısınız?',
      snippet: 'SMS: "Bağlamanız gömrükdədir" (Track nömrəsi qeyd olunmayıb)',
      correctOption: 'SMS-də heç bir linkə basmadan yalnız Smart Customs / rəsmi kargo tətbiqinizdə real track nömrəsi üzrə statusu yoxlamaq.',
      wrongOptions: [
        'Tam həmin gün gəldiyi üçün 100% sizin bağlamanızdır.',
        'Track nömrəsi yazılmayıbsa linkə basıb daxildə track nömrəsini axtarmaq.',
        'SMS-dəki məbləğ 5 AZN-dən azdırsa təsdiqləmək.',
      ],
      explanation: 'Fırıldaqçılar milyonlarla insana eyni SMS-i göndərdiyi üçün onlayn alış-veriş edənlərin bir qismində tarix təsadüfən üst-üstə düşür.',
    }),
  },
];

// ---------------------------------------------------------------------------
// 4. MALWARE (Zərərli Fayl, .APK və İcazə Tələləri)
// ---------------------------------------------------------------------------
const MALWARE_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'mw-a1',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Naməlum APK Faylı',
      prompt: 'WhatsApp qrupunda "Pulsuz mobil TV / Oyun hilesi" adı ilə "tv-pulsuz.apk" faylı göndərilib. Niyə quraşdırmaq təhlükəlidir?',
      snippet: 'Fayl: tv-pulsuz.apk · Mənbə: WhatsApp Çat',
      correctOption: 'Play Store / rəsmi mağaza xaricindən gələn APK faylları telefonunuza casus virus (spyware) quraşdıra bilər.',
      wrongOptions: [
        'Yalnız iPhone telefonlar üçün təhlükəlidir.',
        'Quraşdırandan sonra interneti söndürsəniz virus işləməz.',
        'WhatsApp zərərli faylları göndərməyə icazə vermir.',
      ],
      explanation: 'WhatsApp və Telegram üzərindən gələn APK faylları rəsmi mağaza təhlükəsizlik yoxlamasından keçmir və çox vaxt bank/SMS oğurluğu üçündür.',
    }),
  },
  {
    id: 'mw-a2',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'İkili Fayl Uzantısı',
      prompt: 'E-poçtla sizə "Müqavilə_2026.pdf.exe" adlı fayl gəlib. Əslində bu fayl nədir?',
      snippet: 'Müqavilə_2026.pdf.exe',
      correctOption: 'PDF sənədi deyil, ".exe" uzantılı proqram/virus icra faylıdır!',
      wrongOptions: [
        'Adobe Reader-in xüsusi şifrələnmiş PDF növüdür.',
        'Sənədi avtomatik çapa göndərən təhlükəsiz fayldır.',
        'Adında ".pdf" olduğu üçün yalnız mətn faylıdır.',
      ],
      explanation: 'Faylın əsl növünü həmişə ƏN SONUNCU nöqtədən sonrakı hissə (.exe, .apk, .bat, .scr) müəyyən edir.',
    }),
  },
  {
    id: 'mw-a3',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Təmiz Mətn / Şəkil Yoxlaması',
      prompt: 'AegisShield Fayl Skanı bir fayl üçün "Aşkarlanan Real Tip: Şəkil Faylı (PNG)", "Fayl adı: foto.png", "Tapıntılar: Təmizdir" çıxarır. Bu nə deməkdir?',
      snippet: 'Real Tip: PNG · SHA-256: Təmiz · İcra kodu yoxdur',
      correctOption: 'Faylın daxili bayt imzası adı ilə uyğundur və gizli icra kodu tapılmayıb.',
      wrongOptions: [
        'Şəkil faylı olduğu üçün gizli Windows proqramıdır.',
        'SHA-256 olması virusun adını göstərir.',
        'PNG faylları telefonu sıfırlayır.',
      ],
      explanation: 'Həm fayl adı, həm də daxili bayt başlığı (magic bytes) eyni təmiz formatı təsdiqləyirsə, fayl təhlükəsizdir.',
    }),
  },
  {
    id: 'mw-o1',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Saxta Uzantı (Magic Bytes)',
      prompt: 'Faylın adı "qebz.jpg" yazılıb, amma skaner onun daxili başlığında "MZ / PE (Windows İcra Faylı)" tapır. Bu nəyə işarədir?',
      snippet: 'Adı: qebz.jpg · Daxili imza: 4D 5A (MZ Executable)',
      correctOption: 'Faylın uzantısı qəsdən ".jpg" kimi dəyişdirilərək gizli proqram/trojan şəkil kimi maskalanıb.',
      wrongOptions: [
        'Yüksək keyfiyyətli kamera şəkilləri belə kodla başlayır.',
        'Sadəcə fayl adı səhv yazılıb, açmaq zərərsizdir.',
        'Windows şəkilləri avtomatik EXE formatına çevirir.',
      ],
      explanation: 'Faylın adına etibar etmək olmaz. "MZ" Windows EXE, "\\x7fELF" isə Linux icra faylı imzasıdır — şəkil adıyla gizlədilibsə yüksək təhlükədir.',
    }),
  },
  {
    id: 'mw-o2',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Android SMS İcazəsi',
      prompt: 'Yüklədiyiniz sadə "Fənər" və ya "Foto Redaktor" tətbiqi quraşdırılarkən sizdən "SMS oxumaq (READ_SMS)" və "Əlçatanlıq (Accessibility)" icazəsi istəyir. Nə etməli?',
      snippet: 'İcazələr: READ_SMS, RECEIVE_SMS, READ_CONTACTS',
      correctOption: 'Quraşdırmanı dərhal ləğv etmək — foto tətbiqinə bank SMS-lərinizi oxumaq icazəsi lazım deyil.',
      wrongOptions: [
        'Bütün tətbiqlər normal işləmək üçün SMS icazəsi istəyir.',
        'İcazə verib sonra telefonun səsini kəsmək kifayətdir.',
        'Yalnız kamera icazəsi təhlükəlidir, SMS icazəsi təhlükəsizdir.',
      ],
      explanation: 'Bank OTP kodlarınız SMS-lə gəldiyi üçün "READ_SMS" icazəsi alan zərərli tətbiqlər bütün təsdiq kodlarınızı gizlicə oğurlaya bilir.',
    }),
  },
  {
    id: 'mw-o3',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Office Makro Təhlükəsi',
      prompt: 'Naməlum mənbədən gələn Word/Excel sənədini açdıqda yuxarıda "Məzmunu Aktivləşdir (Enable Macros)" düyməsi çıxır və sənəddə "Oxumaq üçün bu düyməni basın" yazılır.',
      snippet: 'Sarı xəbərdarlıq: "Macros have been disabled [Enable Content]"',
      correctOption: 'Düyməni BASMAMAQ — makro aktivləşdiyi an sənədin içindəki gizli VBA virus kodu işə düşür.',
      wrongOptions: [
        'Şriftlər düzəlsin deyə "Enable Content" basmaq lazımdır.',
        'Word sənədləri heç vaxt virus daşıya bilmir.',
        'Sadəcə sənədi böyütmək üçün düymədir.',
      ],
      explanation: 'Dələduzlar sənədi buludlu/boş göstərib istifadəçiyə "Enable Macros" düyməsini basdırırlar ki, arxa planda zərərli kod çalışsın.',
    }),
  },
  {
    id: 'mw-c1',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'PDF İçində Gizli Skript',
      prompt: 'AegisShield skaneri bir PDF sənədinin strukturunda "/OpenAction" və "/JavaScript" teqləri tapır. Bu nə deməkdir?',
      snippet: 'PDF Struktur: /OpenAction /JS (gizli əmr aşkarlandı)',
      correctOption: 'PDF faylı açılan kimi avtomatik gizli skript və ya xarici yükləmə əmri işə salmağa çalışır.',
      wrongOptions: [
        'PDF-in səhifə nömrələrini göstərən standart koddur.',
        'Sadəcə rəngli şriftlə yazıldığı üçün belə çıxıb.',
        'PDF faylları yalnız mətn saxlayır, əmr işlədə bilməz.',
      ],
      explanation: 'Normal oxunan PDF-lərdə "/OpenAction" və "/JavaScript" olmur. Bu teqlər sənəd açılan anda istismar və ya fişinq yönləndirməsi üçündür.',
    }),
  },
  {
    id: 'mw-c2',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Accessibility Service Suistimalı',
      prompt: 'Zərərli Android APK niyə əlilliyi olan şəxslər üçün yaradılmış "Əlçatanlıq (Accessibility Service)" icazəsini istəyir?',
      snippet: 'Manifest: BIND_ACCESSIBILITY_SERVICE + SYSTEM_ALERT_WINDOW',
      correctOption: 'Bu icazə ilə virus ekrandakı bütün yazıları oxuya, bank tətbiqinin üstünə saxta pəncərə aça və özü düymələrə basa bilir.',
      wrongOptions: [
        'Telefonun ekran parlaqlığını avtomatik tənzimləmək üçün.',
        'Batareyanı qənaət rejiminə salmaq üçün.',
        'Yalnız səs yazmaq üçün lazım olan standart icazədir.',
      ],
      explanation: 'Android bank troyanlarının (məs. ekran overlay hücumları) əsas silahı Accessibility Service icazəsidir. Heç vaxt kənar tətbiqə verməyin.',
    }),
  },
  {
    id: 'mw-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Şifrəli ZIP Hiyləsi',
      prompt: 'Dələduzlar e-poçtla zərərli faylı "fatura.zip" içinə qoyub məktubda yazırlar: "Arxiv şifrəsi: 1234". Niyə faylı açıq göndərmək əvəzinə şifrəli ZIP edirlər?',
      snippet: 'Əlavə: odenis.zip (Şifrə: 1234)',
      correctOption: 'E-poçt provayderinin avtomatik antivirus skaneri şifrəli ZIP-in içini oxuya bilmədiyi üçün virus süzgəcdən keçir.',
      wrongOptions: [
        'Sizin məxfiliyinizi qorumaq üçün şifrələyirlər.',
        'ZIP faylı açılan kimi bütün viruslar avtomatik təmizlənir.',
        'Şifrə 1234-dürsə sistem onu rəsmi sənəd sayır.',
      ],
      explanation: 'Şifrəli arxivlər e-poçt antiviruslarını aldatmaq üçün istifadə olunur. İçindən çıxan .exe/.js/.vbs/.apk faylı heç vaxt işə salmayın.',
    }),
  },
  {
    id: 'mw-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'EICAR və Çox-Mühərrikli Yoxlama',
      prompt: 'Faylın ölçüsü cəmi 68 bayt olsa belə antivirus skaneri 100/100 "Yüksək Risk (EICAR)" verirsə, nə öyrənirik?',
      snippet: 'Ölçü: 68 B · Nəticə: Antivirus Test İmzası (100/100)',
      correctOption: 'Faylın təhlükəliliyi ölçüsündən asılı deyil — bir neçə baytlıq imza və ya skript belə sistemi sındıra bilər.',
      wrongOptions: [
        'Viruslar həmişə 50 MB-dan böyük olur, 68 bayt səhvdir.',
        'Kiçik fayllar telefonda işləyə bilmir.',
        'Yalnız video faylları təhlükəlidir.',
      ],
      explanation: 'Həm EICAR test imzası, həm də real "powershell/batch" skript virusları bir neçə bayt/kilobayt ola bilər. Ölçüyə yox, skan nəticəsinə güvənin.',
    }),
  },
];

// ---------------------------------------------------------------------------
// 5. SOCIAL (Sosial Şəbəkə, Hədiyyə və İş Fırıldaqları)
// ---------------------------------------------------------------------------
const SOCIAL_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'so-a1',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'WhatsApp Səsvermə Tələsi',
      prompt: 'Tanışınızın WhatsApp-ından mesaj gəlir: "Qızımın rəsm yarışmasında qalib olması üçün buradan səs ver". Sayt açılıb sizdən WhatsApp nömrənizi və 6 rəqəmli kodu istəyir. Nə baş verir?',
      snippet: '"Xahiş edirəm səs ver, uşağa kömək lazımdır -> [Səs Ver]"',
      correctOption: 'Tanışınızın hesabı artıq ələ keçirilib; kodu yazsanız SİZİN də WhatsApp hesabınız oğurlanacaq.',
      wrongOptions: [
        'Tanışınız yazdığı üçün 100% etibarlıdır.',
        'Səsverməni təsdiqləmək üçün 6 rəqəmli WhatsApp kodu normaldır.',
        'Yalnız şəklinə baxsanız hesabınız bağlanar.',
      ],
      explanation: 'WhatsApp 6 rəqəmli giriş/qoşulma kodunu yalnız öz cihazınızda tətbiqi açanda istifadə edin. Başqa sayta və ya şəxsə verməyin.',
    }),
  },
  {
    id: 'so-a2',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Saxta İnstagram Uduşu',
      prompt: 'Instagram-da tanınmış bloger/mağaza səhifəsinə oxşayan yeni profil yazır: "Təbriklər, iPhone udmusunuz! Çatdırılma üçün 15 AZN ödəyin." Doğru addım nədir?',
      snippet: 'Profil: @magaza_hediyye_official_2026 (0 paylaşım, yeni açılıb)',
      correctOption: 'Qəbul etməmək — əsl müsabiqə qaliblərindən "çatdırılma/vergi pulu" adı ilə əvvəlcədən pul istənilmir.',
      wrongOptions: [
        '15 AZN az puldur, atıb yoxlamaq olar.',
        'Adında "official" yazdığı üçün rəsmi səhifədir.',
        'Kartın şəklini çəkib göndərmək ki, inansınlar.',
      ],
      explanation: 'Saxta giveaway profilləri məşhurların adını təqlid edib "göndərmə haqqı" adı ilə kiçik məbləğlər toplayır və sonra bloklayır.',
    }),
  },
  {
    id: 'so-o1',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Asan Onlayn İş Tələsi',
      prompt: 'Telegram-da "Gündə 15 dəqiqə videolara bəyəni ataraq 100 AZN qazan" işi təklif olunur. Əvvəl sizə 10 AZN ödəyirlər, sonra isə "Daha böyük tapşırıq üçün 150 AZN depozit qoyun" deyirlər. Bu nədir?',
      snippet: '1-ci gün: +10 AZN qazanc -> 3-cü gün: "VIP səviyyə üçün 150 AZN yatır"',
      correctOption: 'Task Scam (Tapşırıq Fırıldağı) — kiçik ödənişlə güvən qazanıb böyük depozit qoyduqdan sonra yoxa çıxırlar.',
      wrongOptions: [
        'Əvvəl 10 AZN verdiklərinə görə tam qanuni şirkətdir.',
        '150 AZN yatırsanız 2 günə 500 AZN geri alacaqsınız.',
        'Sadəcə reklam büdcəsidir.',
      ],
      explanation: 'Heç bir real işəgötürən sizə işləməyiniz üçün əvvəlcədən öz cibinizdən "VIP depozit" yatırmağı şərt qoymur.',
    }),
  },
  {
    id: 'so-o2',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Elan Saytı Kuryer Linki',
      prompt: 'Onlayn elan saytında əşya satırsınız. Alıcı yazır: "Ödənişi etdim, pulu almaq üçün bu linkə girib kartınızın məlumatını yazın." Niyə bu tələdir?',
      snippet: 'Alıcı: "Kuryer pulu hazırdır, kart balansınızda ən azı 50 AZN olmalıdır ki, qəbul etsin"',
      correctOption: 'Alıcıdan pul almaq üçün heç vaxt linkə daxil olub kart məlumatı və ya balans tələbi təsdiqlənmir.',
      wrongOptions: [
        'Kargo sistemi pulu karta göndərmək üçün balansınızı yoxlamalıdır.',
        'Satıcı kimi linki açmaq zərərli deyil.',
        'Məbləğ böyükdürsə linklə almaq daha sürətlidir.',
      ],
      explanation: 'Elan saytı fırıldaqlarında alıcı rolundakı dələduz satıcıya saxta "pul alma" linki göndərib əksinə satıcının kartından pul çıxarır.',
    }),
  },
  {
    id: 'so-c1',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Linked/Web Sessiya Oğurluğu',
      prompt: 'WhatsApp-da "Hesabınızın təsdiqi üçün telefon nömrəsini bu sayta yazın, sonra telefonunuza gələn 8 simvollu kodu (Link with phone number) buraya daxil edin" deyilir.',
      snippet: 'WhatsApp Bildirişi: "Yeni cihaz bağlamaq üçün kod: K9M2-P4R8"',
      correctOption: 'Fırıldaqçı "Nömrə ilə cihaz qoş" funksiyası ilə öz kompüterini sizin WhatsApp-ınıza bağlayıb bütün yazışmalarınızı oxuyacaq.',
      wrongOptions: [
        '8 simvollu hərf-rəqəm kodu sadəcə profil yeniləməsidir.',
        'QR kod skan etmədiyiniz üçün cihaz qoşula bilməz.',
        'Başqa cihaz qoşulsa belə sizin mesajları görə bilməz.',
      ],
      explanation: 'WhatsApp-ın "Link with phone number" funksiyası QR kod olmadan belə 8 simvollu kodla kənar brauzeri hesabınıza qoşmağa imkan verir.',
    }),
  },
  {
    id: 'so-c2',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Kripto "Qarantlı" Qazanc',
      prompt: 'Telegram kanalında "Süni intellekt botumuzla 100$ yatırın, 24 saata qarantlı 450$ qazanın" yazılır və çoxlu müştəri skrinşotu paylaşılır. Nəyə diqqət etməli?',
      snippet: '"Zərərsiz və 100% qarantlı gündəlik 35% gəlir!"',
      correctOption: 'Heç bir real bazarda risksiz və qarantlı gündəlik belə gəlir yoxdur; paylaşılan skrinşotlar saxta/redaktə olunmuşdur.',
      wrongOptions: [
        'Müxtəlif adamların təşəkkür videoları varsa deməli doğrudur.',
        'Kiçik məbləğlə başlasaq risk sıfırdır.',
        'AI botlar bazarı əvvəlcədən 100% dəqiq bilir.',
      ],
      explanation: 'Yüksək qarantlı gəlir vədi Maliyyə Piramidasının / Kripto Fırıldağının bir nömrəli əlamətidir.',
    }),
  },
  {
    id: 'so-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'İki Mərhələli Təsdiq (2FA)',
      prompt: 'Əgər kimsə təsadüfən sizin SMS təsdiq kodunuzu ələ keçirsə belə, WhatsApp və Telegram hesabınızın açılmasının qarşısını ən güclü hansı ayar alır?',
      snippet: 'Ayarlar -> Hesab -> İki addımlı təsdiqləmə (Two-Step Verification)',
      correctOption: 'Hesabda əvvəlcədən təyin etdiyiniz şəxsi PİN kod (Two-Step Verification / Cloud Password).',
      wrongOptions: [
        'Sadəcə profil şəklini gizlətmək.',
        'Son görülməni (Last Seen) bağlamaq.',
        'Mesajları hər gün silmək.',
      ],
      explanation: '2FA (İki addımlı təsdiq PİN-i) aktiv olduqda, kimsə SMS kodunuzu tapsa belə sizin şəxsi PİN kodunuzu bilmədən hesaba girə bilməz.',
    }),
  },
  {
    id: 'so-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Sosial Mühendislikdə "Pig Butchering"',
      prompt: 'Tanışlıq və ya sosial şəbəkə tətbiqində tanımadığınız biri həftələrlə sizinlə dostlaşır, sonra yavaş-yavaş "özümün işlətdiyim özəl yatırım platforması var, sənə də öyrədim" deyir. Bu nədir?',
      snippet: 'Uzunmüddətli güvən -> Şəxsi platforma linki -> İlk kiçik çıxarışa icazə -> Böyük itki',
      correctOption: 'Uzunmüddətli "Pig Butchering" (güvən bəsləyib soyma) fırıldağıdır — saxta platformadakı qazanc rəqəmləri sadəcə animasiyadır.',
      wrongOptions: [
        'Həftələrlə ünsiyyət qurduğu üçün dələduz ola bilməz.',
        'İlk dəfə kiçik məbləği çıxara bildinizsə platforma 100% realdır.',
        'Sadəcə dostcasına yatırım məsləhətidir.',
      ],
      explanation: 'Dələduzlar bəzən aylarla səbrlə dostluq qurur və ilk kiçik pulu çıxarmağa icazə verirlər ki, sonra böyük məbləğ yatırasınız.',
    }),
  },
];

// ---------------------------------------------------------------------------
// 6. DEEPFAKE (AI Deepfake Səs və Psixoloji Təzyiq)
// ---------------------------------------------------------------------------
const DEEPFAKE_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'df-a1',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'AI Səs Klonlama Nədir?',
      prompt: 'Sosial şəbəkədə paylaşdığınız 5-10 saniyəlik video və ya səs yazısından fırıldaqçılar necə istifadə edə bilər?',
      snippet: 'AI Səs Klonlama + Naməlum Nömrədən Təcili Zəng',
      correctOption: 'Süni intellektlə səsinizi klonlayıb yaxınlarınıza "qəzaya düşdüm, təcili pul atın" deyə zəng edə bilərlər.',
      wrongOptions: [
        'Səs yalnız oxşar çıxır, telefon danışığında danışmaq mümkün deyil.',
        'AI səs klonlama üçün ən azı 10 saatlıq studiya yazısı lazımdır.',
        'Yalnız məşhur müğənnilərin səsi klonlanır.',
      ],
      explanation: 'Müasir AI alətləri cəmi bir neçə saniyəlik aydın səsdən insanın tonunu və tembrini təqlid edə bilir.',
    }),
  },
  {
    id: 'df-a2',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'Ailə Təcili Pul Tələsi',
      prompt: 'Tanımadığınız nömrədən qardaşınızın/övladınızın səsi ilə ağlayaraq "Qəza törətmişəm, polisdəyəm, təcili bu karta pul at" deyilir. İlk etməli olduğunuz nədir?',
      snippet: '"Telefonum sınıb, başqa nömrədən yığıram, anama demə, tez 800 AZN göndər!"',
      correctOption: 'Pul göndərmədən əvvəl yaxınınızın ÖZ həqiqi nömrəsinə və ya yanındakı başqa ailə üzvünə zəng edib yoxlamaq.',
      wrongOptions: [
        'Səs eynidirsə yoxlamağa ehtiyac yoxdur, tez köçürmək.',
        'Zəng edənin dediyi karta pulun yarısını atmaq.',
        'Polis adı çəkildiyi üçün heç kimə deməmək.',
      ],
      explanation: 'AI klonlanmış səsdə emosional panika ("qəza, polis, heç kimə demə") yaradılır ki, qurban yoxlama zəngi etməsin.',
    }),
  },
  {
    id: 'df-o1',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Süni Səs Əlamətləri',
      prompt: 'Telefon danışığında qarşı tərəfin AI (süni intellekt) səsi olub-olmadığını hansı əlamətdən şübhələnmək olar?',
      snippet: 'Monoton nəfəssiz ritm, qəribə söz vurğuları, sual verəndə gecikmiş/yayınan cavab',
      correctOption: 'Cümlələr arası təbii nəfəs almama, robotik/metalik kəsilmələr və gözlənilməz suala cavab verərkən gecikmə.',
      wrongOptions: [
        'Səsin yüksək olması AI olduğunu sübut edir.',
        'AI səsi heç vaxt Azərbaycan dilində danışa bilmir.',
        'Telefon batareyası az olanda bütün səslər AI olur.',
      ],
      explanation: 'AI səs sistemləri adətən əzbər/hazır cavab verir, gözlənilməz şəxsi sualda gecikir və təbii nəfəs-duyğu keçidlərində qüsurlar buraxır.',
    }),
  },
  {
    id: 'df-o2',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Ailə Təhlükəsizlik Parol Sözü',
      prompt: 'Yaxın qohumların səs klonlama (deepfake) fırıldağına düşməməsi üçün ən sadə və effektiv ailə qorunma üsulu hansıdır?',
      snippet: 'Təsdiq Sualı: Yalnız ailənin bildiyi gizli söz və ya təsadüfi şəxsi sual',
      correctOption: 'Yaxınlar arasında yalnız sizin bildiyiniz "təhlükəsizlik parol sözü" təyin etmək və ya şəxsi xatirə soruşmaq.',
      wrongOptions: [
        'Bir-birinizin ad gününü soruşmaq (sosial şəbəkədə ola bilər).',
        'Heç vaxt telefonla danışmamaq.',
        'Yalnız səs yüksəkliyinə baxmaq.',
      ],
      explanation: 'Doğum tarixi və ya ad kimi məlumatlar sosial şəbəkədən tapıla bilər. Yalnız sizin bildiyiniz gizli ailə parol sözünü AI bilə bilməz.',
    }),
  },
  {
    id: 'df-c1',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'CEO / Rəhbər Təqlidi',
      prompt: 'İş yerinizdə rəhbərinizin səsi ilə səsli mesaj (voice note) gəlir: "İclasdayam, təcili tərəfdaşa 2,500 AZN köçürün, qəbzini atın." Hansı yoxlama vacibdir?',
      snippet: 'WhatsApp Səsli Mesaj · Rəhbərin şəkli + Klonlanmış səs',
      correctOption: 'Böyük ödəniş əmrlərini səsli mesajla yox, əlavə kanal (şirkət içi zəng / üzbəüz təsdiq) ilə təsdiqləmək.',
      wrongOptions: [
        'Səsli mesajda səs 100% rəhbərə oxşayırsa dərhal köçürmək.',
        'İclasda olduğunu dediyi üçün narahat etməmək.',
        'Məbləği hissə-hissə köçürmək.',
      ],
      explanation: 'Korporativ fırıldaqda (BEC + Deepfake) rəhbərin ictimai çıxışlarından səsi klonlanıb işçilərə təcili ödəniş tapşırığı verilir.',
    }),
  },
  {
    id: 'df-c2',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Video Zəng Deepfake',
      prompt: 'Video zəngdə qarşı tərəfin üzü yaxınınıza oxşayır, amma görüntü bulanıqdır, şəxs başını heç yana döndərmir və danışanda dodaq-səs uyğunsuzluğu var. Nə etməli?',
      snippet: 'Görüntülü zəng: sabit ön rakurs + səs gecikməsi + təcili pul istəyi',
      correctOption: 'Şəxsdən əlini üzünün qarşısından keçirməsini və ya yan tərəfə baxmasını xahiş etmək; deepfake filtrlər yan baxışda pozulur.',
      wrongOptions: [
        'Video zəngdə deepfake mümkün olmadığı üçün inanmaq.',
        'Sadəcə internet zəifdir deyə pulu göndərmək.',
        'Kameranı söndürüb səsə qulaq asmaq.',
      ],
      explanation: 'Canlı video deepfake-lər profil/yan dönmə və üzün önünə əl gətirmə anlarında qırılır. Yenə də ən etibarlı yol digər kanaldan zəngdir.',
    }),
  },
  {
    id: 'df-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Səs Təhlili Metriklərinin Şərhi',
      prompt: 'AegisShield səs təhlilində nəticə belədir: Risk = 88/100, Süni Səs Riski = "Yüksək AI ehtimalı", Təzyiq = "Güclü", Aydınlıq = 82/100. Niyə aydınlıq yüksək olduğu halda risk 88 çıxıb?',
      snippet: 'Aydınlıq: 82/100 · AI Ehtimalı: Yüksək · Məqsəd: OTP + Təcili Köçürmə',
      correctOption: 'AI səslər studiya kimi təmiz/aydın ola bilir; risk səs keyfiyyətinə görə yox, sintetik izlərə və manipulyativ məqsədə görə verilir.',
      wrongOptions: [
        'Aydınlıq 80-dən yuxarıdırsa sistem səhv hesablayıb.',
        'Yalnız xışıltılı səslər fırıldaqçı ola bilər.',
        'AI səsi yalnız 30%-dən aşağı aydınlıqda olur.',
      ],
      explanation: 'Süni intellekt səsləri çox vaxt küy olmadan, həddindən artıq "təmiz" generasiya olunur. Təhlükəni məhz məqsəd, təzyiq və sintetik izlər göstərir.',
    }),
  },
  {
    id: 'df-e2',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Hibrid Hücum (Zəng + SMS + Link)',
      prompt: 'Qarışıq hücumda əvvəl AI səsli zəng gəlir, paralel olaraq telefonunuza saxta SMS linki düşür və zəng edən deyir: "İndi gələn linkə girin, təsdiqləməsəniz hesab bağlanır." Nə baş verir?',
      snippet: 'Kanal 1 (Səs): AI Təzyiq + Kanal 2 (SMS): saxta .xyz linki',
      correctOption: 'Çoxkanallı (multi-vector) koordinasiyalı hücumdur — həm səs, həm link eyni fırıldaq ssenarisinin hissəsidir.',
      wrongOptions: [
        'Həm zəng, həm SMS eyni anda gəlibsə rəsmi sistemdir.',
        'Zəngi söndürüb təkcə SMS-dəki linki açmaq təhlükəsizdir.',
        'Fırıldaqçılar eyni vaxtda iki kanal işlədə bilməzlər.',
      ],
      explanation: 'Peşəkar qruplar zənglə panika yaradarkən paralel SMS/WhatsApp linki atırlar ki, qurban təsdiqlənmə illüziyasına qapılsın.',
    }),
  },
];

// Shared cross-course realistic questions to ensure 10 distinct non-repeating templates per chapter across all tiers
const CROSS_SECURITY_TEMPLATES: QuestionTemplate[] = [
  {
    id: 'cr-a1',
    difficulty: 'Asan',
    build: () => ({
      topicTag: 'İlk Müdafiə Addımı',
      prompt: 'Sizə şübhəli link və ya naməlum fayl gəldikdə açmazdan əvvəl hansı addım ən düzgündür?',
      snippet: 'AegisShield -> Skan Bölməsi',
      correctOption: 'Linkə basmadan və faylı işə salmadan əvvəl AegisShield Link & Fayl Skanı ilə yoxlamaq.',
      wrongOptions: [
        'Faylı açıb virus olub-olmadığını gözlə yoxlamaq.',
        'Linki açıb 5 saniyə içində çıxmaq.',
        'Dostunuza göndərib əvvəl onun açmasını xahiş etmək.',
      ],
      explanation: 'Zərərli link və fayllar açıldığı saniyədə cihazı yoluxdura və ya məlumat toplaya bilər. Yoxlama həmişə açmazdan ƏVVƏL olmalıdır.',
    }),
  },
  {
    id: 'cr-o1',
    difficulty: 'Orta',
    build: () => ({
      topicTag: 'Təcili Vəziyyət Planı',
      prompt: 'Əgər kimsə təsadüfən saxta sayta kart məlumatını yazıb OTP kodu veribsə, ilk 60 saniyədə nə etməlidir?',
      snippet: 'Təcili Müdaxilə',
      correctOption: 'Dərhal bank tətbiqindən kartı bloklamaq (dondurmaq) və bankın rəsmi qaynar xəttinə zəng etmək.',
      wrongOptions: [
        'Telefonu 1 saatlıq söndürüb gözləmək.',
        'Saytdan çıxıb brauzer tarixçəsini silmək.',
        'Eyni sayta girib məlumatları dəyişmək.',
      ],
      explanation: 'Tarixçəni silmək və ya telefonu söndürmək kartdan pul çıxarılmasını dayandırmır. Yalnız bank tətbiqindən və ya qaynar xətdən kartı dondurmaq kömək edir.',
    }),
  },
  {
    id: 'cr-c1',
    difficulty: 'Çətin',
    build: () => ({
      topicTag: 'Kart Limitləri (Qoruma)',
      prompt: 'Gündəlik onlayn alış-verişlərdə fişinq riskini minimuma endirmək üçün bank tətbiqində hansı maliyyə vərdişi ən etibarlıdır?',
      snippet: 'Əsas Maaş/Əmanət Kartı vs Virtual Kart',
      correctOption: 'İnternet ödənişləri üçün əsas kartı yox, yalnız lazım olan qədər balans saxlanılan ayrı Virtual Kart işlətmək.',
      wrongOptions: [
        'Bütün pulları bir kartda saxlayıb internet limitini limitsiz qoymaq.',
        'Hər saytda "Kartı yadda saxla" seçmək.',
        'SMS bildirişlərini söndürmək.',
      ],
      explanation: 'Virtual kartda yalnız ödəniş qədər (məs. 20 AZN) pul saxladıqda, hətta sayt saxta çıxsa belə əsas əmanətiniz qorunur.',
    }),
  },
  {
    id: 'cr-e1',
    difficulty: 'Ekspert',
    build: () => ({
      topicTag: 'Sıfır Güvən (Zero Trust)',
      prompt: 'Müasir kibertəhlükəsizlikdə "Zero Trust" (Sıfır Güvən) prinsipini gündəlik mobil istifadəyə necə tətbiq edirik?',
      snippet: 'Göndərən: Tanış / Bank / Dövlət · Kanal: Zəng / SMS / Link',
      correctOption: 'Zəng və ya mesaj tanış/bank adından gəlsə belə, kod, pul və ya fayl tələb edirsə ayrıca rəsmi kanaldan təsdiqləmədən inanmamaq.',
      wrongOptions: [
        'Heç kimdən mesaj qəbul etməyib telefonu uçuş rejimində saxlamaq.',
        'Yalnız xarici dillərdə olan mesajlara güvənməmək.',
        'Tanış adı görünən bütün mesajlara avtomatik inanmaq.',
      ],
      explanation: 'Sıfır Güvən "heç vaxt avtomatik güvənmə, həmişə müstəqil kanaldan yoxla" deməkdir — bu, həm deepfake, həm fişinq, həm də spoofing hücumlarını dayandırır.',
    }),
  },
];

const COURSE_POOLS: Record<CourseId, QuestionTemplate[]> = {
  phishing: PHISHING_TEMPLATES,
  vishing: VISHING_TEMPLATES,
  smishing: SMISHING_TEMPLATES,
  malware: MALWARE_TEMPLATES,
  social: SOCIAL_TEMPLATES,
  deepfake: DEEPFAKE_TEMPLATES,
};

function getTierWeights(chapterNumber: number): Record<DifficultyLevel, number> {
  if (chapterNumber <= 10) {
    // 1..10: Mostly Asan, gradually introducing Orta
    const ortaRatio = Math.max(0, (chapterNumber - 4) * 0.08);
    return { Asan: 1 - ortaRatio, Orta: ortaRatio, Çətin: 0, Ekspert: 0 };
  }
  if (chapterNumber <= 25) {
    // 11..25: Orta dominant, transitioning from Asan toward Çətin
    const t = (chapterNumber - 11) / 14;
    return { Asan: 0.28 * (1 - t), Orta: 0.57, Çətin: 0.15 + 0.28 * t, Ekspert: 0 };
  }
  if (chapterNumber <= 40) {
    // 26..40: Çətin dominant, introducing Ekspert
    const t = (chapterNumber - 26) / 14;
    return { Asan: 0, Orta: 0.28 * (1 - t), Çətin: 0.62, Ekspert: 0.1 + 0.28 * t };
  }
  // 41..50: Ekspert dominant
  const t = (chapterNumber - 41) / 9;
  return { Asan: 0, Orta: 0, Çətin: 0.35 * (1 - t * 0.5), Ekspert: 0.65 + 0.175 * t };
}

function getFallbackOrder(target: DifficultyLevel): DifficultyLevel[] {
  if (target === 'Asan') return ['Asan', 'Orta', 'Çətin', 'Ekspert'];
  if (target === 'Orta') return ['Orta', 'Asan', 'Çətin', 'Ekspert'];
  if (target === 'Çətin') return ['Çətin', 'Orta', 'Ekspert', 'Asan'];
  return ['Ekspert', 'Çətin', 'Orta', 'Asan'];
}

export function generateChapterQuestions(courseId: CourseId, chapterNumber: number): AcademyQuestion[] {
  const safeChapter = Math.max(1, Math.min(50, Math.floor(chapterNumber)));
  const rng = createRng(hashSeed(`${courseId}-chapter-${safeChapter}-v1`));

  const primaryPool = COURSE_POOLS[courseId];
  const secondaryPools = Object.entries(COURSE_POOLS)
    .filter(([id]) => id !== courseId)
    .flatMap(([, list]) => list);

  const combinedPool: QuestionTemplate[] = [
    ...primaryPool,
    ...CROSS_SECURITY_TEMPLATES,
    ...secondaryPools,
  ];

  const weights = getTierWeights(safeChapter);
  const usedIds = new Set<string>();
  const picked: QuestionTemplate[] = [];

  function pickDifficultyForSlot(slotIndex: number): DifficultyLevel {
    // Ensure clear progressive feel plus slight deterministic variety
    const roll = ((slotIndex + 0.35) / 10 + rng() * 0.25) % 1;
    const c1 = weights.Asan;
    const c2 = c1 + weights.Orta;
    const c3 = c2 + weights.Çətin;
    if (roll < c1) return 'Asan';
    if (roll < c2) return 'Orta';
    if (roll < c3) return 'Çətin';
    return 'Ekspert';
  }

  for (let i = 0; i < 10; i++) {
    const desiredDiff = pickDifficultyForSlot(i);
    const searchOrder = getFallbackOrder(desiredDiff);
    let chosen: QuestionTemplate | null = null;

    // For each difficulty tier in priority order: check primary course pool first,
    // then cross-course pool, so Chapter 1 stays strictly Asan and Chapter 50 strictly Ekspert.
    for (const diff of searchOrder) {
      const primaryCandidates = primaryPool.filter((t) => t.difficulty === diff && !usedIds.has(t.id));
      if (primaryCandidates.length > 0) {
        chosen = pickFrom(primaryCandidates, rng);
        break;
      }
      const fallbackCandidates = combinedPool.filter((t) => t.difficulty === diff && !usedIds.has(t.id));
      if (fallbackCandidates.length > 0) {
        chosen = pickFrom(fallbackCandidates, rng);
        break;
      }
    }

    if (chosen) {
      usedIds.add(chosen.id);
      picked.push(chosen);
    }
  }

  return picked.map((tpl, idx) => {
    const built = tpl.build(rng, safeChapter);
    const allChoices = [
      { text: built.correctOption, isCorrect: true },
      ...built.wrongOptions.map((w) => ({ text: w, isCorrect: false })),
    ];
    const shuffled = shuffleWithRng(allChoices, rng);
    const correctIndex = shuffled.findIndex((c) => c.isCorrect);

    return {
      id: `${courseId}-ch${safeChapter}-q${idx + 1}-${tpl.id}`,
      difficulty: tpl.difficulty,
      topicTag: built.topicTag,
      prompt: built.prompt,
      snippet: built.snippet,
      options: shuffled.map((c) => c.text),
      correctIndex: correctIndex >= 0 ? correctIndex : 0,
      explanation: built.explanation,
    };
  });
}
