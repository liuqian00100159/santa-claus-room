/**
 * 中英双语支持（自动检测 + localStorage 持久化 + 即时切换）。
 * 优先级：URL ?lang=en|zh > localStorage('ar_santa_lang_v1') > navigator.language（zh* 用中文，其余默认英文）。
 */

const LANG_STORAGE_KEY = 'ar_santa_lang_v1';

export function detectInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramLang = (params.get('lang') || '').trim().toLowerCase();
    if (paramLang === 'zh' || paramLang.startsWith('zh-')) return 'zh';
    if (paramLang === 'en' || paramLang.startsWith('en-')) return 'en';
  } catch {
    // ignore
  }

  try {
    const saved = window.localStorage?.getItem(LANG_STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // ignore
  }

  const navLang = (
    (typeof navigator !== 'undefined' && (navigator.language || navigator.userLanguage)) || ''
  ).toLowerCase();
  return navLang.startsWith('zh') ? 'zh' : 'en';
}

export function saveLang(lang) {
  try {
    window.localStorage?.setItem(LANG_STORAGE_KEY, lang === 'zh' ? 'zh' : 'en');
  } catch {
    // ignore
  }
}

export const I18N = {
  zh: {
    htmlLang: 'zh-CN',
    pageTitle: '圣诞老人飞进房间',
    canvasAria: '圣诞老人 3D 实景互动画布',
    navAria: '实景操作',
    wechatTip: '若无法开启实景，请点右上角在浏览器中打开',
    guidePreparing: '正在准备驯鹿雪橇…',
    guideReady: '点「开启实景」寻圣诞老人，或直接点他接礼物',
    guideReadyClue: '收到神秘藏宝线索！点「开启实景」或点老人',
    guideHidden: '叮叮当！圣诞老人溜进房间啦，快转一圈找找他～',
    guideSpotted: '找到啦！快点一下圣诞老人接礼物！',
    guideTimeout: '圣诞老人自己飞过来啦！快点他接礼物！',
    guideLightMode: '浅景模式 · 可点圣诞老人接礼物哦～',
    guideDropping: '礼物空投中～马上飘到眼前啦！',
    guideDroppingSecret: '哇！掉出璀璨纯金隐藏礼盒啦！快点它！',
    guideLanded: '礼物来啦！快点一下发光礼盒拆开吧～',
    guideBurst: '哇～金色星光和彩带炸开啦！',
    guideBurstSecret: '哇塞！金色隐藏款超级彩带大爆发！',
    guideTapMore: '再点一下圣诞老人，还能收集更多礼物哦～',
    guideLoadFailed: (msg) => `加载失败：${msg}`,

    btnStartAR: '开启实景',
    btnExitAR: '切换浅景',
    btnRecall: '唤回老人',
    btnPhoto: '拍照保存',
    bagChipPrefix: '🎁 礼物袋',
    bagChipAria: '打开我的圣诞礼物袋',
    parentChip: '家长藏宝',
    parentChipAria: '家长藏宝设置',
    langToggleAria: '切换语言 / Switch language',

    toastNoCameraApi: '当前环境不支持摄像头，已保持雪日浅景',
    toastCamDenied: '未授予相机权限，已切换明亮浅景',
    toastCamMissing: '未检测到可用摄像头，已保持明亮浅景',
    toastSwitchedLight: '已切换为雪日浅景',
    toastSleighLoading: '雪橇还在飞来中，请稍候',
    toastNoCanvasExport: '当前浏览器不支持导出图片',
    toastExportFail: '拍照导出失败，请重试',
    toastPhotoSaved: '已保存圣诞合照',
    toastHintGift: '点一下发光的红金礼盒拆开惊喜～',
    toastHintFind: '转一圈找找圣诞老人吧～',
    toastHintSanta: '点一下圣诞老人或驯鹿接礼物哦～',
    toastClueEmpty: '请先输入一句藏宝线索哦',
    toastClueCopied: '已生成并复制专属分享链接',
    toastClueCopyManual: '已生成链接，请长按输入框复制',
    toastBagCleared: '已清空礼物袋，快重新寻宝吧～',
    toastNewGift: (name, owned, total) => `✨ 收集到新礼物：${name} (${owned}/${total})`,
    toastAllComplete: '🎉 恭喜集齐 6/6！解锁全图鉴大师！',
    photoFilePrefix: '圣诞奇遇',

    certSeal: '北极工坊 · 2026',
    clueKicker: '叮叮当 · 发现神秘藏宝线索',
    clueLabel: '秘密藏宝线索',
    btnCardAgain: '再接一个礼物',
    btnCardClose: '继续看雪橇',

    bagKicker: '圣诞图鉴 · 收藏纪念册',
    bagTitle: '我的圣诞礼物袋',
    bagMasterBadge: '🎉 2026 圣诞全图鉴大师！',
    bagClueTitle: '✨ 圣诞老人留给你的秘密线索',
    bagLocked: '待解锁',
    bagClose: '关闭',
    bagClear: '清空重玩',
    bagClearConfirm: '确定要清空礼物袋，重新开始收集 6 款礼物吗？',

    parentKicker: '家长藏宝小助手',
    parentTitle: '藏一条专属礼物线索',
    parentDesc: '输入一句话，孩子拆开 AR 礼盒后就会看到圣诞老人送出的寻宝线索。',
    parentPlaceholder: '例如：真礼物藏在沙发靠垫后面哦～',
    parentShareAria: '专属分享链接',
    parentGenerate: '生成并复制链接',
    parentClose: '关闭',
  },
  en: {
    htmlLang: 'en',
    pageTitle: 'Santa Flies Into My Room',
    canvasAria: 'Interactive 3D Santa AR canvas',
    navAria: 'AR controls',
    wechatTip: 'If AR camera won’t start, tap ••• and open in browser',
    guidePreparing: 'Preparing the reindeer sleigh…',
    guideReady: 'Tap Start AR to find Santa, or tap him for a gift!',
    guideReadyClue: 'Secret clue inside! Tap Start AR or tap Santa!',
    guideHidden: 'Jingle jingle! Santa snuck in—look around to find him!',
    guideSpotted: 'You found him! Tap Santa to catch a gift!',
    guideTimeout: 'Santa flew over to say hi! Tap him for a gift!',
    guideLightMode: 'Daylight mode · Tap Santa to catch a gift!',
    guideDropping: 'Special delivery incoming—watch the sky!',
    guideDroppingSecret: 'Whoa! A glowing pure-gold secret box! Tap it!',
    guideLanded: 'Gift arrived! Tap the glowing box to unwrap!',
    guideBurst: 'Yay! Golden stars and confetti everywhere!',
    guideBurstSecret: 'Woohoo! Secret golden confetti super burst!',
    guideTapMore: 'Tap Santa again to collect more holiday gifts!',
    guideLoadFailed: (msg) => `Load failed: ${msg}`,

    btnStartAR: 'Start AR',
    btnExitAR: 'Exit AR',
    btnRecall: 'Call Santa',
    btnPhoto: 'Snap Photo',
    bagChipPrefix: '🎁 Gift Bag',
    bagChipAria: 'Open my Santa gift bag',
    parentChip: 'Parent Clue',
    parentChipAria: 'Parent treasure clue settings',
    langToggleAria: 'Switch language / 切换语言',

    toastNoCameraApi: 'Camera unavailable—staying in bright daylight mode',
    toastCamDenied: 'Camera permission declined—using daylight mode',
    toastCamMissing: 'No camera found—staying in bright daylight mode',
    toastSwitchedLight: 'Switched to bright daylight mode',
    toastSleighLoading: 'Santa’s sleigh is still flying in—one moment!',
    toastNoCanvasExport: 'Photo export is not supported in this browser',
    toastExportFail: 'Could not save photo—please try again',
    toastPhotoSaved: 'Holiday photo saved!',
    toastHintGift: 'Tap the glowing gift box to open your surprise!',
    toastHintFind: 'Spin around to spot Santa in the room!',
    toastHintSanta: 'Tap Santa or Rudolph to catch a gift!',
    toastClueEmpty: 'Please type a secret treasure clue first',
    toastClueCopied: 'Share link created and copied!',
    toastClueCopyManual: 'Link ready—press and hold to copy',
    toastBagCleared: 'Gift bag reset—ready for a new treasure hunt!',
    toastNewGift: (name, owned, total) => `✨ New gift: ${name} (${owned}/${total})`,
    toastAllComplete: '🎉 6/6 collected! You’re a Master Gift Collector!',
    photoFilePrefix: 'santa-ar',

    certSeal: 'North Pole Workshop · 2026 Official',
    clueKicker: 'Jingle! You Found a Secret Clue',
    clueLabel: 'Secret Treasure Clue',
    btnCardAgain: 'Catch Another Gift',
    btnCardClose: 'Keep Watching',

    bagKicker: 'Holiday Collection · Keepsake Album',
    bagTitle: 'My Santa Gift Bag',
    bagMasterBadge: '🎉 2026 Master Gift Collector!',
    bagClueTitle: '✨ Santa’s Secret Clue for You',
    bagLocked: 'Mystery',
    bagClose: 'Close',
    bagClear: 'Reset Bag',
    bagClearConfirm: 'Clear your gift bag and start collecting all 6 gifts again?',

    parentKicker: 'Parent Clue Helper',
    parentTitle: 'Hide a Secret Gift Clue',
    parentDesc: 'Write a short clue. When your child opens the AR gift box, Santa will reveal where the real present is hiding!',
    parentPlaceholder: 'e.g., Check behind the sofa cushions!',
    parentShareAria: 'Shareable clue link',
    parentGenerate: 'Create & Copy Link',
    parentClose: 'Close',
  },
};

export function getDict(lang) {
  return lang === 'zh' ? I18N.zh : I18N.en;
}
