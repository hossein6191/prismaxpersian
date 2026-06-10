// Tiny i18n — no library needed. Static nodes use [data-i18n], dynamic
// strings come from t(). Switching language flips dir for RTL and
// re-fires rendering via the "langchange" event.

(function () {
  const I18N = {
    en: {
      'brand.suffix': 'Tracker',

      'hero.eyebrow': 'WEEKLY SIGNAL',
      'hero.title': 'Who is amplifying PrismaX this week?',
      'hero.sub': 'Every post about PrismaX is tracked, scored and ranked. The board resets every Monday — same fight, new week.',
      'hero.resetIn': 'BOARD RESETS IN',
      'hero.cta1': 'Vote for best content',
      'hero.cta2': 'See the board',
      'time.d': 'D', 'time.h': 'H', 'time.m': 'M', 'time.s': 'S',

      'tele.tweets': 'TWEETS', 'tele.voices': 'VOICES',
      'tele.engagement': 'ENGAGEMENT', 'tele.votes': 'VOTES',
      'tele.sync': 'LAST SYNC', 'tele.demo': 'DEMO DATA',

      'lb.title': 'Weekly leaderboard',
      'lb.sub': 'Total engagement score per author. Likes, replies, quotes and reposts — weighted, summed, ranked.',
      'lb.posts': 'posts',

      'vote.title': 'Best content of the week',
      'vote.sub': 'One vote per person per week. You can move your vote until the board resets. The winner enters the Hall of Fame as the Community Pick.',
      'vote.btn': 'Vote', 'vote.btnVoted': 'Your pick',
      'vote.votesWord': 'votes',
      'vote.empty': 'No content tracked yet this week. Check back after the next sync.',

      'feed.title': 'Latest from the week',
      'feed.sub': 'Freshest tracked posts. Synced from the X API once a day.',
      'feed.empty': 'Nothing here yet — the week just started.',
      'feed.open': 'Open on X',

      'fame.title': 'Hall of Fame',
      'fame.sub': 'Every Monday the week is sealed: top three voices by score, plus the tweet the community voted for.',
      'fame.topVoices': 'TOP VOICES',
      'fame.communityPick': 'COMMUNITY PICK',
      'fame.votesWord': 'votes',
      'fame.empty': 'The first week is still running. Winners land here on Monday.',

      'how.title': 'How the tracker works',
      'how.c1tag': 'SYNC · DAILY', 'how.c1h': 'One pull per day',
      'how.c1p': 'The tracker calls the X API once every 24 hours and refreshes metrics for the current week. Light on rate limits, heavy on signal.',
      'how.c2tag': 'SCORE · WEIGHTED', 'how.c2h': 'Effort beats noise',
      'how.c2p': 'Reposts ×3, quotes ×2.5, replies ×2, likes ×1, plus 1 point per 1,000 views. Actions that take effort weigh more.',
      'how.c3tag': 'RESET · WEEKLY', 'how.c3h': 'Monday, clean slate',
      'how.c3p': 'Monday 00:00 UTC the week is archived to the Hall of Fame and the board starts from zero. Consistency wins over one viral day.',

      'about.title': 'What is PrismaX?',
      'about.sub': 'PrismaX is an AI robotics platform where people remotely operate real robots. Every session produces visual data that trains the models powering tomorrow\u2019s autonomous machines.',
      'about.f1h': 'Teleoperation',
      'about.f1p': 'Operators control real robot arms from anywhere through the browser.',
      'about.f2h': 'Data',
      'about.f2p': 'Each session captures high-quality visual data — the scarcest fuel in physical AI.',
      'about.f3h': 'Models',
      'about.f3p': 'Better data trains better models, which make teleoperation smoother. The loop closes.',
      'about.cta': 'Try the teleop platform',

      'footer.line1': 'Community-built tracker. Not an official PrismaX product.',
      'footer.reset': 'RESET: MON 00:00 UTC',
      'footer.sync': 'SYNC: 1×/DAY',

      'common.loading': 'Loading…',
      'toast.voteOk': 'Vote recorded',
      'toast.voteFail': 'Vote failed — try again',
    },

    fa: {
      'brand.suffix': 'ترکر',

      'hero.eyebrow': 'سیگنال هفتگی',
      'hero.title': 'این هفته کی صدای PrismaX رو بلندتر می‌کنه؟',
      'hero.sub': 'هر پستی درباره PrismaX رهگیری، امتیازدهی و رتبه‌بندی می‌شه. جدول هر دوشنبه صفر می‌شه — همون رقابت، هفته‌ی جدید.',
      'hero.resetIn': 'ریست جدول تا',
      'hero.cta1': 'به بهترین محتوا رأی بده',
      'hero.cta2': 'دیدن جدول',
      'time.d': 'روز', 'time.h': 'ساعت', 'time.m': 'دقیقه', 'time.s': 'ثانیه',

      'tele.tweets': 'توییت‌ها', 'tele.voices': 'صداها',
      'tele.engagement': 'تعامل', 'tele.votes': 'رأی‌ها',
      'tele.sync': 'آخرین سینک', 'tele.demo': 'دیتای نمونه',

      'lb.title': 'جدول امتیاز هفتگی',
      'lb.sub': 'مجموع امتیاز تعامل برای هر نویسنده. لایک، ریپلای، کوت و ریپست — وزن‌دهی، جمع و رتبه‌بندی می‌شن.',
      'lb.posts': 'پست',

      'vote.title': 'بهترین محتوای هفته',
      'vote.sub': 'هر نفر در هفته یک رأی داره و تا قبل از ریست می‌تونه رأیش رو جابه‌جا کنه. برنده به‌عنوان انتخاب کامیونیتی وارد تالار افتخار می‌شه.',
      'vote.btn': 'رأی بده', 'vote.btnVoted': 'انتخاب تو',
      'vote.votesWord': 'رأی',
      'vote.empty': 'این هفته هنوز محتوایی ثبت نشده. بعد از سینک بعدی دوباره سر بزن.',

      'feed.title': 'تازه‌های هفته',
      'feed.sub': 'جدیدترین پست‌های رهگیری‌شده. روزی یک بار از API ایکس سینک می‌شه.',
      'feed.empty': 'فعلاً چیزی اینجا نیست — هفته تازه شروع شده.',
      'feed.open': 'دیدن در X',

      'fame.title': 'تالار افتخار',
      'fame.sub': 'هر دوشنبه پرونده‌ی هفته بسته می‌شه: سه صدای برتر از نظر امتیاز، به‌علاوه توییتی که کامیونیتی بهش رأی داده.',
      'fame.topVoices': 'صداهای برتر',
      'fame.communityPick': 'انتخاب کامیونیتی',
      'fame.votesWord': 'رأی',
      'fame.empty': 'اولین هفته هنوز در جریانه. برنده‌ها دوشنبه اینجا ثبت می‌شن.',

      'how.title': 'این ترکر چطور کار می‌کنه؟',
      'how.c1tag': 'سینک · روزانه', 'how.c1h': 'روزی یک بار فچ',
      'how.c1p': 'ترکر هر ۲۴ ساعت یک بار API ایکس رو صدا می‌زنه و آمار هفته‌ی جاری رو تازه می‌کنه. سبک برای ریت‌لیمیت، پر از سیگنال.',
      'how.c2tag': 'امتیاز · وزن‌دار', 'how.c2h': 'تلاش از سروصدا مهم‌تره',
      'how.c2p': 'ریپست ×۳، کوت ×۲٫۵، ریپلای ×۲، لایک ×۱، به‌علاوه ۱ امتیاز به ازای هر ۱٬۰۰۰ بازدید. هر کاری که زحمت بیشتری داره، وزن بیشتری می‌گیره.',
      'how.c3tag': 'ریست · هفتگی', 'how.c3h': 'دوشنبه، از صفر',
      'how.c3p': 'دوشنبه ساعت ۰۰:۰۰ UTC هفته آرشیو می‌شه و جدول از صفر شروع می‌کنه. استمرار از یک روزِ وایرال مهم‌تره.',

      'about.title': 'PrismaX چیست؟',
      'about.sub': 'PrismaX یک پلتفرم رباتیک مبتنی بر هوش مصنوعیه که آدم‌ها از راه دور ربات‌های واقعی رو کنترل می‌کنن. هر جلسه دیتای تصویری تولید می‌کنه که مدل‌های ربات‌های خودکار آینده رو آموزش می‌ده.',
      'about.f1h': 'تله‌اپریشن',
      'about.f1p': 'اپراتورها از هر جای دنیا و فقط با مرورگر، بازوهای رباتیک واقعی رو کنترل می‌کنن.',
      'about.f2h': 'دیتا',
      'about.f2p': 'هر جلسه دیتای تصویری باکیفیت ثبت می‌کنه — کمیاب‌ترین سوخت در هوش مصنوعی فیزیکی.',
      'about.f3h': 'مدل‌ها',
      'about.f3p': 'دیتای بهتر، مدل بهتر می‌سازه و مدل بهتر تله‌اپریشن رو روان‌تر می‌کنه. چرخه کامل می‌شه.',
      'about.cta': 'پلتفرم تله‌اپ رو امتحان کن',

      'footer.line1': 'این ترکر رو کامیونیتی ساخته و محصول رسمی PrismaX نیست.',
      'footer.reset': 'ریست: دوشنبه ۰۰:۰۰ UTC',
      'footer.sync': 'سینک: روزی ۱ بار',

      'common.loading': 'در حال بارگذاری…',
      'toast.voteOk': 'رأیت ثبت شد',
      'toast.voteFail': 'رأی ثبت نشد — دوباره امتحان کن',
    },
  };

  let LANG = localStorage.getItem('px_lang') || 'en';

  function t(key) {
    return I18N[LANG]?.[key] ?? I18N.en[key] ?? key;
  }

  function applyLang(lang) {
    LANG = I18N[lang] ? lang : 'en';
    localStorage.setItem('px_lang', LANG);

    const html = document.documentElement;
    html.lang = LANG;
    html.dir = LANG === 'fa' ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('.lang-toggle button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.lang === LANG);
    });

    window.dispatchEvent(new CustomEvent('langchange', { detail: LANG }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.lang-toggle button').forEach((b) => {
      b.addEventListener('click', () => applyLang(b.dataset.lang));
    });
    applyLang(LANG);
  });

  window.t = t;
  window.getLang = () => LANG;
})();
