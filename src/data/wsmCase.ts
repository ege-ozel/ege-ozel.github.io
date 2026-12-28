import type { Text } from '../types';

/**
 * Copy for /projects/wsm/ and /tr/projects/wsm/.
 *
 * Checked on 28 December 2026 against version 0.32.0 of the extension
 * (github.com/ege-ozel/workspace-agent-session-manager): README.md, CHANGELOG.md, package.json and
 * the test run. Re-check them before changing a number.
 */

interface Point {
  title: Text;
  body: Text;
}

export const sections: Array<{ id: string; title: Text }> = [
  { id: 'problem', title: { en: 'The problem', tr: 'Sorun' } },
  { id: 'demo', title: { en: 'See it work', tr: 'Çalışırken görün' } },
  { id: 'solution', title: { en: 'How it works', tr: 'Nasıl çalışıyor' } },
  { id: 'hard', title: { en: 'What was hard, and how I solved it', tr: 'Zor olanlar ve çözümleri' } },
  { id: 'tradeoffs', title: { en: 'Trade-offs', tr: 'Bilinçli ödünler' } },
  { id: 'status', title: { en: 'Status', tr: 'Durum' } },
  { id: 'contact', title: { en: 'Work with me', tr: 'Birlikte çalışalım' } },
];

export const meta = {
  title: {
    en: 'Workspace Agent Session Manager — Case study · Ege Özel',
    tr: 'Workspace Agent Session Manager — Vaka çalışması · Ege Özel',
  },
  description: {
    en: 'Case study: a VS Code extension that brings the Claude Code and Codex sessions of every project into one place, with a readable panel for each conversation and live usage limits.',
    tr: 'Vaka çalışması: her projenin Claude Code ve Codex oturumlarını tek yerde toplayan, her konuşmayı okunur bir panelde açan ve kullanım sınırlarını gösteren VS Code eklentisi.',
  },
} satisfies Record<string, Text>;

export const intro = {
  title: 'Workspace Agent Session Manager',
  lead: {
    en: 'A VS Code extension that brings the Claude Code and Codex sessions of all your projects into one place, and shows how much of your limits they have used.',
    tr: 'Tüm projelerinizdeki Claude Code ve Codex oturumlarını tek yerde toplayan ve sınırlarınızın ne kadarını kullandıklarını gösteren bir VS Code eklentisi.',
  },
  facts: [
    { label: { en: 'Role', tr: 'Rol' }, value: { en: 'Solo: design, code, release', tr: 'Tek kişi: tasarım, kod, yayın' } },
    { label: { en: 'Stack', tr: 'Teknoloji' }, value: { en: 'TypeScript · VS Code Extension API · Node.js', tr: 'TypeScript · VS Code Extension API · Node.js' } },
    { label: { en: 'Tests', tr: 'Testler' }, value: { en: '201 automated tests', tr: '201 otomatik test' } },
    { label: { en: 'Status', tr: 'Durum' }, value: { en: 'Finished and maintained', tr: 'Tamamlandı, bakımı sürüyor' } },
  ],
} satisfies { title: string; lead: Text; facts: Array<{ label: Text; value: Text }> };

export const problem = {
  body: [
    {
      en: 'I work in several repositories at once, with more than one coding agent. Each session lived in its own terminal, and every terminal looked the same.',
      tr: 'Aynı anda birkaç depoda, birden fazla kodlama ajanıyla çalışıyorum. Her oturum kendi terminalindeydi ve bütün terminaller birbirine benziyordu.',
    },
  ],
  points: [
    {
      title: { en: 'Sessions got lost', tr: 'Oturumlar kayboluyordu' },
      body: {
        en: 'In a workspace with several folders, the Claude Code panel lists only the first folder’s sessions.',
        tr: 'Birden fazla klasörlü bir çalışma alanında Claude Code paneli yalnızca ilk klasörün oturumlarını listeliyor.',
      },
    },
    {
      title: { en: 'Limits came as a surprise', tr: 'Sınırlar sürpriz oluyordu' },
      body: {
        en: 'Context, five-hour and weekly use were in different places for each agent, or not visible at all.',
        tr: 'Bağlam, beş saatlik ve haftalık kullanım her ajanda başka yerdeydi ya da hiç görünmüyordu.',
      },
    },
    {
      title: { en: 'Long answers were hard to read', tr: 'Uzun cevaplar zor okunuyordu' },
      body: {
        en: 'Tables, code changes and pictures do not fit well in a terminal.',
        tr: 'Tablolar, kod değişiklikleri ve görseller terminale iyi sığmıyor.',
      },
    },
  ] satisfies Point[],
};

export const demo = {
  intro: {
    en: 'Four sessions from two projects open side by side, then new replies arrive in three of them.',
    tr: 'İki projeden dört oturum yan yana açılıyor, ardından üçüne yeni cevaplar geliyor.',
  },
  video: '/media/wsm-case/panels.mp4',
  poster: '/media/wsm-case/panels.webp',
  label: {
    en: 'Screen recording, no sound: four agent sessions open as panels in VS Code and receive replies.',
    tr: 'Sessiz ekran kaydı: VS Code’da dört ajan oturumu panel olarak açılıyor ve cevap alıyor.',
  },
  caption: {
    en: 'The real extension with made-up sessions. 19 seconds, no sound; the opening is sped up.',
    tr: 'Gerçek eklenti, uydurma oturumlar. 19 saniye, sessiz; açılış kısmı hızlandırıldı.',
  },
};

export const solution = {
  intro: {
    en: 'The agents already write every session to files on disk. The extension reads those files and turns them into one list, one set of meters and one panel per conversation.',
    tr: 'Ajanlar her oturumu zaten diskteki dosyalara yazıyor. Eklenti bu dosyaları okuyup tek bir listeye, tek bir gösterge takımına ve konuşma başına bir panele dönüştürüyor.',
  },
  diagram: {
    label: {
      en: 'Diagram: the agents write session files on this computer; the extension reads them and shows them in VS Code. A message you type goes back through the agent’s own program.',
      tr: 'Diyagram: ajanlar oturum dosyalarını bu bilgisayara yazar; eklenti bunları okuyup VS Code’da gösterir. Yazdığınız mesaj ajanın kendi programı üzerinden geri gider.',
    },
    nodes: [
      {
        role: { en: 'On your computer', tr: 'Bilgisayarınızda' },
        title: { en: 'Session files', tr: 'Oturum dosyaları' },
        body: { en: 'Written by Claude Code and Codex', tr: 'Claude Code ve Codex yazar' },
      },
      {
        role: { en: 'No network requests', tr: 'Ağ isteği yok' },
        title: { en: 'The extension', tr: 'Eklenti' },
        body: { en: 'One reader per agent, one shared model', tr: 'Ajan başına bir okuyucu, ortak tek model' },
      },
      {
        role: { en: 'In VS Code', tr: 'VS Code’da' },
        title: { en: 'List, meters, panels', tr: 'Liste, göstergeler, paneller' },
        body: { en: 'Your reply goes back through the agent’s own program', tr: 'Cevabınız ajanın kendi programı üzerinden geri gider' },
      },
    ],
    wires: [
      { en: 'new lines', tr: 'yeni satırlar' },
      { en: 'live updates', tr: 'canlı güncelleme' },
    ],
  },
} satisfies {
  intro: Text;
  diagram: { label: Text; nodes: Array<{ role: Text; title: Text; body: Text }>; wires: Text[] };
};

export const hard: Point[] = [
  {
    title: { en: 'A message must never reach the wrong place', tr: 'Mesaj asla yanlış yere gitmemeli' },
    body: {
      en: 'Terminals can close, switch sessions or open a permission question while you type. The panel sends only to a terminal it has matched to the same session, and it holds your message while Claude shows a permission prompt or a menu.',
      tr: 'Siz yazarken terminal kapanabilir, başka oturuma geçebilir ya da izin sorabilir. Panel yalnızca aynı oturumla eşleştirdiği terminale gönderir; Claude izin sorarken ya da menü açıkken mesajınızı bekletir.',
    },
  },
  {
    title: { en: '“Sent” is not “received”', tr: '“Gönderildi”, “ulaştı” demek değil' },
    body: {
      en: 'A terminal gives no receipt. The panel marks a message as delivered only when it appears in the agent’s own session file. Until then it says so, and it never sends it twice by itself.',
      tr: 'Terminal alındı bilgisi vermiyor. Panel bir mesajı ancak ajanın kendi oturum dosyasında görünce ulaşmış sayar. O ana kadar bunu belirtir ve mesajı kendiliğinden ikinci kez göndermez.',
    },
  },
  {
    title: { en: 'Conversations grow very large', tr: 'Konuşmalar çok büyüyor' },
    body: {
      en: 'One long session was a 134 MB file. The reader skips the parts it does not need, so opening it went from about 0.85 to 0.35 seconds. The panel then loads the last 200 items first.',
      tr: 'Uzun bir oturum 134 MB’lık bir dosyaydı. Okuyucu gereksiz kısımları atladığı için açılış yaklaşık 0,85 saniyeden 0,35 saniyeye indi. Panel de önce son 200 öğeyi yükler.',
    },
  },
  {
    title: { en: 'Numbers can be old', tr: 'Sayılar eski olabilir' },
    body: {
      en: 'Agents report their limits at different times. An old reading gets a “~” and an unknown one shows “—”, so a guess never looks like a fact.',
      tr: 'Ajanlar sınırlarını farklı zamanlarda bildiriyor. Eski bir ölçüm “~” ile, bilinmeyen “—” ile gösterilir; böylece tahmin, kesin bilgi gibi görünmez.',
    },
  },
];

export const tradeoffs: Point[] = [
  {
    title: { en: 'Files, not an official interface', tr: 'Resmî arayüz değil, dosyalar' },
    body: {
      en: 'It works without keys or servers, but a change in an agent’s file format can break something until I update the extension.',
      tr: 'Anahtar ya da sunucu gerekmiyor; ama ajanın dosya biçimi değişirse ben eklentiyi güncelleyene kadar bir şey bozulabilir.',
    },
  },
  {
    title: { en: 'Windows first', tr: 'Önce Windows' },
    body: {
      en: 'Developed and tested on Windows. On macOS and Linux, detecting open Codex sessions is less exact.',
      tr: 'Windows’ta geliştirildi ve test edildi. macOS ve Linux’ta açık Codex oturumlarını algılama daha az kesin.',
    },
  },
  {
    title: { en: 'No runtime dependencies', tr: 'Çalışma zamanı bağımlılığı yok' },
    body: {
      en: 'I wrote the Markdown and code display myself. That is more code to maintain, but nothing from others runs next to your sessions.',
      tr: 'Markdown ve kod gösterimini kendim yazdım. Bakımı daha fazla iş, ama oturumlarınızın yanında başkasının kodu çalışmıyor.',
    },
  },
];

export const status: Text = {
  en: 'The extension is on the VS Code Marketplace and its source is public. It does what I set out to build, so no large new features are planned; I still fix bugs and follow changes in the agents’ files.',
  tr: 'Eklenti VS Code Marketplace’te, kaynak kodu da herkese açık. Yapmak istediğim işi yapıyor; bu yüzden büyük yeni özellik planlamıyorum. Hataları düzeltmeyi ve ajanların dosyalarındaki değişiklikleri izlemeyi sürdürüyorum.',
};
