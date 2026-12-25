/**
 * 6 款高辨识度圣诞礼物图鉴、3D 礼盒配色、防挫败抽取与 localStorage 收藏夹持久化。
 */

const STORAGE_KEY = 'ar_santa_gift_bag_v1';

export const GIFT_CATALOG = [
  {
    id: 'rudolph_bell',
    name: '鲁道夫的红鼻铃铛',
    rarity: 'common',
    rarityLabel: '普通',
    weight: 22,
    kicker: '经典红金礼盒 · 驯鹿信物',
    message: '摇一摇会发出清脆的「叮叮当」～戴着它，圣诞雪橇不管飞多远都能找到你！',
    i18n: {
      zh: {
        name: '鲁道夫的红鼻铃铛',
        rarityLabel: '普通',
        kicker: '经典红金礼盒 · 驯鹿信物',
        message: '摇一摇会发出清脆的「叮叮当」～戴着它，圣诞雪橇不管飞多远都能找到你！',
      },
      en: {
        name: 'Rudolph’s Red-Nose Bell',
        rarityLabel: 'Common',
        kicker: 'Classic Red & Gold Box · Reindeer Keepsake',
        message: 'Give it a gentle shake—jingle, jingle! No matter how far Santa flies, this bell helps him find you!',
      },
    },
    isSecret: false,
    burstMult: 1.0,
    boxColors: {
      body: [0.85, 0.14, 0.18, 1],
      lid: [0.92, 0.19, 0.22, 1],
      ribbon: [1.0, 0.80, 0.26, 1],
      emissiveBody: [0.16, 0.02, 0.02],
      emissiveLid: [0.18, 0.03, 0.02],
      emissiveRibbon: [0.30, 0.20, 0.04],
      halo: [1.0, 0.78, 0.30],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <defs>
        <linearGradient id="gBell" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffe785"/>
          <stop offset="55%" stop-color="#f3b62d"/>
          <stop offset="100%" stop-color="#cf8614"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="14" r="5" fill="#d9383e" stroke="#a62228" stroke-width="2"/>
      <path d="M18 18C22 12 28 12 32 16C36 12 42 12 46 18C43 22 36 22 32 18C28 22 21 22 18 18Z" fill="#e03b42" stroke="#a62228" stroke-width="1.6"/>
      <path d="M20 44C20 28 24 20 32 20C40 20 44 28 44 44L49 48H15L20 44Z" fill="url(#gBell)" stroke="#b36f0b" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="32" cy="48" rx="17" ry="4" fill="#e59e1e" stroke="#b36f0b" stroke-width="1.8"/>
      <circle cx="32" cy="52" r="5.5" fill="#e33339" stroke="#a62228" stroke-width="1.8"/>
      <circle cx="30.2" cy="50.4" r="1.7" fill="#ffd9db"/>
      <path d="M26 27C24 31 24 36 24 41" stroke="#fff8d6" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
    </svg>`,
  },
  {
    id: 'gingerbread_cookie',
    name: '姜饼人魔法曲奇',
    rarity: 'common',
    rarityLabel: '普通',
    weight: 22,
    kicker: '暖橙焦糖礼盒 · 烘焙魔法',
    message: '刚从北极壁炉烤出来的香甜小饼干，藏着暖呼呼的笑容魔法，一口就能开心一整天！',
    i18n: {
      zh: {
        name: '姜饼人魔法曲奇',
        rarityLabel: '普通',
        kicker: '暖橙焦糖礼盒 · 烘焙魔法',
        message: '刚从北极壁炉烤出来的香甜小饼干，藏着暖呼呼的笑容魔法，一口就能开心一整天！',
      },
      en: {
        name: 'Magic Gingerbread Cookie',
        rarityLabel: 'Common',
        kicker: 'Warm Caramel Box · Bakery Magic',
        message: 'Fresh from the cozy North Pole oven! One tiny sniff of cinnamon brings a whole day of sunny giggles.',
      },
    },
    isSecret: false,
    burstMult: 1.0,
    boxColors: {
      body: [0.88, 0.44, 0.14, 1],
      lid: [0.95, 0.56, 0.22, 1],
      ribbon: [0.99, 0.90, 0.72, 1],
      emissiveBody: [0.18, 0.08, 0.02],
      emissiveLid: [0.20, 0.10, 0.03],
      emissiveRibbon: [0.26, 0.20, 0.10],
      halo: [1.0, 0.68, 0.28],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <circle cx="32" cy="18" r="10.5" fill="#cd7c38" stroke="#8f4c1a" stroke-width="2"/>
      <path d="M12 31C10 28 13 24 17 25L24 27H40L47 25C51 24 54 28 52 31L42 36L45 53C46 57 41 59 38 56L32 47L26 56C23 59 18 57 19 53L22 36L12 31Z" fill="#cd7c38" stroke="#8f4c1a" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="28" cy="16" r="1.8" fill="#4a2810"/>
      <circle cx="36" cy="16" r="1.8" fill="#4a2810"/>
      <path d="M27.5 21.5Q32 25.5 36.5 21.5" fill="none" stroke="#fff7ec" stroke-width="2" stroke-linecap="round"/>
      <path d="M18 28L20 33M46 28L44 33M23 47L27 49M41 47L37 49" stroke="#fff7ec" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M27 29L32 32L37 29L32 34Z" fill="#e03b42"/>
      <circle cx="32" cy="36" r="2.2" fill="#e03b42"/>
      <circle cx="32" cy="42" r="2.2" fill="#32a266"/>
    </svg>`,
  },
  {
    id: 'candy_wand',
    name: '拐杖糖雪花魔杖',
    rarity: 'common',
    rarityLabel: '普通',
    weight: 22,
    kicker: '冰雪蓝银礼盒 · 冬日甜意',
    message: '轻轻一挥就会飘起薄荷甜香的小雪花～你是今天最会变魔术的快乐小法师！',
    i18n: {
      zh: {
        name: '拐杖糖雪花魔杖',
        rarityLabel: '普通',
        kicker: '冰雪蓝银礼盒 · 冬日甜意',
        message: '轻轻一挥就会飘起薄荷甜香的小雪花～你是今天最会变魔术的快乐小法师！',
      },
      en: {
        name: 'Candy Cane Snow Wand',
        rarityLabel: 'Common',
        kicker: 'Frosty Blue & Silver Box · Winter Sweet',
        message: 'Swish it once for a swirl of minty snowflakes! You’re the jolliest little winter wizard around.',
      },
    },
    isSecret: false,
    burstMult: 1.0,
    boxColors: {
      body: [0.22, 0.58, 0.88, 1],
      lid: [0.38, 0.72, 0.96, 1],
      ribbon: [0.92, 0.96, 1.0, 1],
      emissiveBody: [0.04, 0.12, 0.22],
      emissiveLid: [0.06, 0.16, 0.26],
      emissiveRibbon: [0.22, 0.26, 0.34],
      halo: [0.56, 0.84, 1.0],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <g transform="rotate(-18 32 32)">
        <path d="M28 54V22C28 14 34 10 40 12C45 13 46 18 44 21" fill="none" stroke="#fffdfb" stroke-width="8" stroke-linecap="round"/>
        <path d="M28 54V22C28 14 34 10 40 12C45 13 46 18 44 21" fill="none" stroke="#7bc3f5" stroke-width="8" stroke-dasharray="6 7" stroke-linecap="butt"/>
        <path d="M28 54V22C28 14 34 10 40 12C45 13 46 18 44 21" fill="none" stroke="#367fb8" stroke-width="1.4" opacity="0.5"/>
      </g>
      <g transform="translate(22 22)">
        <path d="M0 -11V11M-10 -5.5L10 5.5M10 -5.5L-10 5.5" stroke="#5bb5f2" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="4" fill="#fffaf0" stroke="#3888c9" stroke-width="1.8"/>
      </g>
      <circle cx="46" cy="14" r="2.2" fill="#ffd95a"/>
      <circle cx="14" cy="40" r="1.8" fill="#a8e0ff"/>
    </svg>`,
  },
  {
    id: 'pine_musicbox',
    name: '松林小鹿音乐盒',
    rarity: 'rare',
    rarityLabel: '稀有',
    weight: 11,
    kicker: '松绿星光礼盒 · 稀有珍藏',
    message: '拧动发条，松林里就会响起温柔的晚安曲～愿每晚都有甜甜的梦悄悄来到枕边！',
    i18n: {
      zh: {
        name: '松林小鹿音乐盒',
        rarityLabel: '稀有',
        kicker: '松绿星光礼盒 · 稀有珍藏',
        message: '拧动发条，松林里就会响起温柔的晚安曲～愿每晚都有甜甜的梦悄悄来到枕边！',
      },
      en: {
        name: 'Pinewood Deer Music Box',
        rarityLabel: 'Rare',
        kicker: 'Pine Green Starlight Box · Rare Treasure',
        message: 'Wind the golden key and hear a gentle forest lullaby, sending sweet starry dreams straight to your pillow!',
      },
    },
    isSecret: false,
    burstMult: 1.35,
    boxColors: {
      body: [0.12, 0.48, 0.30, 1],
      lid: [0.19, 0.59, 0.37, 1],
      ribbon: [1.0, 0.82, 0.30, 1],
      emissiveBody: [0.02, 0.12, 0.06],
      emissiveLid: [0.04, 0.16, 0.08],
      emissiveRibbon: [0.28, 0.22, 0.05],
      halo: [0.58, 0.94, 0.62],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <rect x="12" y="38" width="40" height="16" rx="5" fill="#217247" stroke="#144d2f" stroke-width="2"/>
      <rect x="16" y="42" width="32" height="8" rx="3" fill="#2d8d59"/>
      <circle cx="32" cy="46" r="2.6" fill="#f7c846"/>
      <path d="M52 46H57M57 42V50" stroke="#f0b731" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M32 10L21 26H27L18 38H46L37 26H43L32 10Z" fill="#329c5c" stroke="#144d2f" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M32 6L33.8 9.8L38 10.2L34.8 13L35.8 17L32 14.8L28.2 17L29.2 13L26 10.2L30.2 9.8L32 6Z" fill="#ffd24d" stroke="#b97b10" stroke-width="1.2"/>
      <circle cx="28" cy="24" r="1.8" fill="#ffe169"/>
      <circle cx="36" cy="31" r="1.8" fill="#ff7075"/>
      <path d="M12 20V14L17 12V18" fill="none" stroke="#e2a829" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="11" cy="20" r="2" fill="#e2a829"/>
      <circle cx="16" cy="18" r="2" fill="#e2a829"/>
    </svg>`,
  },
  {
    id: 'aurora_snowglobe',
    name: '极光水晶雪球',
    rarity: 'rare',
    rarityLabel: '稀有',
    weight: 11,
    kicker: '冰晶浅紫礼盒 · 稀有珍藏',
    message: '里面装着一整片会发光的北极极光和迷你小屋，把你今年所有亮晶晶的回忆都守护好！',
    i18n: {
      zh: {
        name: '极光水晶雪球',
        rarityLabel: '稀有',
        kicker: '冰晶浅紫礼盒 · 稀有珍藏',
        message: '里面装着一整片会发光的北极极光和迷你小屋，把你今年所有亮晶晶的回忆都守护好！',
      },
      en: {
        name: 'Aurora Crystal Snow Globe',
        rarityLabel: 'Rare',
        kicker: 'Icy Lavender Box · Rare Treasure',
        message: 'Swirling northern lights guard a cozy cabin inside, keeping every bright memory from your year safe and glowing!',
      },
    },
    isSecret: false,
    burstMult: 1.35,
    boxColors: {
      body: [0.56, 0.40, 0.86, 1],
      lid: [0.68, 0.54, 0.94, 1],
      ribbon: [0.86, 0.95, 1.0, 1],
      emissiveBody: [0.12, 0.08, 0.22],
      emissiveLid: [0.16, 0.11, 0.26],
      emissiveRibbon: [0.22, 0.24, 0.34],
      halo: [0.80, 0.66, 1.0],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <defs>
        <radialGradient id="gGlobe" cx="38%" cy="30%" r="65%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="45%" stop-color="#d5e9ff"/>
          <stop offset="100%" stop-color="#a58be3"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="28" r="19" fill="url(#gGlobe)" stroke="#6d52ab" stroke-width="2"/>
      <path d="M18 29C22 20 34 18 44 24" fill="none" stroke="#8ff0d8" stroke-width="3.2" stroke-linecap="round" opacity="0.82"/>
      <path d="M22 39L32 29L42 39Z" fill="#fffdf9"/>
      <rect x="27" y="33" width="10" height="8" rx="1" fill="#f7e3c8" stroke="#99643d" stroke-width="1.2"/>
      <path d="M25 34L32 28L39 34Z" fill="#d94a50"/>
      <rect x="30.5" y="36" width="3" height="3" fill="#ffda6b"/>
      <path d="M17 44H47L49 54H15L17 44Z" fill="#8265c4" stroke="#53398c" stroke-width="2" stroke-linejoin="round"/>
      <rect x="22" y="47" width="20" height="4" rx="2" fill="#f2d5ff"/>
      <circle cx="24" cy="20" r="1.6" fill="#ffffff"/>
      <circle cx="40" cy="18" r="1.4" fill="#fff6cc"/>
      <circle cx="38" cy="27" r="1.2" fill="#ffffff"/>
    </svg>`,
  },
  {
    id: 'santa_gold_key',
    name: '圣诞老人的金钥匙',
    rarity: 'secret',
    rarityLabel: '隐藏款',
    weight: 12,
    kicker: '隐藏款 · 璀璨纯金礼盒',
    message: '哇呜！超级幸运的你抽中了全网超稀有的纯金隐藏款！据说它能打开北极工坊最神奇的星愿大门～',
    i18n: {
      zh: {
        name: '圣诞老人的金钥匙',
        rarityLabel: '隐藏款',
        kicker: '隐藏款 · 璀璨纯金礼盒',
        message: '哇呜！超级幸运的你抽中了全网超稀有的纯金隐藏款！据说它能打开北极工坊最神奇的星愿大门～',
      },
      en: {
        name: 'Santa’s Golden Key',
        rarityLabel: 'Secret',
        kicker: 'Secret · Radiant Pure Gold Box',
        message: 'OH WOW! You unlocked the ultra-rare pure gold secret! Legend says it opens the Starwish Door at the North Pole Workshop!',
      },
    },
    isSecret: true,
    burstMult: 2.0,
    boxColors: {
      body: [0.98, 0.72, 0.14, 1],
      lid: [1.0, 0.84, 0.28, 1],
      ribbon: [1.0, 0.96, 0.74, 1],
      emissiveBody: [0.34, 0.22, 0.03],
      emissiveLid: [0.42, 0.30, 0.06],
      emissiveRibbon: [0.46, 0.40, 0.14],
      halo: [1.0, 0.86, 0.28],
    },
    svg: `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <defs>
        <linearGradient id="gKey" x1="12" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fff8c4"/>
          <stop offset="48%" stop-color="#ffc938"/>
          <stop offset="100%" stop-color="#c97b0c"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="#fff3c4" opacity="0.55"/>
      <g transform="rotate(-38 32 32)">
        <circle cx="20" cy="32" r="10.5" fill="url(#gKey)" stroke="#9e5c06" stroke-width="2.2"/>
        <circle cx="20" cy="32" r="4.5" fill="#fff9e3" stroke="#9e5c06" stroke-width="1.6"/>
        <path d="M30 29.5H52C54 29.5 55 30.8 55 32C55 33.2 54 34.5 52 34.5H50V41H45.5V34.5H42V39H37.5V34.5H30Z" fill="url(#gKey)" stroke="#9e5c06" stroke-width="2" stroke-linejoin="round"/>
      </g>
      <path d="M46 10L47.5 14L51.5 15.5L47.5 17L46 21L44.5 17L40.5 15.5L44.5 14L46 10Z" fill="#ffbe26"/>
      <path d="M16 44L17.2 47L20.2 48.2L17.2 49.4L16 52.4L14.8 49.4L11.8 48.2L14.8 47L16 44Z" fill="#e04347"/>
    </svg>`,
  },
];

export const GIFT_MAP = Object.fromEntries(GIFT_CATALOG.map((g) => [g.id, g]));

export function getGiftText(gift, lang = 'zh') {
  if (!gift) return { name: '', rarityLabel: '', kicker: '', message: '' };
  return (lang === 'en' ? gift.i18n?.en : gift.i18n?.zh) || {
    name: gift.name,
    rarityLabel: gift.rarityLabel,
    kicker: gift.kicker,
    message: gift.message,
  };
}

function weightedPick(pool) {
  const total = pool.reduce((sum, g) => sum + g.weight, 0);
  let r = Math.random() * total;
  for (const g of pool) {
    r -= g.weight;
    if (r <= 0) return g;
  }
  return pool[pool.length - 1];
}

/**
 * 防挫败抽卡：前 3 次拆盒优先掉落尚未收集的新礼物，之后按权重随机（隐藏款约 12%）。
 */
export function drawNextGift(counts = {}, openCount = 0) {
  if (openCount < 3) {
    const unowned = GIFT_CATALOG.filter((g) => !(counts[g.id] > 0));
    if (unowned.length > 0) {
      return weightedPick(unowned);
    }
  }
  return weightedPick(GIFT_CATALOG);
}

export function getOwnedCount(counts = {}) {
  return GIFT_CATALOG.reduce((n, g) => n + (counts[g.id] > 0 ? 1 : 0), 0);
}

export function loadGiftBag() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { counts: {}, openCount: 0 };
    const parsed = JSON.parse(raw);
    const counts = {};
    let openCount = 0;
    if (parsed && typeof parsed.counts === 'object') {
      for (const g of GIFT_CATALOG) {
        const v = Number(parsed.counts[g.id]);
        if (Number.isFinite(v) && v > 0) counts[g.id] = Math.floor(v);
      }
    }
    if (Number.isFinite(Number(parsed?.openCount)) && Number(parsed.openCount) >= 0) {
      openCount = Math.floor(Number(parsed.openCount));
    }
    return { counts, openCount };
  } catch {
    return { counts: {}, openCount: 0 };
  }
}

export function saveGiftBag(state) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify({
      counts: state.counts || {},
      openCount: state.openCount || 0,
    }));
  } catch {
    // 隐私模式或存储受限时静默降级为内存状态
  }
}

export function recordGiftToBag(state, giftId) {
  const prevCounts = state.counts || {};
  const prevQty = prevCounts[giftId] || 0;
  const nextCounts = { ...prevCounts, [giftId]: prevQty + 1 };
  const nextState = { counts: nextCounts, openCount: (state.openCount || 0) + 1 };
  saveGiftBag(nextState);
  const ownedCount = getOwnedCount(nextCounts);
  return {
    nextState,
    isNew: prevQty === 0,
    isFirstOpen: nextState.openCount === 1,
    ownedCount,
    allComplete: ownedCount >= GIFT_CATALOG.length,
  };
}

export function clearGiftBag() {
  try {
    window.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return { counts: {}, openCount: 0 };
}
