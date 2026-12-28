import type { LinkKind, Project } from '../types';

/** Featured projects render in this order; `placement: 'more'` goes to the compact grid. */
export const projects: Project[] = [
  {
    id: 'grocery',
    title: 'Grocery',
    placement: 'hero',
    device: 'mobile',
    accent: '#9BCB6B',
    status: 'live',
    caseStudy: 'grocery',
    summary: {
      en: 'A full-stack app bringing shared shopping, meal planning and nutrition targets together.',
      tr: 'Ortak alışveriş, yemek planı ve beslenme hedeflerini bir araya getiren full-stack uygulama.',
    },
    myPart: {
      en: 'Co-developed with Ozan Özel. My work includes sign-in, sync, meal planning, security policies and most of the interface.',
      tr: 'Ozan Özel ile birlikte geliştirdik. Katkım: giriş, eşitleme, yemek planlama, güvenlik politikaları ve arayüzün büyük bölümü.',
    },
    notes: {
      challenge: {
        en: 'Turning nutrition science into everyday meal suggestions without overstating it, while keeping each household’s data visible only to its members.',
        tr: 'Beslenme bilimini abartmadan gündelik öğün önerilerine dönüştürmek; her hanenin verisini yalnızca kendi üyelerine açık tutmak.',
      },
      approach: {
        en: 'Every request is checked in the Vercel function and again by Postgres row-level security, because functions call the database with the caller’s own session. Each household list is one versioned document: a stale write gets HTTP 409 and the client adopts the server copy. Meal suggestions are a deterministic ranking against the macros left for the day, not a language model.',
        tr: 'Her istek önce Vercel fonksiyonunda, sonra Postgres satır düzeyi güvenliğiyle tekrar denetlenir; çünkü fonksiyonlar veritabanına kullanıcının kendi oturumuyla bağlanır. Her hane listesi sürümlü tek bir belgedir: eski sürüme yapılan yazma HTTP 409 alır ve istemci sunucudaki kopyayı benimser. Öğün önerileri bir dil modeli değil; günün kalan makrolarına göre yapılan deterministik bir sıralamadır.',
      },
      status: {
        en: 'Live, with small-scale use. Open work: separating planned meals from eaten ones and growing the food catalog.',
        tr: 'Yayında, küçük ölçekte kullanılıyor. Açık işler: planlanan öğünlerle yenenlerin ayrılması ve besin kataloğunun büyütülmesi.',
      },
    },
    tags: ['Preact', 'TypeScript', 'Tailwind CSS', 'Supabase', 'PostgreSQL', 'Vercel Functions'],
    poster: null,
    links: [
      { kind: 'app', href: 'https://grocery-five-ecru.vercel.app' },
      { kind: 'code', href: 'https://github.com/ozan-ozel/grocery' },
    ],
  },
  {
    id: 'wsm',
    title: 'Workspace Agent Session Manager',
    placement: 'featured',
    device: 'desktop',
    accent: '#A992FF',
    status: 'live',
    caseStudy: 'wsm',
    summary: {
      en: 'A VS Code extension that lists Claude Code and Codex sessions for every folder of a workspace, with context and usage limits in the status bar.',
      tr: 'Claude Code ve Codex oturumlarını çalışma alanındaki her klasör için listeleyen, bağlam ve kullanım sınırlarını durum çubuğunda gösteren VS Code eklentisi.',
    },
    myPart: {
      en: 'Solo project, published on the VS Code Marketplace. Finished; no new features are planned.',
      tr: 'Tek kişilik proje; VS Code Marketplace’te yayında. Tamamlandı, yeni özellik planlanmıyor.',
    },
    tags: ['TypeScript', 'VS Code Extension API', 'Node.js'],
    poster: {
      base: '/media/wsm',
      alt: {
        en: 'The extension’s usage panel in VS Code: five-hour, weekly and context bars for Claude and Codex.',
        tr: 'VS Code’da eklentinin kullanım paneli: Claude ve Codex için beş saatlik, haftalık ve bağlam çubukları.',
      },
    },
    shots: [
      {
        base: '/media/wsm-projects',
        alt: {
          en: 'Sessions grouped by project, each with its agent, context share and age.',
          tr: 'Projeye göre gruplanmış oturumlar; her birinde ajan, bağlam oranı ve ne kadar önce kullanıldığı.',
        },
      },
      {
        base: '/media/wsm-status',
        alt: {
          en: 'Status bar with context, five-hour and weekly limits, and its tooltip.',
          tr: 'Bağlam, beş saatlik ve haftalık sınırları gösteren durum çubuğu ve ipucu penceresi.',
        },
      },
    ],
    links: [
      {
        kind: 'marketplace',
        href: 'https://marketplace.visualstudio.com/items?itemName=egeozel.workspace-agent-session-manager',
      },
      { kind: 'code', href: 'https://github.com/ege-ozel/workspace-agent-session-manager' },
    ],
  },
  {
    id: 'interval-timer',
    title: 'Interval Timer',
    placement: 'more',
    device: 'desktop',
    accent: '#F08A5D',
    status: 'live',
    summary: {
      en: 'A work/break timer for Windows and the web, with presets, an always-on-top mini window and alarms from local files, YouTube or Spotify.',
      tr: 'Hazır ayarlar, her zaman üstte duran mini pencere ve yerel dosya, YouTube ya da Spotify alarmlarıyla Windows ve web için çalışma/mola zamanlayıcısı.',
    },
    myPart: {
      en: 'Solo project: timer logic, alarm sources, the Electron app, the PWA and the release pipeline.',
      tr: 'Tek kişilik proje: zamanlayıcı mantığı, alarm kaynakları, Electron uygulaması, PWA ve sürüm hattı.',
    },
    notes: {
      challenge: {
        en: 'Three very different alarm sources have to behave the same way: pause, resume and a duration cap.',
        tr: 'Birbirinden çok farklı üç alarm kaynağı aynı şekilde davranmalı: duraklatma, devam etme ve süre sınırı.',
      },
      approach: {
        en: 'One shared core runs as an Electron desktop app and as an installable PWA. Alarms play a local file, a YouTube video or a Spotify track and fall back to the local sound when a source fails. The mini window stays above fullscreen apps, and the timer keeps ticking from the tray with background throttling disabled and a power-save blocker.',
        tr: 'Ortak bir çekirdek hem Electron masaüstü uygulaması hem de kurulabilir PWA olarak çalışır. Alarmlar yerel dosya, YouTube videosu ya da Spotify parçası çalar; bir kaynak başarısız olursa yerel sese döner. Mini pencere tam ekran uygulamaların üstünde kalır; arka plan kısıtlaması kapatılıp güç tasarrufu engellenerek zamanlayıcı sistem tepsisinden çalışmaya devam eder.',
      },
    },
    tags: ['JavaScript', 'Electron', 'PWA', 'YouTube IFrame API', 'Spotify Web API'],
    poster: {
      base: '/media/interval-timer',
      alt: {
        en: 'Interval Timer web app running: 00:16 left in the work phase of loop 1, with Start, Pause, Continue and Reset.',
        tr: 'Çalışan Interval Timer web uygulaması: 1. turun çalışma aşamasında 00:16 kaldı; Start, Pause, Continue ve Reset düğmeleri.',
      },
    },
    links: [
      { kind: 'site', href: 'https://ege-ozel.github.io/interval-timer/' },
      { kind: 'release', href: 'https://github.com/ege-ozel/interval-timer/releases/latest' },
      { kind: 'code', href: 'https://github.com/ege-ozel/interval-timer' },
    ],
  },
  {
    id: 'trackmesh',
    title: 'TrackMesh',
    placement: 'featured',
    device: 'desktop',
    accent: '#7FDCB4',
    status: 'preview',
    summary: {
      en: 'A Windows app that sends Ableton Live and FL Studio project folders PC to PC: signed versions, only the changed parts travel, and every device joins with an explicit approval.',
      tr: 'Ableton Live ve FL Studio proje klasörlerini bilgisayardan bilgisayara gönderen Windows uygulaması: imzalı sürümler, yalnızca değişen parçalar gider ve her cihaz açık onayla katılır.',
    },
    myPart: {
      en: 'Solo project: product definition, architecture, the Tauri desktop app with its React interface, the transfer and pairing services, the VST3 status plugin, the installer and the product film.',
      tr: 'Tek kişilik proje: ürün tanımı, mimari, React arayüzlü Tauri masaüstü uygulaması, aktarım ve eşleştirme servisleri, VST3 durum eklentisi, kurulum dosyası ve ürün filmi.',
    },
    notes: {
      challenge: {
        en: 'Moving multi-gigabyte projects between home studios without a cloud copy, and without one side silently overwriting the other.',
        tr: 'Çok gigabaytlık projeleri ev stüdyoları arasında bulut kopyası olmadan taşımak; bir tarafın diğerinin üzerine sessizce yazmasına izin vermeden.',
      },
      approach: {
        en: 'A share saves the folder as a signed version. Files are split into 4 MiB chunks checked with BLAKE3, so a small edit sends only what changed and a stopped download resumes. Before anything is replaced, the collaborator sees which files change, and the old files are kept as a backup. There is no automatic merge: if both sides changed, the app asks which version to keep. CI type-checks the frontend and runs rustfmt and clippy on Windows.',
        tr: 'Paylaşım, klasörü imzalı bir sürüm olarak kaydeder. Dosyalar BLAKE3 ile doğrulanan 4 MiB’lık parçalara bölünür; küçük bir değişiklikte yalnızca değişen kısım gider ve yarıda kalan indirme kaldığı yerden sürer. Bir şey değiştirilmeden önce iş arkadaşı hangi dosyaların değişeceğini görür ve eski dosyalar yedek olarak saklanır. Otomatik birleştirme yoktur: iki taraf da değiştirdiyse uygulama hangi sürümün kalacağını sorar. CI, frontend’in tip kontrolünü yapar; Windows’ta rustfmt ve clippy çalıştırır.',
      },
      status: {
        en: 'Early preview 0.1.0: data has been transferred between remote computers; large transfers (around 5 GB) have not been tried yet.',
        tr: 'Erken önizleme 0.1.0: uzaktaki bilgisayarlar arasında veri aktarıldı; 5 GB gibi büyük bir aktarım henüz denenmedi.',
      },
    },
    tags: ['Rust', 'Tauri 2', 'React', 'TypeScript', 'VST3', 'BLAKE3'],
    poster: {
      base: '/media/trackmesh',
      alt: {
        en: 'TrackMesh panel over a DAW: project Neon Forest, connected to Studio B, with a Share current version button.',
        tr: 'DAW üzerinde TrackMesh paneli: Neon Forest projesi, Studio B’ye bağlı, Share current version düğmesiyle.',
      },
    },
    shots: [
      {
        base: '/media/trackmesh-review',
        alt: {
          en: 'The confirmation before a version is taken: files added, changed and removed, and the space they need.',
          tr: 'Bir sürüm alınmadan önceki onay penceresi: eklenen, değişen ve silinen dosyalar ile gereken alan.',
        },
      },
      {
        base: '/media/trackmesh-link',
        alt: {
          en: 'A frame of the product film: two studios joined by a direct link.',
          tr: 'Ürün filminden bir kare: doğrudan bağlantıyla birleşen iki stüdyo.',
        },
      },
    ],
    pictureNote: { en: 'Pictures from the product film, with example data.', tr: 'Görseller örnek verilerle hazırlanan ürün filminden.' },
    film: '/media/trackmesh-film.mp4',
    links: [
      { kind: 'release', href: 'https://github.com/ege-ozel/trackmesh/releases/latest' },
      { kind: 'code', href: 'https://github.com/ege-ozel/trackmesh' },
    ],
  },
  {
    id: 'metronome',
    title: 'Chronobeat',
    placement: 'featured',
    device: 'desktop',
    accent: '#69D8CC',
    status: 'live',
    summary: {
      en: 'A practice metronome with subdivisions and polyrhythms that runs as a web app, an offline PWA and a Windows desktop app.',
      tr: 'Alt bölümler ve poliritimlerle çalışan bir pratik metronomu; web uygulaması, çevrimdışı PWA ve Windows masaüstü uygulaması olarak çalışır.',
    },
    myPart: {
      en: 'Solo project: audio scheduling, canvas visualisers, sound management and the UI.',
      tr: 'Tek kişilik proje: ses zamanlaması, canvas görselleştiricileri, ses yönetimi ve arayüz.',
    },
    notes: {
      challenge: {
        en: 'Browser timers drift. A metronome cannot.',
        tr: 'Tarayıcı zamanlayıcıları gecikebilir; metronomun ritmini koruması gerekir.',
      },
      approach: {
        en: 'Clicks are scheduled ahead on the AudioContext clock from a worker tick, and beat times are accumulated instead of re-measured. After a stall it skips missed beats rather than playing a burst. Visuals are a pure function of the heard time, drawn on canvas from cached sprites. One TypeScript codebase without a UI framework ships to web, PWA and Tauri.',
        tr: 'Vuruşlar bir worker tick’inden AudioContext saatine önceden planlanır; vuruş zamanları yeniden ölçülmez, toplanarak ilerler. Takılmadan sonra kaçan vuruşlar topluca çalınmaz, atlanır. Görseller duyulan zamanın saf fonksiyonudur ve önbelleğe alınmış sprite’larla canvas’a çizilir. UI framework’ü olmayan tek bir TypeScript kod tabanı web, PWA ve Tauri’ye çıkar.',
      },
      status: {
        en: 'Live on the web; the Android release is in progress.',
        tr: 'Web’de yayında; Android sürümü hazırlanıyor.',
      },
    },
    tags: ['TypeScript', 'Web Audio API', 'Canvas', 'Vite', 'PWA', 'Tauri 2'],
    poster: {
      base: '/media/metronome',
      alt: {
        en: 'Chronobeat playing in 4/4 at 120 BPM: a circular beat visualiser above the tempo dial.',
        tr: '4/4 ve 120 BPM’de çalan Chronobeat: tempo kadranının üstünde dairesel vuruş görselleştiricisi.',
      },
    },
    shots: [
      {
        base: '/media/metronome-poly',
        alt: {
          en: 'Polyrhythm view: a triangle and a square of beats sharing one bar.',
          tr: 'Poliritim görünümü: aynı ölçüyü paylaşan üç ve dört vuruşlu iki şekil.',
        },
      },
      {
        base: '/media/metronome-dial',
        alt: {
          en: 'The tempo dial at 120 BPM with timer, tap tempo, time signature and sound buttons.',
          tr: '120 BPM’de tempo kadranı; zamanlayıcı, tempo tutma, ölçü ve ses düğmeleriyle.',
        },
      },
    ],
    links: [
      { kind: 'demo', href: 'https://ege-ozel.github.io/metronome/' },
      { kind: 'code', href: 'https://github.com/ege-ozel/metronome' },
    ],
  },
  {
    id: 'desktuk',
    title: 'DeskTuk',
    placement: 'more',
    device: 'desktop',
    accent: '#E8B86B',
    status: 'inDevelopment',
    summary: {
      en: 'Groups Windows desktop files into movable circles that open on hover. Files stay where they are; circles only hold references to them.',
      tr: 'Windows masaüstündeki dosyaları üzerine gelince açılan, taşınabilir çemberlerde toplar. Dosyalar yerinde kalır; çemberler yalnızca onlara referans tutar.',
    },
    myPart: {
      en: 'Solo project: product idea, desktop window hosting, Explorer-matching icons and file opening, DPI handling and the installer.',
      tr: 'Tek kişilik proje: ürün fikri, masaüstü pencere yerleşimi, Explorer ile aynı simgeler ve dosya açma, DPI yönetimi ve kurulum dosyası.',
    },
    notes: {
      challenge: {
        en: 'Living on the Windows desktop next to Explorer’s own icons without fighting it: z-order, Show desktop and per-monitor DPI.',
        tr: 'Windows masaüstünde Explorer’ın kendi simgelerinin yanında, onunla çatışmadan yaşamak: pencere sırası, Masaüstünü göster ve monitör başına DPI.',
      },
      approach: {
        en: 'Written in Rust against the raw Win32 API, with no GUI framework or WebView. Items open through ShellExecuteEx exactly as Explorer would and are only referenced by path, never moved, renamed or changed. The way the window attaches to the desktop is swappable, so different hosting strategies can be compared.',
        tr: 'GUI framework’ü ya da WebView olmadan, doğrudan Win32 API ile Rust’ta yazıldı. Öğeler Explorer’ın yaptığı gibi ShellExecuteEx ile açılır ve yalnızca yollarıyla referans alınır; asla taşınmaz, yeniden adlandırılmaz ya da değiştirilmez. Pencerenin masaüstüne bağlanma biçimi değiştirilebilir; böylece farklı yerleşim stratejileri karşılaştırılabilir.',
      },
      status: {
        en: 'Builds, unit tests and fixture checks pass; the manual checks of the circles view are not finished yet.',
        tr: 'Derleme, birim testleri ve fixture kontrolleri geçiyor; çember görünümünün elle yapılan kontrolleri henüz bitmedi.',
      },
    },
    tags: ['Rust', 'Win32 API', 'Windows Shell'],
    poster: {
      base: '/media/desktuk',
      alt: {
        en: 'DeskTuk on the desktop: the Music circle open with eight files around a search field, Recent and Apps circles on the left, the DeskTuk panel on the right.',
        tr: 'Masaüstünde DeskTuk: arama alanının çevresinde sekiz dosyayla açık Music dairesi, solda Recent ve Apps daireleri, sağda DeskTuk paneli.',
      },
    },
    links: [{ kind: 'code', href: 'https://github.com/ege-ozel/desktuk' }],
  },
  {
    id: 'pdf-reader',
    title: 'PDF Reader',
    placement: 'more',
    device: 'desktop',
    accent: '#8AB4F8',
    status: 'inDevelopment',
    summary: {
      en: 'A lightweight PDF and Word reader for Windows and Android that only renders the pages in view and caps canvas memory.',
      tr: 'Windows ve Android için yalnızca görünen sayfaları çizen ve canvas belleğini sınırlayan hafif bir PDF ve Word okuyucu.',
    },
    myPart: { en: 'Solo project.', tr: 'Tek kişilik proje.' },
    tags: ['Tauri 2', 'JavaScript', 'PDF.js', 'Rust', 'Vitest'],
    poster: {
      base: '/media/pdf-reader',
      alt: {
        en: 'PDF Reader with a book open and the word “rabbit” found and highlighted.',
        tr: 'Bir kitap açıkken “rabbit” sözcüğünü bulup vurgulayan PDF Reader.',
      },
    },
    links: [{ kind: 'code', href: 'https://github.com/ege-ozel/pdf-reader' }],
  },
  {
    id: 'woodcraft',
    title: 'Woodcraft 3D Workshop',
    placement: 'more',
    device: 'desktop',
    accent: '#D9A066',
    status: 'prototype',
    summary: {
      en: 'A browser-based woodworking modeler: build furniture from typed wood parts that snap together at connection points.',
      tr: 'Tarayıcıda çalışan ahşap modelleme aracı: farklı ahşap parçaları bağlantı noktalarından birleştirerek mobilya tasarlanabilir.',
    },
    myPart: {
      en: 'Solo project: engine choice, data model, snapping logic, the React Three Fiber scene and the UI.',
      tr: 'Tek kişilik proje: motor seçimi, veri modeli, yakalama mantığı, React Three Fiber sahnesi ve arayüz.',
    },
    tags: ['React', 'TypeScript', 'Three.js', 'React Three Fiber', 'Zustand', 'Vitest'],
    poster: {
      base: '/media/woodcraft',
      alt: {
        en: 'Woodcraft scene with wooden boards and a dowel on a grid, green connection points marked on one board.',
        tr: 'Izgara üzerinde ahşap tahtalar ve bir çubuk; bir tahtada yeşil bağlantı noktaları işaretli Woodcraft sahnesi.',
      },
    },
    links: [
      { kind: 'demo', href: 'https://ege-ozel.github.io/woodcraft-prototype/' },
      { kind: 'code', href: 'https://github.com/ege-ozel/woodcraft-prototype' },
    ],
  },
  {
    id: 'voice-type',
    title: 'VoiceType',
    placement: 'more',
    device: 'desktop',
    accent: '#2EF2D0',
    status: 'live',
    summary: {
      en: 'Press a hotkey, speak, and the text is pasted into the focused window. A single ~460 KB Rust app using OpenAI speech-to-text, good with mixed Turkish and English.',
      tr: 'Kısayola bas, konuş; metin odaktaki pencereye yapıştırılır. OpenAI konuşmadan metne servisini kullanan, karışık Türkçe ve İngilizceyi iyi işleyen ~460 KB’lık tek bir Rust uygulaması.',
    },
    myPart: { en: 'Solo project.', tr: 'Tek kişilik proje.' },
    tags: ['Rust', 'Windows', 'OpenAI API'],
    poster: {
      base: '/media/voice-type',
      alt: {
        en: 'VoiceType’s microphone badge in four states: ready, listening, transcribing and pasted.',
        tr: 'VoiceType’ın mikrofon rozeti dört durumda: hazır, dinliyor, yazıya döküyor ve yapıştırıldı.',
      },
    },
    links: [{ kind: 'code', href: 'https://github.com/ege-ozel/voice-type' }],
  },
  {
    id: 'concept-site',
    title: 'Concept site',
    placement: 'more',
    device: 'desktop',
    accent: '#C9A227',
    summary: {
      en: 'A personal site design for an economics writer: desk, lab and card layouts sharing one settings sheet and theme picker.',
      tr: 'Bir ekonomi yazarı için kişisel site tasarımı: tek bir ayar paneli ve tema seçiciyi paylaşan masa, laboratuvar ve kart düzenleri.',
    },
    myPart: { en: 'Solo project: design and build.', tr: 'Tek kişilik proje: tasarım ve geliştirme.' },
    tags: ['HTML', 'CSS', 'JavaScript'],
    poster: {
      base: '/media/concept-site',
      alt: {
        en: 'Concept site Macro Notes: a large serif title above a chart of interest rates, the dollar, inflation and unemployment.',
        tr: 'Macro Notes konsept sitesi: büyük serifli bir başlığın altında faiz, dolar, enflasyon ve işsizlik grafiği.',
      },
    },
    links: [
      { kind: 'demo', href: 'https://ege-ozel.github.io/macro-notes/' },
      { kind: 'code', href: 'https://github.com/ege-ozel/macro-notes' },
    ],
  },
  {
    id: 'trackmesh-film',
    title: 'TrackMesh product film',
    placement: 'film',
    device: 'desktop',
    accent: '#7FDCB4',
    summary: {
      en: 'A 30-second product film made in Blender: two studios, the real app screens inside the scene, split-screen link shots, in horizontal and vertical cuts.',
      tr: 'Blender’da hazırlanan 30 saniyelik ürün filmi: iki stüdyo, sahnenin içinde uygulamanın gerçek ekranları, bölünmüş ekran bağlantı planları; yatay ve dikey kurgu.',
    },
    myPart: {
      en: 'Solo project: scenes, lighting, cameras, screen captures, edit and render pipeline.',
      tr: 'Tek kişilik proje: sahneler, ışık, kameralar, ekran kayıtları, kurgu ve render hattı.',
    },
    tags: ['Blender', 'Python', 'Playwright', 'FFmpeg'],
    poster: null,
    links: [{ kind: 'code', href: 'https://github.com/ege-ozel/track-mesh-blender-product-video' }],
  },
];

export const featuredProjects = projects.filter((p) => p.placement === 'featured');
export const moreProjects = projects.filter((p) => p.placement === 'more');

/** Links that let a visitor open or install the project, not only read its code. */
const SHIPPED: readonly LinkKind[] = ['demo', 'app', 'site', 'release', 'marketplace'];

/** How many projects a visitor can open or download right now. */
export const shippedCount = projects.filter((p) => p.links.some((l) => SHIPPED.includes(l.kind))).length;
