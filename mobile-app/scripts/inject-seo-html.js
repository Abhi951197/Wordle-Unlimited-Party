const fs = require('fs');
const path = require('path');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const SITE_URL = 'https://wordle-unlimited-party.vercel.app';
const SITE_NAME = 'Wordle Unlimited Party';
const SITE_TITLE = 'Wordle Unlimited Party – Multiplayer Word Game';
const SITE_DESCRIPTION = 'Play unlimited Wordle with friends. Create a room, share a code, and solve on a shared board or play on your own.';

const websiteStructuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  alternateName: 'Wordle Party',
  url: `${SITE_URL}/`,
};

// Expo can emit the selected attributes in either order. Keep the metadata the
// route already exported rather than replacing it with the homepage defaults.
function keepFirstOrInsert(html, pattern, fallback) {
  const head = html.match(/<head(?:\s[^>]*)?>[\s\S]*?<\/head>/i);
  if (!head) throw new Error('Expo export is missing a head element');
  let seen = false;
  const next = head[0].replace(pattern, tag => {
    if (seen) return '';
    seen = true;
    return tag;
  });
  return html.slice(0, head.index)
    + (seen || !fallback ? next : next.replace(/<\/head>/i, fallback + '</head>'))
    + html.slice(head.index + head[0].length);
}

function metaPattern(attr, value) {
  const literal = value.replace(/[.*+?^$(){}|\[\]\\]/g, '\\$&');
  return new RegExp(`<meta\\b(?=[^>]*\\s${attr}\\s*=\\s*["']${literal}["'])[^>]*>`, 'gi');
}

function ensureHeadSignals(html) {
  html = keepFirstOrInsert(html, /<title\b[^>]*>[\s\S]*?<\/title>/gi, `<title>${SITE_TITLE}</title>`);
  html = keepFirstOrInsert(html, metaPattern('name', 'description'), `<meta name="description" content="${SITE_DESCRIPTION}">`);
  html = keepFirstOrInsert(html, metaPattern('name', 'application-name'), `<meta name="application-name" content="${SITE_NAME}">`);
  html = keepFirstOrInsert(html, metaPattern('property', 'og:site_name'), `<meta property="og:site_name" content="${SITE_NAME}">`);
  html = keepFirstOrInsert(html, metaPattern('property', 'og:title'), `<meta property="og:title" content="${SITE_TITLE}">`);
  html = keepFirstOrInsert(html, metaPattern('property', 'og:description'), `<meta property="og:description" content="${SITE_DESCRIPTION}">`);
  html = keepFirstOrInsert(html, /<link\b(?=[^>]*\srel\s*=\s*["']canonical["'])[^>]*>/gi);

  if (!html.includes('"@type":"WebSite"') && !html.includes('"@type": "WebSite"')) {
    html = html.replace(
      '</head>',
      `<script type="application/ld+json">${JSON.stringify(websiteStructuredData)}</script></head>`
    );
  }

  return html;
}

const pages = [
  {
    files: ['index.html', path.join('(tabs)', 'index.html')],
    label: 'Wordle Unlimited Party overview',
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Wordle Unlimited Party overview">
  <header class="seo-hero">
    <h1>Wordle Unlimited Party</h1>
    <p>Play unlimited Wordle with friends. Create a room, share a code, and solve on a shared board or play on your own.</p>
  </header>
  <section>
    <h2>Game Modes</h2>
    <p>Choose solo mode for a classic unlimited Wordle game, or party mode to play with friends using shared boards, private boards, room codes, and invite links.</p>
  </section>
  <section>
    <h2>How to Play</h2>
    <p>Guess the hidden five-letter word. Green letters are correct, yellow letters are in the word but placed differently, and dark letters are not in the answer.</p>
  </section>
  <section>
    <h2>Features</h2>
    <ul>
      <li>Unlimited Wordle puzzles with no login required.</li>
      <li>Real-time multiplayer party rooms for friends.</li>
      <li>Shared boards, individual boards, hints, answer meanings, and statistics.</li>
      <li>Multiple difficulty levels for casual and serious word game players.</li>
    </ul>
  </section>
  <section>
    <h2>More Pages</h2>
    <ul>
      <li><a href="/how-to-play">How to Play</a></li>
      <li><a href="/features">Features</a></li>
      <li><a href="/leaderboard">Leaderboard</a></li>
      <li><a href="/privacy">Privacy Policy</a></li>
      <li><a href="/terms">Terms of Use</a></li>
      <li><a href="/contact">Contact</a></li>
    </ul>
  </section>
</main>`,
  },
  {
    files: ['how-to-play.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="How to Play Wordle Unlimited Party">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>How to Play Wordle Unlimited Party</h1><p>Learn the clues, choose what to play, and make your next guess count.</p></header>
  <section><h2>Start with five letters</h2><p>Enter a valid five-letter word, then submit it. Each tile shows what you learned. A correct letter can still be in the wrong position.</p></section>
  <section><h2>Use the clues</h2><p>Use green letters in the same positions and try yellow letters elsewhere. With repeated letters, the clues also reflect how many copies are in the answer.</p></section>
  <section><h2>Choose your mode</h2><p>Start a solo puzzle, try the daily word, or share a room code with friends. In a party room you can solve together on a shared board or play individual boards.</p></section>
  <section><h2>Learn from the answer</h2><p>Try a hint if you get stuck. After the puzzle, check the answer and its meaning. Higher difficulties restrict guesses or give you fewer tries.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
  {
    files: ['features.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Features">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>Features</h1><p>Unlimited solo puzzles, a daily word, and party rooms you can share with friends.</p></header>
  <section><h2>Solo or daily</h2><p>Start a fresh puzzle whenever you like, or choose the daily word for one shared challenge.</p></section>
  <section><h2>Rooms by code or link</h2><p>Create a room, then send friends the code or invite link. They can join in their browser without installing anything.</p></section>
  <section><h2>Shared or individual boards</h2><p>Solve one board together or let everyone guess on their own board while staying in the same room.</p></section>
  <section><h2>More than a green square</h2><p>Choose a difficulty, use a hint when you need one, and read the answer’s meaning after the puzzle.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
  {
    files: ['leaderboard.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Leaderboard">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>Leaderboard</h1><p>See who’s leading this week or all time, and learn how wins turn into points.</p></header>
  <section><h2>How to get ranked</h2><p>Choose a public username in the game, then complete puzzles. No account login is required; your profile is remembered on this device.</p></section>
  <section><h2>How scoring works</h2><p>Wins earn base points by difficulty, plus efficiency and no-hint bonuses. Hint-assisted games still count but may earn less.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
  {
    files: ['privacy.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Privacy Policy">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>Privacy Policy</h1><p>How the game uses gameplay data, room information, analytics, and local storage.</p></header>
  <section><h2>Information we use</h2><p>The app uses basic gameplay information such as guesses, room codes, player names, selected emoji, difficulty, and statistics to run the game.</p></section>
  <section><h2>Local storage</h2><p>Recent rooms, settings, and statistics may be stored on your device so the app can remember your preferences.</p></section>
  <section><h2>Analytics and hosting</h2><p>The website may use Vercel Analytics and hosting logs to understand visits, performance, and errors. These tools help improve the app.</p></section>
  <section><h2>Microphone access</h2><p>Voice is not currently available on the live game. Where voice is offered, it uses LiveKit and the app requests microphone access only when you choose to join voice.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
  {
    files: ['terms.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Terms of Use">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>Terms of Use</h1><p>The terms for playing solo or with friends, using party rooms, and playing fairly.</p></header>
  <section><h2>Use of the app</h2><p>Wordle Unlimited Party is provided as an online word game for entertainment and learning. You may play solo or with friends in party rooms.</p></section>
  <section><h2>Player conduct</h2><p>Use respectful names and messages in party rooms and, if voice is available, respectful communication there too. Do not abuse rooms, spam, or disrupt other players.</p></section>
  <section><h2>Availability</h2><p>The app may change, go offline, or reset in-memory rooms during maintenance, deployments, or hosting interruptions.</p></section>
  <section><h2>No warranty</h2><p>The game is provided as-is. Statistics, rooms, and voice sessions, where available, are best-effort features and may not always be available.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
  {
    files: ['contact.html'],
    html: String.raw`
<main id="seo-content" class="seo-content" aria-label="Contact">
  <nav aria-label="Game navigation">
    <a href="/">Play</a> <a href="/how-to-play">Guide</a> <a href="/features">Features</a> <a href="/leaderboard">Rankings</a>
  </nav>
  <header class="seo-hero"><h1>Contact</h1><p>A guide to reporting a bug or sharing an idea about Wordle Unlimited Party.</p></header>
  <section><h2>What should be better?</h2><p>Tell the person who shared the game with you what felt confusing or what you expected to happen. A specific example is more useful than a general rating.</p></section>
  <section><h2>What to include in a bug report</h2><p>Include your device, browser, game mode, the steps leading up to the issue, and what you expected. A screenshot can help.</p></section>
  <section><h2>Keep private details out</h2><p>Leave sign-in information, private chat, and active room codes out of screenshots or feedback you share publicly.</p></section>
  <footer><a href="/contact">Feedback</a> <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></footer>
</main>`,
  },
];

const seoStyle = String.raw`
<style id="seo-content-style">
  .seo-content{box-sizing:border-box;background:#071610;color:#f0fff6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.6;padding:24px 16px;max-width:1060px;margin:0 auto}
  .seo-content *{box-sizing:border-box}
  .seo-content h1{font-size:clamp(32px,6vw,56px);line-height:1.08;margin:0 0 12px;font-weight:850;letter-spacing:-.035em}
  .seo-content h2{font-size:19px;margin:0 0 7px;font-weight:800}
  .seo-content p{font-size:16px;margin:0 0 7px;color:#c3dbcd}
  .seo-content nav,.seo-content footer{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
  .seo-content footer{margin:14px 0 0}
  .seo-content a{display:inline-block;color:#a5f5c1;font-weight:760;padding:8px 10px}
  .seo-content a:focus-visible{outline:2px solid #a5f5c1;outline-offset:2px}
  .seo-content ul{margin:8px 0 0;padding-left:22px;color:#c3dbcd}
  .seo-content li{margin:6px 0}
  .seo-content section,.seo-hero{background:#10281f;border:1px solid #29463a;padding:17px;border-radius:14px;margin-bottom:12px}
  .seo-hero{padding:24px;border-radius:20px}
  .js-ready .seo-content{display:none}
</style>`;

const hideAfterHydrationScript = String.raw`
<script id="seo-content-hydration-guard">
  document.documentElement.classList.add('js-ready');
</script>`;

for (const page of pages) {
  for (const relativeFile of page.files) {
    const filePath = path.join(DIST_DIR, relativeFile);
    if (!fs.existsSync(filePath)) continue;

    let html = fs.readFileSync(filePath, 'utf8');
    html = ensureHeadSignals(html);
    html = html
      .replace(/<main id="seo-content"[\s\S]*?<\/main>/, '')
      .replace(/<style id="seo-content-style">[\s\S]*?<\/style>/, '')
      .replace(/<script id="seo-content-hydration-guard">[\s\S]*?<\/script>/, '');

    if (!html.includes('<div id="root"')) {
      throw new Error(`Could not find root element in ${relativeFile}`);
    }

    html = html.replace('</head>', `${seoStyle}</head>`);
    html = html.replace('<div id="root"', `${page.html}<div id="root"`);
    html = html.replace('</body>', `${hideAfterHydrationScript}</body>`);
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`Injected semantic SEO HTML into ${relativeFile}`);
  }
}

// Vercel's static 404 handler expects this name. Keep Expo's output as well.
const expoNotFound = path.join(DIST_DIR, '+not-found.html');
if (fs.existsSync(expoNotFound)) fs.copyFileSync(expoNotFound, path.join(DIST_DIR, '404.html'));
