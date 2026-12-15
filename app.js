/* =========================================================
   智比价 SmartCompare · 智能跨平台检索与券后比价
   流程：搜索任意商品 → 列出各平台相关款式 → 选定商品 → 汇总券后价 → 最低价链接
   ========================================================= */

(function () {
  "use strict";

  /* ---------------------------------------------------------
     平台
     --------------------------------------------------------- */

  const PLATFORMS = {
    jd: {
      name: "京东",
      color: "#E1251B",
      link: (q) => `https://search.jd.com/Search?keyword=${encodeURIComponent(q)}&enc=utf-8`,
    },
    tmall: {
      name: "天猫",
      color: "#FF5000",
      link: (q) => `https://list.tmall.com/search_product.htm?q=${encodeURIComponent(q)}`,
    },
    taobao: {
      name: "淘宝",
      color: "#FF7A1A",
      link: (q) => `https://s.taobao.com/search?q=${encodeURIComponent(q)}`,
    },
    pdd: {
      name: "拼多多",
      color: "#E02E24",
      link: (q) => `https://mobile.yangkeduo.com/search_result.html?search_key=${encodeURIComponent(q)}`,
    },
    suning: {
      name: "苏宁易购",
      color: "#2F6BE0",
      link: (q) => `https://search.suning.com/${encodeURIComponent(q)}/`,
    },
    vip: {
      name: "唯品会",
      color: "#F10180",
      link: (q) => `https://category.vip.com/suggest.php?keyword=${encodeURIComponent(q)}`,
    },
  };
  const PLATFORM_KEYS = ["jd", "tmall", "taobao", "pdd", "suning", "vip"];
  /* 各平台常见价格带（模拟检索时作为价格系数） */
  const PLATFORM_BIAS = { pdd: 0.935, vip: 0.952, taobao: 0.98, jd: 1.0, suning: 1.018, tmall: 1.036 };
  /* 平台券折扣力度 */
  const PLATFORM_COUPON_RATE = { jd: 0.045, tmall: 0.055, taobao: 0.035, pdd: 0.05, suning: 0.045, vip: 0.06 };

  /* ---------------------------------------------------------
     类目与品类蓝图
     --------------------------------------------------------- */

  const CATEGORY_ORDER = ["数码影音", "家用电器", "美妆个护", "运动户外", "服饰鞋包", "家居生活", "食品饮料", "母婴宠物"];

  const CATEGORY_META = {
    "数码影音": { icon: "digital", tint: "#EAF4D2", tone: "#2F5B26" },
    "家用电器": { icon: "appliance", tint: "#FFF0E5", tone: "#B54A1B" },
    "美妆个护": { icon: "beauty", tint: "#FCE9EF", tone: "#B03A62" },
    "运动户外": { icon: "sport", tint: "#E5F1EE", tone: "#1E665A" },
    "服饰鞋包": { icon: "apparel", tint: "#EDEFFB", tone: "#4250A8" },
    "家居生活": { icon: "home", tint: "#F7EEDF", tone: "#8B5E22" },
    "食品饮料": { icon: "food", tint: "#FDF0DF", tone: "#B0581B" },
    "母婴宠物": { icon: "baby", tint: "#E8F1FB", tone: "#35609A" },
  };

  /* 未命中具体品类蓝图时，按类目使用通用品牌池（保证任意商品词都能检索出候选） */
  const CATEGORY_BRANDS = {
    "数码影音": [["小米", 0.95], ["华为", 1.45], ["漫步者", 0.7], ["Anker 安克", 1.15], ["倍思", 0.65], ["绿联", 0.78], ["索尼", 1.85], ["Apple", 2.5]],
    "家用电器": [["美的", 0.95], ["九阳", 0.85], ["苏泊尔", 0.95], ["小熊", 0.72], ["米家", 0.9], ["德尔玛", 0.76], ["戴森", 3.2], ["科沃斯", 2.1]],
    "美妆个护": [["兰蔻", 2.6], ["雅诗兰黛", 2.8], ["欧莱雅", 1.0], ["珀莱雅", 1.1], ["薇诺娜", 1.25], ["完美日记", 0.65], ["卡诗", 1.9], ["资生堂", 1.7]],
    "运动户外": [["耐克", 1.9], ["阿迪达斯", 1.8], ["李宁", 1.1], ["安踏", 1.0], ["迪卡侬", 0.8], ["骆驼", 0.92], ["尤尼克斯", 1.5], ["斯伯丁", 1.2]],
    "服饰鞋包": [["优衣库", 0.92], ["蕉内", 0.98], ["太平鸟", 1.12], ["热风", 0.82], ["回力", 0.58], ["百丽", 1.25], ["骆驼", 1.0], ["新秀丽", 2.6]],
    "家居生活": [["无印良品", 1.3], ["网易严选", 0.92], ["京东京造", 0.86], ["米家", 0.9], ["苏泊尔", 0.95], ["水星家纺", 1.0], ["太力", 0.68], ["美的", 0.95]],
    "食品饮料": [["三只松鼠", 0.9], ["良品铺子", 1.0], ["百草味", 0.86], ["伊利", 0.95], ["蒙牛", 0.95], ["农夫山泉", 0.9], ["雀巢", 1.1], ["星巴克", 1.7]],
    "母婴宠物": [["帮宝适", 1.0], ["好奇", 0.96], ["爱他美", 1.5], ["飞鹤", 1.1], ["贝亲", 0.9], ["babycare", 0.95], ["皇家", 1.3], ["麦富迪", 0.7]],
  };

  const CATEGORY_BASE_PRICE = { "数码影音": 399, "家用电器": 499, "美妆个护": 199, "运动户外": 299, "服饰鞋包": 259, "家居生活": 159, "食品饮料": 69, "母婴宠物": 129 };
  const CATEGORY_BASE_SPEC = {
    "数码影音": "官方标配 · 全国联保",
    "家用电器": "家用款 · 官方标配 · 上门安装",
    "美妆个护": "正装 · 官方渠道",
    "运动户外": "经典款 · 多色可选",
    "服饰鞋包": "经典款 · 多色/多码可选",
    "家居生活": "家用款 · 官方标配",
    "食品饮料": "家庭装 · 新货日期",
    "母婴宠物": "母婴/宠物适用 · 官方标配",
  };

  const ICONS = {
    arrowRight:
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowUpRight:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
    heart:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 5.6a5.4 5.4 0 0 0-7.6 0L12 6.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 22l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/></svg>',
    heartBig:
      '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 5.6a5.4 5.4 0 0 0-7.6 0L12 6.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 22l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/></svg>',
    star:
      '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6Z"/></svg>',
    scales:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16M7 20h10M5 7h14M6 7l-3 7h6L6 7ZM18 7l-3 7h6l-3-7Z"/></svg>',
    closeSmall:
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    searchX:
      '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.3-3.3M8.6 8.6l4.8 4.8M13.4 8.6l-4.8 4.8"/></svg>',
    ticket:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16v3.2a2 2 0 0 0 0 3.6V17H4v-3.2a2 2 0 0 0 0-3.6V7Z"/><path d="M14.5 7v10" stroke-dasharray="2 2.4"/></svg>',
    digital:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4.5" height="7" rx="2"/><rect x="16.5" y="13" width="4.5" height="7" rx="2"/></svg>',
    appliance:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h11v5.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8Z"/><path d="M16 9h2a2.6 2.6 0 0 1 0 5.2h-2M8.5 3.5v2M12.5 2.5v3"/></svg>',
    beauty:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c3.2 4 6 7.2 6 11a6 6 0 0 1-12 0c0-3.8 2.8-7 6-11Z"/><path d="M9.6 14.6a2.5 2.5 0 0 0 2.4 2.5"/></svg>',
    sport:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>',
    apparel:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4 4 6.5 5.5 10 8 9v11h8V9l2.5 1L20 6.5 16 4a4 4 0 0 1-8 0Z"/></svg>',
    home:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5M10 20v-5h4v5"/></svg>',
    boot:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3.5h5v7.2l5 2.5c1.3.6 2 1.7 2 3.1V19H6.2A2.2 2.2 0 0 1 4 16.8v-3.3c0-.8.4-1.5 1-1.9l3-1.6V3.5Z"/><path d="M4.5 16h15.5"/></svg>',
    shoe:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 15.2c2.2-.3 3.7-1.5 4.4-3.5l1-2.7h4.3l.5 2c.3 1.1 1.1 1.8 2.3 2.1l3.6.9c1.2.3 2 1.3 2 2.6V18H4.6C3.5 18 2.8 16.9 3 15.2Z"/><path d="M4 18h15.1M9 10.5h4"/></svg>',
    jacket:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 5 6.2l1.3 4.3L8.5 9v11h7V9l2.2 1.5L19 6.2 15 4a3 3 0 0 1-6 0Z"/><path d="M12 4v16M9.5 13h5"/></svg>',
    bag:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1.4 12H4.6L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    food:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M7.5 4v3.2M12 3v4.2M16.5 4v3.2M8 21h8"/></svg>',
    baby:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="7.2" r="3.6"/><path d="M5.4 20.5c.7-4 3.4-6.2 6.6-6.2s5.9 2.2 6.6 6.2"/><path d="M10.4 6.6h.01M13.6 6.6h.01"/></svg>',
    pet:
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3 0-5.2 2.2-5.2 4.8 0 1.8 1.4 3 3.1 3 1 0 1.5-.4 2.1-.4s1.1.4 2.1.4c1.7 0 3.1-1.2 3.1-3C17.2 13.2 15 11 12 11Z"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.3 4.3L19 6.5"/></svg>',
  };

  /* ---------------------------------------------------------
     已收录商品（36 款 · 演示用示例价格）
     --------------------------------------------------------- */

  const RAW_PRODUCTS = [
    {
      id: "sony-xm5",
      brand: "SONY",
      short: "Sony WH-1000XM5",
      title: "Sony WH-1000XM5 头戴式无线降噪耳机",
      spec: "黑色 · 官方标配",
      category: "数码影音",
      image: "assets/img/sony-xm5.jpg",
      searchTerm: "Sony WH-1000XM5 头戴式降噪耳机",
      rating: 4.9,
      reviews: 23800,
      pick: "30 天低价",
      keywords: ["降噪耳机", "头戴式耳机", "蓝牙耳机", "无线耳机", "耳机", "降噪", "索尼", "sony", "xm5", "通勤", "音乐"],
      prices: { pdd: 1749, jd: 1899, tmall: 1899, suning: 1929 },
    },
    {
      id: "airpods-pro-2",
      brand: "APPLE",
      short: "AirPods Pro 2",
      title: "Apple AirPods Pro 2 主动降噪无线耳机（USB‑C）",
      spec: "USB‑C 充电盒 · 官方标配",
      category: "数码影音",
      image: "assets/img/airpods-pro-2.jpg",
      searchTerm: "Apple AirPods Pro 2 USB-C 降噪耳机",
      rating: 4.9,
      reviews: 51200,
      pick: "补贴好价",
      keywords: ["降噪耳机", "无线耳机", "蓝牙耳机", "入耳式耳机", "耳机", "降噪", "airpods", "苹果", "apple", "通勤", "pro"],
      prices: { pdd: 1399, suning: 1479, jd: 1499, tmall: 1529 },
    },
    {
      id: "mx-keys-s",
      brand: "LOGITECH",
      short: "罗技 MX Keys S",
      title: "罗技 MX Keys S 无线蓝牙键盘",
      spec: "石墨黑 · 全尺寸",
      category: "数码影音",
      image: "assets/img/mx-keys-s.jpg",
      searchTerm: "罗技 MX Keys S 无线蓝牙键盘",
      rating: 4.8,
      reviews: 12600,
      pick: "近期好价",
      keywords: ["键盘", "无线键盘", "蓝牙键盘", "办公键盘", "办公", "罗技", "logitech", "mx keys", "外设", "数码"],
      prices: { pdd: 649, jd: 699, suning: 729, tmall: 749 },
    },
    {
      id: "delonghi-ecam",
      brand: "DELONGHI",
      short: "德龙全自动咖啡机",
      title: "德龙 ECAM23.420.SW 全自动咖啡机",
      spec: "白色 · 一键现磨",
      category: "家用电器",
      image: "assets/img/coffee-machine.jpg",
      searchTerm: "德龙 ECAM23.420 全自动咖啡机",
      rating: 4.8,
      reviews: 6800,
      pick: "30 天低价",
      keywords: ["咖啡机", "全自动咖啡机", "咖啡", "现磨咖啡", "意式咖啡", "德龙", "delonghi", "家电", "厨房", "家用电器"],
      prices: { jd: 3699, pdd: 3799, suning: 3899, tmall: 3999 },
    },
    {
      id: "ecovacs-t30",
      brand: "ECOVACS",
      short: "科沃斯 T30 Pro",
      title: "科沃斯 T30 Pro 扫拖一体机器人",
      spec: "水箱版 · 自动集尘",
      category: "家用电器",
      image: "assets/img/robot-vacuum.jpg",
      searchTerm: "科沃斯 T30 Pro 扫拖一体机器人",
      rating: 4.7,
      reviews: 9200,
      pick: "补贴好价",
      keywords: ["扫地机器人", "扫拖机器人", "扫地机", "扫拖一体", "吸尘器", "清洁电器", "清洁", "科沃斯", "ecovacs", "家电", "家用电器", "懒人"],
      prices: { pdd: 2599, suning: 2749, jd: 2799, tmall: 2899 },
    },
    {
      id: "estee-serum",
      brand: "ESTÉE LAUDER",
      short: "雅诗兰黛小棕瓶",
      title: "雅诗兰黛 特润修护肌活精华露 50ml（小棕瓶）",
      spec: "第七代 · 50ml",
      category: "美妆个护",
      image: "assets/img/serum.jpg",
      searchTerm: "雅诗兰黛小棕瓶精华 50ml",
      rating: 4.9,
      reviews: 86400,
      pick: "编辑精选",
      keywords: ["精华", "精华液", "小棕瓶", "护肤", "抗老", "修护", "雅诗兰黛", "estee lauder", "美妆", "个护", "面部护理", "礼物", "送人"],
      prices: { pdd: 579, vip: 599, tmall: 620, jd: 659 },
    },
    {
      id: "nike-pegasus-41",
      brand: "NIKE",
      short: "Nike Pegasus 41",
      title: "Nike Air Zoom Pegasus 41 男子公路跑鞋",
      spec: "白橙配色 · 透气网面",
      category: "运动户外",
      image: "assets/img/pegasus-41.jpg",
      searchTerm: "Nike Air Zoom Pegasus 41 跑鞋",
      rating: 4.8,
      reviews: 15800,
      pick: "近期好价",
      keywords: ["跑鞋", "运动鞋", "跑步鞋", "跑步", "缓震", "耐克", "nike", "pegasus", "飞马", "运动", "户外", "鞋"],
      prices: { vip: 689, pdd: 719, jd: 769, tmall: 799 },
    },
    {
      id: "fjallraven-kanken",
      brand: "FJÄLLRÄVEN",
      short: "北极狐 Kånken 双肩包",
      title: "Fjällräven Kånken 经典双肩包 16L",
      spec: "海军蓝 · 16L",
      category: "服饰鞋包",
      image: "assets/img/kanken.jpg",
      searchTerm: "北极狐 Kanken 经典双肩包 16L",
      rating: 4.8,
      reviews: 21400,
      pick: "30 天低价",
      keywords: ["双肩包", "背包", "书包", "通勤包", "通勤", "北极狐", "kanken", "fjallraven", "包", "旅行", "穿搭"],
      prices: { vip: 629, pdd: 649, tmall: 699, jd: 749 },
    },
    {
      id: "tosummer-candle",
      brand: "TO SUMMER",
      short: "观夏 昆仑煮雪 香薰",
      title: "观夏 昆仑煮雪 植物香薰蜡烛 220g",
      spec: "雪松木质调 · 220g",
      category: "家居生活",
      image: "assets/img/candle.jpg",
      searchTerm: "观夏 昆仑煮雪 植物香薰蜡烛 220g",
      rating: 4.7,
      reviews: 4300,
      pick: "编辑精选",
      keywords: ["香薰", "蜡烛", "香薰蜡烛", "香氛", "家居", "礼物", "送人", "生日礼物", "观夏", "助眠", "氛围"],
      prices: { taobao: 249, tmall: 259, vip: 265, jd: 279 },
    },
    {
      id: "xiaomi-powerbank",
      brand: "XIAOMI",
      short: "小米移动电源 20000mAh",
      title: "小米 移动电源 20000mAh 33W 快充版",
      spec: "白色 · 20000mAh",
      category: "数码影音",
      image: "assets/img/xiaomi-powerbank.jpg",
      searchTerm: "小米移动电源 20000mAh 33W",
      rating: 4.8,
      reviews: 32600,
      pick: "出行必备",
      keywords: ["充电宝", "移动电源", "快充", "小米", "xiaomi", "电池", "续航", "出差", "旅行", "数码配件", "数码", "随身"],
      prices: { pdd: 109, jd: 119, tmall: 129, suning: 139 },
    },
    {
      id: "midea-airfryer",
      brand: "MIDEA",
      short: "美的 炎烤空气炸锅 5L",
      title: "美的 炎烤空气炸锅 5L 可视化",
      spec: "米白 · 5L 大容量",
      category: "家用电器",
      image: "assets/img/midea-airfryer.jpg",
      searchTerm: "美的炎烤空气炸锅 5L",
      rating: 4.8,
      reviews: 18400,
      pick: "厨房新宠",
      keywords: ["空气炸锅", "炸锅", "厨房电器", "无油", "低脂", "美的", "midea", "家电", "家用电器", "做饭", "薯条", "烤翅", "厨房"],
      prices: { pdd: 279, jd: 299, suning: 319, tmall: 329 },
    },
    {
      id: "dyson-hd15",
      brand: "DYSON",
      short: "戴森 Supersonic HD15",
      title: "戴森 Supersonic HD15 负离子吹风机",
      spec: "普鲁士蓝 · 礼盒装",
      category: "家用电器",
      image: "assets/img/dyson-hd15.jpg",
      searchTerm: "戴森 Supersonic HD15 吹风机",
      rating: 4.8,
      reviews: 21300,
      pick: "以旧换新",
      keywords: ["吹风机", "电吹风", "戴森", "dyson", "护发", "负离子", "速干", "个护", "家电", "家用电器", "礼物", "送礼"],
      prices: { jd: 2899, tmall: 2999, suning: 3049, vip: 3099 },
    },
    {
      id: "lancome-serum",
      brand: "LANCÔME",
      short: "兰蔻 小黑瓶精华",
      title: "兰蔻 全新小黑瓶精华肌底液 50ml",
      spec: "第 8 代 · 50ml",
      category: "美妆个护",
      image: "assets/img/lancome-serum.jpg",
      searchTerm: "兰蔻小黑瓶精华肌底液 50ml",
      rating: 4.8,
      reviews: 47200,
      pick: "补贴好价",
      keywords: ["精华", "精华液", "肌底液", "小黑瓶", "兰蔻", "lancome", "护肤", "修护", "抗老", "美妆", "个护", "礼物", "送礼"],
      prices: { vip: 749, pdd: 769, tmall: 820, jd: 859 },
    },
    {
      id: "anessa-sunscreen",
      brand: "ANESSA",
      short: "安热沙 金瓶防晒",
      title: "安热沙 金灿倍护防晒乳 60ml",
      spec: "SPF50+ · 60ml",
      category: "美妆个护",
      image: "assets/img/anessa-sunscreen.jpg",
      searchTerm: "安热沙金灿倍护防晒乳 60ml",
      rating: 4.8,
      reviews: 38900,
      pick: "夏日必备",
      keywords: ["防晒", "防晒霜", "防晒乳", "安热沙", "安耐晒", "anessa", "户外", "军训", "美白", "护肤", "夏天", "美妆", "个护"],
      prices: { pdd: 169, vip: 179, tmall: 189, jd: 199 },
    },
    {
      id: "philips-toothbrush",
      brand: "PHILIPS",
      short: "飞利浦 声波电动牙刷",
      title: "飞利浦 HX2471 声波电动牙刷",
      spec: "薄荷绿 · 含刷头",
      category: "美妆个护",
      image: "assets/img/philips-toothbrush.jpg",
      searchTerm: "飞利浦 HX2471 声波电动牙刷",
      rating: 4.7,
      reviews: 15600,
      pick: "编辑精选",
      keywords: ["电动牙刷", "牙刷", "声波", "飞利浦", "philips", "口腔护理", "个护", "洗漱", "美白", "礼物", "送礼"],
      prices: { pdd: 179, jd: 199, tmall: 209, suning: 219 },
    },
    {
      id: "camel-tent",
      brand: "CAMEL",
      short: "骆驼 速开露营帐篷",
      title: "骆驼 全自动速开露营帐篷 3-4 人",
      spec: "卡其色 · 3-4 人",
      category: "运动户外",
      image: "assets/img/camel-tent.jpg",
      searchTerm: "骆驼全自动速开露营帐篷",
      rating: 4.7,
      reviews: 11200,
      pick: "周末露营",
      keywords: ["帐篷", "露营", "野营", "户外", "速开", "遮阳", "骆驼", "camel", "公园", "野餐", "亲子", "运动户外"],
      prices: { pdd: 239, taobao: 249, jd: 269, tmall: 279 },
    },
    {
      id: "decathlon-yogamat",
      brand: "DECATHLON",
      short: "迪卡侬 加厚瑜伽垫",
      title: "迪卡侬 加厚防滑瑜伽垫 8mm",
      spec: "雾霾蓝 · 8mm",
      category: "运动户外",
      image: "assets/img/decathlon-yogamat.jpg",
      searchTerm: "迪卡侬加厚防滑瑜伽垫 8mm",
      rating: 4.8,
      reviews: 27800,
      pick: "居家健身",
      keywords: ["瑜伽垫", "瑜伽", "健身", "运动", "防滑", "加厚", "迪卡侬", "decathlon", "居家健身", "普拉提", "垫子", "运动户外"],
      prices: { taobao: 89, pdd: 95, jd: 105, tmall: 109 },
    },
    {
      id: "yonex-racket",
      brand: "YONEX",
      short: "尤尼克斯 疾光羽毛球拍",
      title: "尤尼克斯 疾光系列全碳素羽毛球拍",
      spec: "红白 · 单支装",
      category: "运动户外",
      image: "assets/img/yonex-racket.jpg",
      searchTerm: "尤尼克斯疾光全碳素羽毛球拍",
      rating: 4.8,
      reviews: 8300,
      pick: "轻量好拍",
      keywords: ["羽毛球拍", "羽毛球", "球拍", "尤尼克斯", "yonex", "碳素", "轻量", "训练", "运动", "运动户外"],
      prices: { pdd: 229, jd: 249, tmall: 269, suning: 279 },
    },
    {
      id: "uniqlo-puffer",
      brand: "UNIQLO",
      short: "优衣库 轻型羽绒服",
      title: "优衣库 高级轻型羽绒服 连帽款",
      spec: "奶白 · 女款",
      category: "服饰鞋包",
      image: "assets/img/uniqlo-puffer.jpg",
      searchTerm: "优衣库高级轻型羽绒服 连帽",
      rating: 4.7,
      reviews: 19300,
      pick: "秋冬必备",
      keywords: ["羽绒服", "外套", "棉服", "优衣库", "uniqlo", "保暖", "秋冬", "轻便", "穿搭", "通勤", "服饰"],
      prices: { vip: 449, pdd: 469, tmall: 499, jd: 519 },
    },
    {
      id: "samsonite-carryon",
      brand: "SAMSONITE",
      short: "新秀丽 20 寸登机箱",
      title: "新秀丽 20 寸静音万向轮登机箱",
      spec: "石墨灰 · 20 寸",
      category: "服饰鞋包",
      image: "assets/img/samsonite-carryon.jpg",
      searchTerm: "新秀丽 20 寸静音万向轮登机箱",
      rating: 4.8,
      reviews: 9700,
      pick: "出差首选",
      keywords: ["行李箱", "登机箱", "拉杆箱", "旅行箱", "新秀丽", "samsonite", "出行", "出差", "通勤", "万向轮", "20寸", "旅行", "服饰"],
      prices: { vip: 889, pdd: 919, jd: 999, tmall: 1069 },
    },
    {
      id: "warrior-canvas",
      brand: "WARRIOR",
      short: "回力 经典帆布鞋",
      title: "回力 经典款帆布鞋 男女同款",
      spec: "米白 · 低帮",
      category: "服饰鞋包",
      image: "assets/img/warrior-canvas.jpg",
      searchTerm: "回力经典款帆布鞋",
      rating: 4.7,
      reviews: 43200,
      pick: "国货好价",
      keywords: ["帆布鞋", "板鞋", "休闲鞋", "回力", "warrior", "国货", "百搭", "学生", "通勤", "运动鞋", "鞋", "穿搭", "服饰"],
      prices: { pdd: 79, taobao: 89, vip: 95, tmall: 99 },
    },
    {
      id: "mijia-lamp",
      brand: "MIJIA",
      short: "米家 台灯 1S",
      title: "米家 LED 智能台灯 1S 增强版",
      spec: "白色 · 护眼调光",
      category: "家居生活",
      image: "assets/img/mijia-lamp.jpg",
      searchTerm: "米家 LED 智能台灯 1S 增强版",
      rating: 4.8,
      reviews: 24600,
      pick: "护眼好光",
      keywords: ["台灯", "护眼灯", "米家", "小米", "智能", "学习", "办公", "书桌", "家居", "灯", "护眼", "居家"],
      prices: { pdd: 149, jd: 169, tmall: 175, suning: 179 },
    },
    {
      id: "muji-bedding",
      brand: "MUJI",
      short: "无印良品 水洗棉四件套",
      title: "无印良品 水洗棉床品四件套 1.8m",
      spec: "燕麦色 · 1.8m 床",
      category: "家居生活",
      image: "assets/img/muji-bedding.jpg",
      searchTerm: "无印良品水洗棉床品四件套 1.8m",
      rating: 4.7,
      reviews: 13200,
      pick: "裸睡级舒适",
      keywords: ["四件套", "床品", "被套", "床单", "无印良品", "muji", "纯棉", "水洗棉", "卧室", "家居", "宿舍", "居家"],
      prices: { taobao: 359, pdd: 369, tmall: 399, jd: 429 },
    },
    {
      id: "zoji-thermos",
      brand: "ZOJIRUSHI",
      short: "象印 保温杯 480ml",
      title: "象印 轻量不锈钢保温杯 480ml",
      spec: "奶白 · 480ml",
      category: "家居生活",
      image: "assets/img/zoji-thermos.jpg",
      searchTerm: "象印轻量不锈钢保温杯 480ml",
      rating: 4.8,
      reviews: 18900,
      pick: "通勤必备",
      keywords: ["保温杯", "水杯", "杯子", "象印", "zojirushi", "便携", "办公", "通勤", "车载", "家居", "送礼", "礼物", "保温"],
      prices: { jd: 129, pdd: 135, vip: 145, tmall: 159 },
    },
    {
      id: "lancome-foundation",
      brand: "LANCÔME",
      short: "兰蔻 持妆粉底液",
      title: "兰蔻 持妆轻透粉底液 30ml（PO-01）",
      spec: "PO-01 象牙白 · 30ml",
      category: "美妆个护",
      image: "assets/img/lancome-foundation.jpg",
      searchTerm: "兰蔻持妆轻透粉底液 PO-01 30ml",
      rating: 4.8,
      reviews: 46200,
      pick: "持妆不暗沉",
      keywords: ["粉底液", "粉底", "底妆", "持妆粉底液", "持妆", "遮瑕", "控油", "兰蔻", "lancome", "化妆品", "彩妆", "美妆", "妆容", "礼物"],
      prices: { pdd: 289, vip: 299, tmall: 320, jd: 339 },
    },
    {
      id: "ysl-lipstick",
      brand: "YSL",
      short: "YSL 小金条口红",
      title: "YSL 圣罗兰 小金条口红 #21 复古红",
      spec: "#21 复古红 · 2.2g",
      category: "美妆个护",
      image: "assets/img/ysl-lipstick.jpg",
      searchTerm: "YSL 圣罗兰小金条口红 21号",
      rating: 4.8,
      reviews: 38600,
      pick: "热门色号",
      keywords: ["口红", "唇膏", "唇釉", "小金条", "圣罗兰", "ysl", "复古红", "化妆品", "彩妆", "美妆", "礼物", "送人"],
      prices: { pdd: 259, vip: 269, tmall: 285, jd: 299 },
    },
    {
      id: "skii-cream",
      brand: "SK-II",
      short: "SK-II 大红瓶面霜",
      title: "SK-II 赋能焕采精华霜 50g（大红瓶）",
      spec: "滋润型 · 50g",
      category: "美妆个护",
      image: "assets/img/skii-cream.jpg",
      searchTerm: "SK-II 赋能焕采精华霜 50g 大红瓶",
      rating: 4.8,
      reviews: 21700,
      pick: "经典抗老",
      keywords: ["面霜", "精华霜", "大红瓶", "sk2", "skii", "sk-ii", "保湿", "修护", "抗老", "护肤", "化妆品", "美妆"],
      prices: { pdd: 659, vip: 679, tmall: 729, jd: 759 },
    },
    {
      id: "kerastase-shampoo",
      brand: "KÉRASTASE",
      short: "卡诗 黑钻洗发水",
      title: "卡诗 黑钻钥源洗发水 250ml",
      spec: "250ml · 深层清洁",
      category: "美妆个护",
      image: "assets/img/kerastase-shampoo.jpg",
      searchTerm: "卡诗黑钻钥源洗发水 250ml",
      rating: 4.7,
      reviews: 28600,
      pick: "沙龙洗护",
      keywords: ["洗发水", "洗发露", "洗头", "护发", "控油", "蓬松", "卡诗", "kerastase", "洗护", "个护", "美妆"],
      prices: { pdd: 149, vip: 159, tmall: 169, jd: 175 },
    },
    {
      id: "marshall-emberton",
      brand: "MARSHALL",
      short: "Marshall Emberton III",
      title: "Marshall Emberton III 便携蓝牙音箱",
      spec: "黑金 · 防尘防水",
      category: "数码影音",
      image: "assets/img/marshall-emberton.jpg",
      searchTerm: "Marshall Emberton III 便携蓝牙音箱",
      rating: 4.8,
      reviews: 15400,
      pick: "露营氛围",
      keywords: ["蓝牙音箱", "音箱", "音响", "便携音箱", "marshall", "马歇尔", "emberton", "蓝牙", "户外", "露营", "音乐", "数码"],
      prices: { pdd: 899, vip: 919, jd: 959, tmall: 999 },
    },
    {
      id: "xiaomi-pad",
      brand: "XIAOMI",
      short: "小米平板 7",
      title: "小米平板 7 11.2 英寸 8GB+256GB",
      spec: "8GB+256GB · 黑色",
      category: "数码影音",
      image: "assets/img/xiaomi-pad.jpg",
      searchTerm: "小米平板 7 8GB+256GB",
      rating: 4.8,
      reviews: 22400,
      pick: "学习办公",
      keywords: ["平板", "平板电脑", "小米平板", "xiaomi", "学习机", "网课", "追剧", "办公", "数码", "电脑"],
      prices: { pdd: 1999, vip: 2049, jd: 2099, tmall: 2199 },
    },
    {
      id: "joyoung-blender",
      brand: "九阳 JOYOUNG",
      short: "九阳 破壁机",
      title: "九阳 轻音破壁机 L18-P132 1.75L",
      spec: "1.75L · 低音轻音",
      category: "家用电器",
      image: "assets/img/joyoung-blender.jpg",
      searchTerm: "九阳破壁机 L18-P132",
      rating: 4.8,
      reviews: 32600,
      pick: "早餐神器",
      keywords: ["破壁机", "豆浆机", "榨汁机", "料理机", "辅食机", "九阳", "joyoung", "厨房", "早餐", "家电", "家用电器"],
      prices: { pdd: 299, vip: 309, jd: 329, tmall: 349 },
    },
    {
      id: "midea-ricecooker",
      brand: "美的 MIDEA",
      short: "美的 电饭煲 4L",
      title: "美的 智能电饭煲 4L MB-F4021",
      spec: "4L · 智能预约",
      category: "家用电器",
      image: "assets/img/midea-ricecooker.jpg",
      searchTerm: "美的智能电饭煲 4L",
      rating: 4.8,
      reviews: 41200,
      pick: "家用必备",
      keywords: ["电饭煲", "电饭锅", "米饭", "煮饭", "美的", "midea", "厨房", "智能家电", "家电"],
      prices: { pdd: 199, vip: 209, jd: 229, tmall: 239 },
    },
    {
      id: "spalding-basketball",
      brand: "SPALDING",
      short: "斯伯丁 7号篮球",
      title: "斯伯丁 7 号标准室内外篮球",
      spec: "7 号 · 标准",
      category: "运动户外",
      image: "assets/img/spalding-basketball.jpg",
      searchTerm: "斯伯丁 7号 标准篮球",
      rating: 4.8,
      reviews: 27300,
      pick: "球场实战",
      keywords: ["篮球", "斯伯丁", "spalding", "7号", "室内", "室外", "球场", "训练", "运动", "运动户外", "比赛"],
      prices: { pdd: 129, vip: 139, jd: 149, tmall: 159 },
    },
    {
      id: "bananain-sunjacket",
      brand: "蕉内 BANANAIN",
      short: "蕉内 凉感防晒衣",
      title: "蕉内 凉感防晒衣 UPF50+",
      spec: "浅薄荷 · UPF50+",
      category: "服饰鞋包",
      image: "assets/img/bananain-sunjacket.jpg",
      searchTerm: "蕉内 凉感防晒衣 UPF50+",
      rating: 4.7,
      reviews: 33800,
      pick: "夏日清凉",
      keywords: ["防晒衣", "防晒服", "皮肤衣", "凉感", "蕉内", "bananain", "upf50", "夏季", "户外", "通勤", "穿搭", "衣服", "服饰"],
      prices: { pdd: 159, vip: 169, jd: 179, tmall: 189 },
    },
    {
      id: "muji-diffuser",
      brand: "MUJI",
      short: "无印良品 香薰机",
      title: "无印良品 超声波香薰机 小号",
      spec: "小号 · 带暖光",
      category: "家居生活",
      image: "assets/img/muji-diffuser.jpg",
      searchTerm: "无印良品 超声波香薰机 小号",
      rating: 4.8,
      reviews: 26400,
      pick: "助眠好物",
      keywords: ["香薰机", "加湿器", "香薰", "精油", "助眠", "无印良品", "muji", "卧室", "家居", "礼物", "送人"],
      prices: { pdd: 189, vip: 199, tmall: 209, jd: 219 },
    },
    {
      id: "netease-latex-pillow",
      brand: "网易严选",
      short: "网易严选 乳胶枕",
      title: "网易严选 泰国天然乳胶枕 波浪款",
      spec: "波浪款 · 60×38cm",
      category: "家居生活",
      image: "assets/img/netease-latex-pillow.jpg",
      searchTerm: "网易严选 泰国天然乳胶枕 波浪款",
      rating: 4.8,
      reviews: 18900,
      pick: "护颈助眠",
      keywords: ["乳胶枕", "枕头", "枕芯", "护颈", "睡眠", "助眠", "网易严选", "床品", "卧室", "家居"],
      prices: { pdd: 139, vip: 149, tmall: 159, jd: 169 },
    },
  ];

  /* ---------------------------------------------------------
     通用工具
     --------------------------------------------------------- */

  const formatPrice = (value) => `¥${Math.round(value).toLocaleString("zh-CN")}`;

  function platformLink(product, platformKey) {
    return PLATFORMS[platformKey].link(product.searchTerm || product.title);
  }

  const escapeHTML = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => {
      const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return map[ch];
    });

  const normalize = (value) => String(value).toLowerCase().replace(/\s+/g, "").trim();

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionBehavior = () => (reduceMotion.matches ? "auto" : "smooth");

  function hashString(input) {
    let hash = 2166136261;
    const text = String(input);
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  /* 确定性伪随机：同一商品/平台每次刷新得到同一组价格与券，方便收藏与复现 */
  function mulberry32(seed) {
    let state = seed >>> 0;
    return function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 价格改成「x9」结尾，更贴近电商到手价习惯 */
  function roundTo9(value) {
    const n = Math.max(9, Math.round(value));
    return n + ((9 - (n % 10) + 10) % 10);
  }

  function formatReviews(count) {
    if (count >= 10000) {
      const wan = (count / 10000).toFixed(1).replace(/\.0$/, "");
      return `${wan}万+`;
    }
    return `${count}+`;
  }

  /* ---------------------------------------------------------
     优惠券与到手价
     --------------------------------------------------------- */

  function couponThreshold(price) {
    if (price < 59) return 29;
    const seeds = [59, 99, 199, 299, 499, 799, 999, 1499, 1999, 2999, 4999];
    let threshold = seeds[0];
    for (const seed of seeds) if (seed <= price) threshold = seed;
    return threshold;
  }

  function makePlatformCoupon(key, price, rnd) {
    const rate = PLATFORM_COUPON_RATE[key] || 0.04;
    const threshold = couponThreshold(price);
    let amount = Math.max(5, Math.round((price * rate * (0.75 + rnd() * 0.7)) / 5) * 5);
    amount = Math.min(amount, Math.max(5, Math.floor((price * 0.12) / 5) * 5));
    if (key === "pdd") return { amount, label: `百亿补贴 ¥${amount}` };
    if (key === "vip") return { amount, label: `特卖券 满${threshold}减${amount}` };
    return { amount, label: `满${threshold}减${amount}` };
  }

  /* 每个平台生成「原价 = 券后价 + 平台券 + 店铺券」，并保证原价以 9 结尾 */
  function makeOffer(key, price, rnd) {
    const platformCoupon = makePlatformCoupon(key, price, rnd);
    const storeBase = Math.max(5, Math.round((price * (0.012 + rnd() * 0.026)) / 5) * 5);
    let original = roundTo9(price + platformCoupon.amount + storeBase);
    while (original - price - platformCoupon.amount < 5) original += 10;
    const storeAmount = original - price - platformCoupon.amount;
    return {
      key,
      name: PLATFORMS[key].name,
      color: PLATFORMS[key].color,
      price,
      original,
      platformCoupon,
      storeCoupon: { amount: storeAmount, label: `店铺券 ¥${storeAmount}` },
      couponTotal: original - price,
      couponCount: 2,
    };
  }

  function summarizeProduct(product, offers) {
    const sorted = offers.slice().sort((a, b) => a.price - b.price || PLATFORM_KEYS.indexOf(a.key) - PLATFORM_KEYS.indexOf(b.key));
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const avg = sorted.reduce((sum, offer) => sum + offer.price, 0) / sorted.length;
    const save = Math.max(0, Math.round(avg - lowest.price));
    const savePct = avg > 0 ? Math.round(((avg - lowest.price) / avg) * 100) : 0;
    return { ...product, offers: sorted, lowest, highest, avg, save, savePct };
  }

  function buildCuratedProduct(raw, index) {
    /* 已收录商品缺少报价的平台，按平台价格系数补齐，保证每款都汇总 6 大平台 */
    const present = Object.entries(raw.prices);
    const minPresent = Math.min(...present.map(([, price]) => price));
    const avgPrice = present.reduce((sum, [, price]) => sum + price, 0) / present.length;
    const avgBias = present.reduce((sum, [key]) => sum + PLATFORM_BIAS[key], 0) / present.length;

    const offers = PLATFORM_KEYS.map((key) => {
      const rnd = mulberry32(hashString(`curated|${raw.id}|${key}`));
      let price = raw.prices[key];
      if (typeof price !== "number") {
        const jitter = (rnd() - 0.5) * 0.04;
        price = roundTo9((avgPrice / avgBias) * (PLATFORM_BIAS[key] + jitter));
        if (price < minPresent) price = minPresent + 10;
        else if (price === minPresent) price += 10;
      }
      return makeOffer(key, price, rnd);
    });
    return summarizeProduct(
      {
        ...raw,
        index,
        isSimulated: false,
        categoryIndex: CATEGORY_ORDER.indexOf(raw.category),
      },
      offers
    );
  }

  const DISPLAY_ORDER = [
    "sony-xm5", "delonghi-ecam", "estee-serum", "nike-pegasus-41", "fjallraven-kanken", "tosummer-candle",
    "airpods-pro-2", "ecovacs-t30", "lancome-serum", "camel-tent", "uniqlo-puffer", "mijia-lamp",
    "mx-keys-s", "midea-airfryer", "anessa-sunscreen", "decathlon-yogamat", "samsonite-carryon", "muji-bedding",
    "xiaomi-powerbank", "dyson-hd15", "philips-toothbrush", "yonex-racket", "warrior-canvas", "zoji-thermos",
    "marshall-emberton", "joyoung-blender", "lancome-foundation", "spalding-basketball", "bananain-sunjacket", "muji-diffuser",
    "xiaomi-pad", "midea-ricecooker", "ysl-lipstick", "skii-cream", "kerastase-shampoo", "netease-latex-pillow",
  ];
  const displayRank = new Map(DISPLAY_ORDER.map((id, i) => [id, i]));
  const orderedRaw = RAW_PRODUCTS.slice().sort((a, b) => (displayRank.get(a.id) ?? 999) - (displayRank.get(b.id) ?? 999));
  const products = orderedRaw.map((raw, index) => buildCuratedProduct(raw, index));
  const productById = new Map(products.map((product) => [product.id, product]));

  /* ---------------------------------------------------------
     品类蓝图：任意商品词都能对应到品牌池 / 型号 / 价格带
     --------------------------------------------------------- */

  const BLUEPRINT_DEFS = {
    /* ---------- 服饰鞋包 ---------- */
    "雪地靴": {
      category: "服饰鞋包", base: 359, icon: "boot",
      aliases: ["雪靴", "加绒靴", "棉靴", "雪地棉靴", "ugg"],
      brands: [["UGG", 3.2], ["骆驼", 1.22], ["斯凯奇", 1.45], ["回力", 0.62], ["百丽", 1.32], ["热风", 0.82], ["达芙妮", 0.78], ["JEEP", 1.12]],
      models: ["经典短筒", "户外防滑厚底", "皮毛一体", "加绒保暖中筒", "轻便防泼水"],
      specs: ["加绒保暖 · 防滑橡胶底 · 36-44 码", "皮毛一体 · 平底防滑 · 短筒/中筒可选"],
    },
    "马丁靴": {
      category: "服饰鞋包", base: 329, icon: "boot",
      aliases: ["马丁鞋", "工装靴", "短靴", "切尔西靴"],
      brands: [["Dr. Martens", 2.6], ["骆驼", 1.15], ["百丽", 1.35], ["天美意", 1.05], ["热风", 0.85], ["回力", 0.6], ["森马", 0.7], ["JEEP", 1.1]],
      models: ["经典 8 孔", "复古工装", "切尔西", "厚底增高", "软皮短靴"],
      specs: ["头层牛皮 · 橡胶大底 · 男女同款", "复古做旧 · 系带设计 · 四季可穿"],
    },
    "帆布鞋": {
      category: "服饰鞋包", base: 169, icon: "shoe",
      aliases: ["板鞋", "休闲鞋"],
      brands: [["匡威", 1.9], ["Vans", 1.8], ["回力", 0.75], ["飞跃", 0.68], ["人本", 0.6], ["热风", 0.9], ["森马", 0.85], ["骆驼", 1.1]],
      models: ["经典高帮", "低帮百搭", "厚底增高", "复古 1970s", "一脚蹬"],
      specs: ["帆布鞋面 · 硫化橡胶底 · 男女同款", "经典低帮 · 透气耐穿 · 多色可选"],
    },
    "羽绒服": {
      category: "服饰鞋包", base: 699, icon: "jacket",
      aliases: ["羽绒外套", "棉服"],
      brands: [["波司登", 1.7], ["优衣库", 1.05], ["鸭鸭", 0.75], ["骆驼", 0.95], ["北面", 2.7], ["太平鸟", 1.1], ["森马", 0.75], ["雪中飞", 0.7]],
      models: ["轻薄短款", "加厚连帽", "长款过膝", "面包服", "户外防风"],
      specs: ["90% 白鸭绒 · 防风锁温", "高蓬松度 · 轻盈保暖 · 多色可选"],
    },
    "卫衣": {
      category: "服饰鞋包", base: 229, icon: "apparel",
      aliases: ["连帽卫衣", "圆领卫衣"],
      brands: [["优衣库", 0.95], ["太平鸟", 1.15], ["森马", 0.7], ["FILA", 1.8], ["Champion", 1.6], ["回力", 0.72], ["唐狮", 0.7], ["GAP", 1.05]],
      models: ["重磅纯棉", "连帽加绒", "圆领基础", "美式复古", "落肩宽松"],
      specs: ["380g 重磅棉 · 男女同款", "加绒内里 · 落肩廓形"],
    },
    "毛衣": {
      category: "服饰鞋包", base: 259, icon: "apparel",
      aliases: ["针织衫", "羊毛衫"],
      brands: [["优衣库", 0.95], ["太平鸟", 1.15], ["森马", 0.7], ["热风", 0.85], ["唐狮", 0.72], ["GAP", 1.0], ["恒源祥", 1.05], ["鸭鸭", 0.8]],
      models: ["半高领打底", "圆领基础", "粗针麻花", "宽松落肩", "羊毛混纺"],
      specs: ["羊毛混纺 · 柔软亲肤", "加厚针织 · 不易起球"],
    },
    "连衣裙": {
      category: "服饰鞋包", base: 299, icon: "apparel",
      aliases: ["裙子", "长裙"],
      brands: [["太平鸟", 1.25], ["优衣库", 0.95], ["ONLY", 1.1], ["热风", 0.9], ["森马", 0.75], ["拉夏贝尔", 0.85], ["唐狮", 0.75], ["GAP", 1.05]],
      models: ["法式碎花", "针织收腰", "小黑裙", "衬衫长裙", "度假吊带"],
      specs: ["收腰显瘦 · 中长款", "法式印花 · 垂感面料"],
    },
    "睡衣": {
      category: "服饰鞋包", base: 169, icon: "apparel",
      aliases: ["家居服", "睡袍"],
      brands: [["蕉内", 1.35], ["优衣库", 0.95], ["芬腾", 0.85], ["南极人", 0.55], ["猫人", 0.8], ["太平鸟", 1.1], ["森马", 0.72], ["热风", 0.85]],
      models: ["珊瑚绒加厚", "纯棉长袖", "冰丝薄款", "家居服套装", "可外穿"],
      specs: ["亲肤纯棉 · 长袖长裤", "加厚珊瑚绒 · 冬季保暖"],
    },
    "双肩包": {
      category: "服饰鞋包", base: 249, icon: "bag",
      aliases: ["背包", "书包", "通勤包"],
      brands: [["北极狐", 1.25], ["新秀丽", 2.2], ["小米", 0.85], ["国家地理", 1.3], ["JanSport", 1.05], ["回力", 0.55], ["卡拉羊", 0.8], ["迪卡侬", 0.85]],
      models: ["16 寸通勤", "轻量防泼水", "大容量旅行", "复古方包", "商务电脑包"],
      specs: ["16 英寸电脑仓 · 防泼水", "轻量背负 · 大容量分区"],
    },
    "行李箱": {
      category: "服饰鞋包", base: 399, icon: "bag",
      aliases: ["拉杆箱", "登机箱", "旅行箱"],
      brands: [["新秀丽", 2.8], ["小米", 0.85], ["外交官", 1.5], ["90 分", 1.1], ["美旅", 1.45], ["回力", 0.6], ["汉客", 0.9], ["不莱玫", 0.95]],
      models: ["20 寸登机", "24 寸托运", "铝框万向轮", "PC 静音箱", "大容量拉杆箱"],
      specs: ["20 寸登机 · 静音万向轮 · TSA 锁", "PC 材质 · 抗压箱体 · 多尺寸可选"],
    },

    /* ---------- 数码影音 ---------- */
    "降噪耳机": {
      category: "数码影音", base: 499, icon: "digital",
      aliases: ["耳机", "无线耳机", "头戴式耳机", "蓝牙耳机"],
      brands: [["索尼", 2.2], ["Bose", 2.4], ["Apple", 2.6], ["华为", 1.5], ["漫步者", 0.75], ["小米", 0.8], ["森海塞尔", 2.0], ["倍思", 0.55]],
      models: ["头戴式主动降噪", "入耳式真无线", "旗舰降噪", "轻量通勤", "空间音频"],
      specs: ["主动降噪 · 40h 续航 · 蓝牙 5.4", "真无线 · 深度降噪 · 无线充电"],
    },
    "蓝牙音箱": {
      category: "数码影音", base: 299, icon: "digital",
      aliases: ["音箱", "音响", "便携音箱"],
      brands: [["JBL", 1.3], ["Marshall", 2.2], ["漫步者", 0.8], ["索尼", 1.7], ["Bose", 2.4], ["华为", 1.3], ["小米", 0.8], ["雷蛇", 1.1]],
      models: ["便携防水", "复古桌面", "重低音户外", "智能语音", "长续航"],
      specs: ["IPX7 防水 · 24h 续航", "重低音单元 · 蓝牙 5.3"],
    },
    "手机": {
      category: "数码影音", base: 1999, icon: "digital",
      aliases: ["智能手机", "5g手机"],
      brands: [["Apple", 3.2], ["华为", 2.6], ["小米", 1.5], ["vivo", 1.4], ["OPPO", 1.4], ["荣耀", 1.35], ["一加", 1.65], ["realme", 1.0]],
      models: ["旗舰直屏", "超清影像", "长续航", "轻薄自拍", "性能电竞"],
      specs: ["12GB+256GB · 5G 全网通", "8GB+256GB · 5000mAh · 5G"],
    },
    "手机壳": {
      category: "数码影音", base: 39, icon: "digital",
      aliases: ["保护壳", "手机保护套", "磁吸壳"],
      brands: [["图拉斯", 1.7], ["倍思", 0.95], ["绿联", 0.9], ["闪魔", 0.72], ["亿色", 0.82], ["摩米士", 1.25], ["PITAKA", 3.2], ["品胜", 0.78]],
      models: ["磁吸防摔", "透明硅胶", "磨砂半透", "液态硅胶", "全包镜头"],
      specs: ["适配多机型 · 磁吸防摔 · 镜头全包", "适配多机型 · 液态硅胶 · 亲肤不沾指纹"],
    },
    "平板": {
      category: "数码影音", base: 1499, icon: "digital",
      aliases: ["平板电脑"],
      brands: [["Apple", 2.6], ["华为", 1.6], ["小米", 1.2], ["荣耀", 1.15], ["联想", 1.25], ["OPPO", 1.2], ["vivo", 1.15], ["三星", 1.9]],
      models: ["11 英寸影音", "高刷学习", "轻薄办公", "儿童护眼", "手写笔套装"],
      specs: ["8GB+256GB · 11 英寸高刷屏", "8GB+128GB · 2.5K 护眼屏"],
    },
    "笔记本电脑": {
      category: "数码影音", base: 3999, icon: "digital",
      aliases: ["电脑", "笔记本", "轻薄本"],
      brands: [["联想", 1.15], ["华为", 1.35], ["Apple", 2.4], ["华硕", 1.2], ["惠普", 1.05], ["戴尔", 1.15], ["小米", 1.0], ["荣耀", 0.95]],
      models: ["轻薄办公", "全能本", "游戏本", "长续航学生本", "高性能创作"],
      specs: ["16GB+512GB · 轻薄本", "16GB+1TB · 高刷屏 · 独显"],
    },
    "机械键盘": {
      category: "数码影音", base: 259, icon: "digital",
      aliases: ["键盘"],
      brands: [["罗技", 1.7], ["雷蛇", 1.5], ["Keychron", 1.8], ["樱桃", 1.6], ["达尔优", 0.8], ["狼蛛", 0.6], ["腹灵", 1.0], ["ikbc", 1.1]],
      models: ["87 键无线三模", "98 键客制化", "静音红轴", "电竞 RGB", "矮轴办公"],
      specs: ["三模无线 · 热插拔 · RGB", "PBT 键帽 · 静音轴体 · 有线/无线"],
    },
    "充电宝": {
      category: "数码影音", base: 129, icon: "digital",
      aliases: ["移动电源", "快充充电宝"],
      brands: [["Anker 安克", 1.6], ["小米", 1.0], ["罗马仕", 0.75], ["倍思", 0.9], ["绿联", 0.95], ["品胜", 0.8], ["紫米", 0.95], ["摩米士", 1.1]],
      models: ["20000mAh 快充", "自带线", "磁吸无线", "轻薄 10000mAh", "笔记本快充"],
      specs: ["20000mAh · 22.5W 快充 · 自带线", "10000mAh · 磁吸无线 · 轻薄"],
    },
    "智能手表": {
      category: "数码影音", base: 899, icon: "digital",
      aliases: ["手表", "运动手表"],
      brands: [["Apple", 3.0], ["华为", 1.8], ["小米", 0.85], ["佳明", 2.6], ["OPPO", 1.2], ["荣耀", 1.0], ["Amazfit", 0.75], ["三星", 1.7]],
      models: ["健康监测", "运动户外", "长续航", "独立通话", "方形大屏"],
      specs: ["GPS+蓝牙 · 血氧心率 · 5ATM", "eSIM 独立通话 · 100+ 运动模式"],
    },
    "相机": {
      category: "数码影音", base: 2999, icon: "digital",
      aliases: ["微单", "数码相机", "拍立得"],
      brands: [["佳能", 1.2], ["索尼", 1.35], ["尼康", 1.2], ["富士", 1.45], ["大疆", 1.0], ["松下", 1.15], ["奥林巴斯", 1.0], ["GoPro", 1.1]],
      models: ["微单入门", "Vlog 翻转屏", "复古旁轴", "运动防抖", "旅行套机"],
      specs: ["微单套机 · 4K 视频 · 翻转屏", "便携卡片机 · 4K 防抖"],
    },

    /* ---------- 家用电器 ---------- */
    "咖啡机": {
      category: "家用电器", base: 899, icon: "appliance",
      aliases: ["全自动咖啡机", "意式咖啡机", "胶囊咖啡机"],
      brands: [["德龙", 1.8], ["飞利浦", 1.4], ["柏翠", 0.9], ["美的", 0.95], ["苏泊尔", 0.9], ["九阳", 0.85], ["小熊", 0.65], ["Nespresso", 1.6]],
      models: ["全自动意式", "半自动奶泡", "胶囊便携", "美式滴漏", "研磨一体"],
      specs: ["15Bar 萃取 · 自动清洗 · 奶泡系统", "一键现磨 · 研磨一体 · 家用商用"],
    },
    "空气炸锅": {
      category: "家用电器", base: 259, icon: "appliance",
      aliases: ["炸锅"],
      brands: [["美的", 1.0], ["苏泊尔", 1.05], ["九阳", 0.95], ["小熊", 0.8], ["米家", 0.95], ["飞利浦", 1.8], ["利仁", 0.75], ["格兰仕", 0.85]],
      models: ["5L 可视", "6L 大容量", "蒸汽嫩烤", "双篮分区", "迷你 3L"],
      specs: ["5L 大容量 · 可视窗口 · 不粘炸篮", "360° 热风循环 · 无油低脂 · 8 大菜单"],
    },
    "电饭煲": {
      category: "家用电器", base: 299, icon: "appliance",
      aliases: ["电饭锅"],
      brands: [["美的", 1.0], ["苏泊尔", 1.05], ["九阳", 0.95], ["米家", 0.9], ["虎牌", 2.2], ["象印", 2.4], ["小熊", 0.8], ["格兰仕", 0.85]],
      models: ["4L IH 电磁", "3L 迷你", "5L 大容量", "球釜内胆", "低糖沥米"],
      specs: ["4L · IH 加热 · 球釜内胆 · 24h 预约", "3L · 智能预约 · 不粘内胆"],
    },
    "破壁机": {
      category: "家用电器", base: 399, icon: "appliance",
      aliases: ["料理机", "豆浆机"],
      brands: [["九阳", 1.1], ["美的", 1.0], ["苏泊尔", 1.05], ["小熊", 0.8], ["西屋", 1.8], ["摩飞", 1.3], ["米家", 0.9], ["奥克斯", 0.7]],
      models: ["轻音免滤", "加热豆浆", "大容量商用", "迷你便携", "自清洗"],
      specs: ["1.75L · 轻音低噪 · 免滤豆浆", "1.5L · 加热破壁 · 一键清洗"],
    },
    "扫地机器人": {
      category: "家用电器", base: 1899, icon: "appliance",
      aliases: ["扫地机", "扫拖机器人", "扫拖一体"],
      brands: [["科沃斯", 1.4], ["石头", 1.5], ["追觅", 1.4], ["云鲸", 1.55], ["米家", 1.0], ["美的", 0.85], ["海尔", 0.85], ["iRobot", 1.5]],
      models: ["扫拖一体", "全能基站", "自动集尘", "热水洗拖布", "超薄机身"],
      specs: ["扫拖一体 · 自动集尘 · 激光导航", "全能基站 · 热水洗拖布 · 自动上下水"],
    },
    "吹风机": {
      category: "家用电器", base: 299, icon: "appliance",
      aliases: ["电吹风", "高速吹风机"],
      brands: [["戴森", 3.0], ["徕芬", 0.85], ["小米", 0.7], ["松下", 1.5], ["飞利浦", 1.0], ["追觅", 0.95], ["直白", 0.8], ["康夫", 0.55]],
      models: ["高速负离子", "家用大功率", "便携折叠", "恒温护发", "造型风嘴套装"],
      specs: ["11 万转高速 · 负离子护发 · 低噪", "1600W 大功率 · 恒温护发 · 便携"],
    },
    "取暖器": {
      category: "家用电器", base: 259, icon: "appliance",
      aliases: ["电暖器", "暖风机"],
      brands: [["美的", 1.0], ["格力", 1.1], ["艾美特", 1.05], ["先锋", 0.9], ["米家", 0.95], ["松下", 1.6], ["小熊", 0.8], ["志高", 0.75]],
      models: ["石墨烯速热", "油汀恒温", "踢脚线", "暖风机", "小太阳"],
      specs: ["石墨烯速热 · 3 秒出暖 · 倾倒断电", "油汀 13 片 · 恒温节能 · 加湿盒"],
    },
    "加湿器": {
      category: "家用电器", base: 199, icon: "appliance",
      aliases: ["无雾加湿器", "空气加湿器"],
      brands: [["米家", 0.95], ["美的", 1.0], ["小熊", 0.8], ["北鼎", 1.6], ["飞利浦", 1.3], ["德尔玛", 0.8], ["亚都", 0.95], ["格力", 1.05]],
      models: ["无雾冷蒸发", "大容量落地", "卧室静音", "桌面迷你", "母婴除菌"],
      specs: ["4L 大容量 · 无雾加湿 · 静音", "UV 除菌 · 恒湿 · 上加水"],
    },
    "电热水壶": {
      category: "家用电器", base: 129, icon: "appliance",
      aliases: ["热水壶", "烧水壶"],
      brands: [["美的", 1.0], ["苏泊尔", 1.0], ["九阳", 0.95], ["米家", 0.95], ["象印", 2.2], ["虎牌", 2.1], ["小熊", 0.8], ["格兰仕", 0.85]],
      models: ["保温恒温", "316 不锈钢", "折叠便携", "大容量 1.7L", "恒温调奶"],
      specs: ["1.5L · 316 不锈钢 · 恒温保温", "1.7L · 快速沸腾 · 防干烧"],
    },

    /* ---------- 美妆个护 ---------- */
    "粉底液": {
      category: "美妆个护", base: 219, icon: "beauty",
      aliases: ["粉底", "底妆", "粉底霜"],
      brands: [["兰蔻", 2.6], ["雅诗兰黛", 2.8], ["圣罗兰", 2.7], ["阿玛尼", 2.9], ["魅可", 2.0], ["珀莱雅", 1.0], ["完美日记", 0.6], ["欧莱雅", 1.1]],
      models: ["持妆轻透", "沁水养肤", "柔雾哑光", "奶油肌", "控油遮瑕"],
      specs: ["30ml · 持妆控油 · 自然色号", "30ml · 轻薄养肤 · 多色号可选"],
    },
    "口红": {
      category: "美妆个护", base: 179, icon: "beauty",
      aliases: ["唇膏", "唇釉", "彩妆"],
      brands: [["圣罗兰", 2.4], ["迪奥", 2.5], ["兰蔻", 2.2], ["魅可", 1.8], ["阿玛尼", 2.6], ["花西子", 1.1], ["完美日记", 0.6], ["卡姿兰", 0.8]],
      models: ["小金条哑光", "细管滋润", "丝绒唇釉", "镜面水光", "经典黑管"],
      specs: ["3.2g · 哑光丝绒 · 显白不拔干", "3g · 滋润不显唇纹 · 多色号可选"],
    },
    "面霜": {
      category: "美妆个护", base: 329, icon: "beauty",
      aliases: ["乳霜", "保湿霜"],
      brands: [["兰蔻", 2.8], ["雅诗兰黛", 2.9], ["SK-II", 3.6], ["海蓝之谜", 4.8], ["珀莱雅", 1.0], ["薇诺娜", 1.35], ["珂润", 1.25], ["欧莱雅", 1.15]],
      models: ["抗老修护", "保湿补水", "舒缓敏感", "熬夜急救", "轻盈乳霜"],
      specs: ["50ml · 紧致抗老 · 滋润修护", "50g · 补水保湿 · 敏感肌可用"],
    },
    "精华": {
      category: "美妆个护", base: 369, icon: "beauty",
      aliases: ["精华液", "肌底液", "精华露"],
      brands: [["雅诗兰黛", 2.9], ["兰蔻", 2.7], ["SK-II", 3.5], ["资生堂", 2.2], ["修丽可", 3.2], ["珀莱雅", 1.0], ["薇诺娜", 1.2], ["欧莱雅", 1.15]],
      models: ["小棕瓶修护", "小黑瓶肌底", "抗氧提亮", "淡斑美白", "舒缓维稳"],
      specs: ["50ml · 修护屏障 · 提亮肤色", "30ml · 紧致淡纹 · 易吸收"],
    },
    "防晒霜": {
      category: "美妆个护", base: 139, icon: "beauty",
      aliases: ["防晒乳", "防晒", "防晒露"],
      brands: [["安热沙", 1.8], ["兰蔻", 2.5], ["资生堂", 1.9], ["薇诺娜", 1.3], ["蜜丝婷", 0.75], ["碧柔", 0.75], ["欧莱雅", 1.1], ["怡思丁", 1.2]],
      models: ["小金瓶户外", "清爽不油腻", "敏感肌物理", "水感隔离", "儿童防晒"],
      specs: ["60ml · SPF50+ PA++++ · 防水防汗", "50ml · 清爽成膜 · 通勤不搓泥"],
    },
    "洗发水": {
      category: "美妆个护", base: 99, icon: "beauty",
      aliases: ["洗发露", "洗头水"],
      brands: [["卡诗", 2.8], ["海飞丝", 0.75], ["清扬", 0.8], ["潘婷", 0.7], ["欧莱雅", 0.95], ["施华蔻", 0.95], ["滋源", 0.9], ["阿道夫", 0.75]],
      models: ["控油蓬松", "去屑止痒", "修护干枯", "强韧防脱", "香氛留香"],
      specs: ["500ml · 控油蓬松 · 无硅油", "500ml · 去屑止痒 · 清爽留香"],
    },
    "沐浴露": {
      category: "美妆个护", base: 69, icon: "beauty",
      aliases: ["沐浴乳", "沐浴液"],
      brands: [["多芬", 0.95], ["力士", 0.85], ["舒肤佳", 0.8], ["欧舒丹", 2.8], ["祖玛珑", 3.2], ["半亩花田", 0.7], ["薇诺娜", 1.6], ["六神", 0.6]],
      models: ["氨基酸温和", "持久留香", "除螨净痘", "保湿滋润", "清爽控油"],
      specs: ["500ml · 氨基酸表活 · 温和清洁", "500g · 持久留香 · 保湿不紧绷"],
    },
    "身体乳": {
      category: "美妆个护", base: 89, icon: "beauty",
      aliases: ["润肤乳", "身体霜"],
      brands: [["凡士林", 0.8], ["欧舒丹", 2.6], ["妮维雅", 0.8], ["适乐肤", 1.5], ["玉泽", 1.4], ["半亩花田", 0.75], ["多芬", 0.9], ["雅顿", 1.6]],
      models: ["烟酰胺焕亮", "果酸嫩肤", "神经酰胺修护", "持久留香", "清爽不粘"],
      specs: ["400ml · 烟酰胺提亮 · 滋润不粘", "250ml · 修护屏障 · 舒缓干燥"],
    },
    "香水": {
      category: "美妆个护", base: 399, icon: "beauty",
      aliases: ["淡香水", "香氛"],
      brands: [["香奈儿", 3.0], ["迪奥", 2.8], ["祖玛珑", 2.9], ["圣罗兰", 2.7], ["阿玛尼", 2.6], ["观夏", 2.2], ["冰希黎", 0.7], ["名创优品", 0.35]],
      models: ["花香调淡香", "木质调", "柑橘清新", "沙龙香", "持久留香"],
      specs: ["50ml · 木质花香调 · 持久留香", "30ml · 清新柑橘调 · 通勤百搭"],
    },
    "面膜": {
      category: "美妆个护", base: 119, icon: "beauty",
      aliases: ["补水面膜", "贴片面膜"],
      brands: [["敷尔佳", 1.2], ["薇诺娜", 1.4], ["珀莱雅", 1.0], ["欧莱雅", 1.1], ["SK-II", 4.5], ["蒂佳婷", 0.9], ["自然堂", 0.8], ["可复美", 1.25]],
      models: ["补水修护", "舒缓敏感", "清洁泥膜", "提亮抗氧", "睡眠免洗"],
      specs: ["10 片 · 补水修护 · 敏感肌可用", "5 片 · 清洁控油 · 舒缓保湿"],
    },
    "护手霜": {
      category: "美妆个护", base: 49, icon: "beauty",
      aliases: ["手霜", "护手乳"],
      brands: [["欧舒丹", 2.8], ["凡士林", 0.7], ["资生堂", 1.8], ["曼秀雷敦", 0.75], ["半亩花田", 0.8], ["隆力奇", 0.55], ["妮维雅", 0.8], ["香邂格蕾", 1.9]],
      models: ["乳木果滋润", "清爽不粘", "樱花香氛", "修护干裂", "便携礼盒"],
      specs: ["75ml · 乳木果滋润 · 不粘腻", "50ml · 便携装 · 持久留香"],
    },
    "眼影盘": {
      category: "美妆个护", base: 169, icon: "beauty",
      aliases: ["眼影"],
      brands: [["完美日记", 0.7], ["花西子", 1.4], ["3CE", 1.5], ["NARS", 2.6], ["魅可", 2.0], ["橘朵", 0.65], ["酵色", 0.85], ["迪奥", 2.9]],
      models: ["九色大地盘", "四色通勤盘", "珠光闪粉", "哑光日常", "十二色专业"],
      specs: ["9 色 · 哑光珠光 · 日常百搭", "4 色 · 便携通勤 · 细腻显色"],
    },

    /* ---------- 运动户外 ---------- */
    "运动鞋": {
      category: "运动户外", base: 399, icon: "shoe",
      aliases: ["球鞋", "休闲运动鞋"],
      brands: [["耐克", 1.9], ["阿迪达斯", 1.75], ["安踏", 1.0], ["李宁", 1.08], ["斯凯奇", 1.25], ["New Balance", 1.55], ["回力", 0.55], ["特步", 0.8]],
      models: ["复古休闲", "轻量缓震", "透气网面", "百搭板鞋", "专业跑步"],
      specs: ["透气网面 · 缓震中底 · 男女同款", "轻量回弹 · 防滑耐磨 · 日常通勤"],
    },
    "跑鞋": {
      category: "运动户外", base: 459, icon: "shoe",
      aliases: ["跑步鞋", "慢跑鞋"],
      brands: [["耐克", 1.8], ["阿迪达斯", 1.75], ["亚瑟士", 1.65], ["索康尼", 1.6], ["李宁", 1.05], ["安踏", 0.95], ["特步", 0.85], ["HOKA", 2.1]],
      models: ["缓震回弹", "轻量竞速", "稳定支撑", "透气网面", "越野防滑"],
      specs: ["透气网面 · 缓震中底 · 男女同款", "轻量回弹 · 防滑耐磨 · 日常训练"],
    },
    "篮球": {
      category: "运动户外", base: 159, icon: "sport",
      aliases: [],
      brands: [["斯伯丁", 1.4], ["威尔胜", 1.5], ["摩腾", 1.35], ["李宁", 1.0], ["耐克", 1.6], ["阿迪达斯", 1.4], ["红双喜", 0.8], ["世达", 0.9]],
      models: ["7 号成人", "6 号女子", "5 号青少年", "室外耐磨", "室内超纤"],
      specs: ["7 号 · PU 材质 · 室外耐磨", "7 号 · 超纤吸湿 · 室内比赛用球"],
    },
    "羽毛球拍": {
      category: "运动户外", base: 269, icon: "sport",
      aliases: ["球拍", "羽毛球"],
      brands: [["尤尼克斯", 1.9], ["李宁", 1.3], ["威克多", 1.5], ["川崎", 0.9], ["薰风", 0.85], ["红双喜", 0.6], ["迪卡侬", 0.7], ["凯胜", 1.2]],
      models: ["全碳素超轻", "进攻型", "均衡控制", "双拍套装", "入门训练"],
      specs: ["全碳素 · 4U 轻量 · 已穿线", "攻守均衡 · 碳纤维拍框 · 送拍套"],
    },
    "瑜伽垫": {
      category: "运动户外", base: 129, icon: "sport",
      aliases: ["瑜伽", "健身垫"],
      brands: [["Lululemon", 3.2], ["迪卡侬", 0.8], ["Keep", 0.9], ["奥义", 0.75], ["哈他", 0.85], ["李宁", 0.95], ["安踏", 0.9], ["Yottoy", 0.8]],
      models: ["加厚防滑", "天然橡胶", "便携折叠", "初学者", "体位线加宽"],
      specs: ["183×61cm · TPE 加厚 · 防滑", "5mm · 天然橡胶 · 体位线"],
    },
    "帐篷": {
      category: "运动户外", base: 399, icon: "sport",
      aliases: ["露营", "野营", "露营帐篷"],
      brands: [["骆驼", 1.0], ["牧高笛", 1.35], ["挪客", 1.25], ["探路者", 1.3], ["迪卡侬", 0.85], ["黑鹿", 1.2], ["原始人", 1.05], ["北极狼", 0.8]],
      models: ["自动速开", "公园野餐", "户外露营", "天幕套装", "防雨防风"],
      specs: ["3-4 人 · 自动速开 · 防雨防晒", "2-3 人 · 轻量便携 · 防泼水"],
    },
    "登山鞋": {
      category: "运动户外", base: 469, icon: "boot",
      aliases: ["徒步鞋", "户外鞋"],
      brands: [["骆驼", 1.0], ["探路者", 1.25], ["凯乐石", 1.85], ["哥伦比亚", 1.85], ["北面", 2.3], ["迪卡侬", 0.75], ["MERRELL", 1.65], ["萨洛蒙", 1.95]],
      models: ["防滑徒步", "防水高帮", "轻量低帮", "真皮耐磨", "秋冬保暖"],
      specs: ["防水鞋面 · 抓地大底 · 防滑耐磨", "中帮 · 透气网布 · 轻量徒步"],
    },
    "滑雪服": {
      category: "运动户外", base: 499, icon: "jacket",
      aliases: ["滑雪衣", "滑雪装备"],
      brands: [["迪卡侬", 0.85], ["骆驼", 1.05], ["探路者", 1.4], ["北面", 2.8], ["伯希和", 1.2], ["凯乐石", 1.9], ["BURTON", 2.4], ["南恩", 1.0]],
      models: ["男女套装", "防风防水", "加厚保暖", "单板滑雪", "儿童款"],
      specs: ["防水 10000mm · 透气保暖 · 套装", "防风防雪 · 加厚内胆 · 可拆卸"],
    },
    "哑铃": {
      category: "运动户外", base: 99, icon: "sport",
      aliases: ["健身哑铃", "哑铃套装"],
      brands: [["Keep", 1.1], ["迪卡侬", 0.9], ["李宁", 1.0], ["舒华", 1.5], ["爱康", 1.3], ["PROIRON", 0.85], ["铁人", 0.9], ["军霞", 1.2]],
      models: ["可调节", "包胶防滑", "浸塑小重量", "女士塑形", "家用套装"],
      specs: ["5kg×2 · 包胶防滑 · 男女通用", "可调节 2.5-12.5kg · 快速换重"],
    },

    /* ---------- 家居生活 ---------- */
    "香薰蜡烛": {
      category: "家居生活", base: 99, icon: "home",
      aliases: ["香薰", "香氛蜡烛", "蜡烛"],
      brands: [["观夏", 2.4], ["祖玛珑", 3.0], ["蒂普提克", 3.2], ["野兽派", 1.8], ["roopy", 0.8], ["名创优品", 0.35], ["素士", 0.9], ["无印良品", 0.95]],
      models: ["雪松木质", "白茶花香", "大豆蜡手工", "礼盒套装", "助眠薰衣草"],
      specs: ["200g · 天然大豆蜡 · 燃烧约 40h", "150g · 植物精油 · 礼盒装"],
    },
    "香薰机": {
      category: "家居生活", base: 169, icon: "home",
      aliases: ["扩香机", "香氛机"],
      brands: [["无印良品", 1.2], ["网易严选", 0.9], ["小米", 0.85], ["北鼎", 1.6], ["素士", 1.0], ["小熊", 0.75], ["德尔玛", 0.7], ["美的", 0.9]],
      models: ["超声波静音", "木纹家居", "大容量落地", "带夜灯", "车载便携"],
      specs: ["300ml · 超声波雾化 · 静音", "500ml · 木纹机身 · 暖光夜灯"],
    },
    "四件套": {
      category: "家居生活", base: 259, icon: "home",
      aliases: ["床品", "被套", "床单四件套"],
      brands: [["水星家纺", 1.0], ["罗莱", 1.8], ["富安娜", 1.5], ["无印良品", 1.35], ["网易严选", 0.95], ["南极人", 0.55], ["洁丽雅", 0.7], ["梦洁", 1.4]],
      models: ["60 支长绒棉", "水洗棉", "磨毛加厚", "天丝冰感", "刺绣婚庆"],
      specs: ["1.8m 床 · 60 支长绒棉 · 4 件套", "1.5m 床 · 水洗棉 · 亲肤透气"],
    },
    "枕头": {
      category: "家居生活", base: 129, icon: "home",
      aliases: ["枕芯", "乳胶枕", "护颈枕"],
      brands: [["网易严选", 0.95], ["水星家纺", 1.0], ["罗莱", 1.6], ["无印良品", 1.3], ["睡眠博士", 0.9], ["富安娜", 1.4], ["洁丽雅", 0.75], ["亚朵", 1.5]],
      models: ["泰国乳胶", "记忆棉护颈", "羽绒枕", "荞麦枕", "儿童枕"],
      specs: ["60×38cm · 天然乳胶 · 波浪护颈", "记忆棉 · 慢回弹 · 可拆洗枕套"],
    },
    "保温杯": {
      category: "家居生活", base: 129, icon: "home",
      aliases: ["水杯", "杯子", "保温壶"],
      brands: [["象印", 1.9], ["虎牌", 1.8], ["膳魔师", 1.7], ["哈尔斯", 0.8], ["富光", 0.65], ["小米", 0.85], ["乐扣乐扣", 0.9], ["星巴克", 1.5]],
      models: ["316 不锈钢", "轻量便携", "大容量车载", "儿童吸管", "咖啡随行"],
      specs: ["500ml · 316 不锈钢 · 12h 保温", "480ml · 轻量便携 · 一键开合"],
    },
    "台灯": {
      category: "家居生活", base: 159, icon: "home",
      aliases: ["护眼灯", "学习台灯"],
      brands: [["米家", 0.95], ["松下", 1.6], ["飞利浦", 1.2], ["欧普", 0.95], ["雷士", 0.85], ["孩视宝", 1.1], ["明基", 2.6], ["小米", 0.9]],
      models: ["国 AA 护眼", "台夹两用", "全光谱学习", "床头氛围", "无线充电"],
      specs: ["国 AA 级照度 · 全光谱 · 无频闪", "充电式 · 三档调光 · 触控"],
    },
    "收纳箱": {
      category: "家居生活", base: 59, icon: "home",
      aliases: ["收纳盒", "整理箱"],
      brands: [["太力", 1.0], ["爱丽思", 1.2], ["禧天龙", 0.9], ["茶花", 0.8], ["无印良品", 1.6], ["网易严选", 0.95], ["京东京造", 0.85], ["美家日记", 0.7]],
      models: ["可折叠", "透明可视", "床底扁平", "带滑轮", "布艺防尘"],
      specs: ["60L×3 个 · 加厚耐压 · 带盖", "可折叠 · 透明可视 · 多尺寸"],
    },
    "炒锅": {
      category: "家居生活", base: 199, icon: "home",
      aliases: ["不粘锅", "平底锅", "锅具"],
      brands: [["苏泊尔", 1.0], ["爱仕达", 0.95], ["炊大皇", 0.85], ["双立人", 2.6], ["九阳", 0.9], ["美的", 0.9], ["卡罗特", 0.8], ["三禾", 1.1]],
      models: ["不粘炒锅", "铁锅无涂层", "麦饭石色", "轻量氮化", "电磁炉通用"],
      specs: ["32cm · 不粘涂层 · 燃气/电磁通用", "32cm · 无涂层铁锅 · 导热快"],
    },
    "电热毯": {
      category: "家居生活", base: 119, icon: "home",
      aliases: ["电褥子", "电热毯单人"],
      brands: [["彩虹", 1.0], ["南极人", 0.6], ["水星家纺", 1.1], ["美的", 0.95], ["小熊", 0.8], ["艾美特", 1.0], ["琴岛", 0.9], ["梦洁", 1.3]],
      models: ["单人除螨", "双人双控", "定时恒温", "可水洗", "办公室盖腿"],
      specs: ["1.8×1.5m · 双人双控 · 定时除螨", "1.5×0.8m · 单人 · 三档调温"],
    },

    /* ---------- 食品饮料 ---------- */
    "坚果": {
      category: "食品饮料", base: 69, icon: "food",
      aliases: ["每日坚果", "混合坚果", "坚果礼盒"],
      brands: [["三只松鼠", 0.95], ["良品铺子", 1.05], ["百草味", 0.9], ["洽洽", 0.85], ["沃隆", 1.2], ["来伊份", 1.0], ["中粮", 0.9], ["山萃", 1.1]],
      models: ["每日坚果混合", "夏威夷果", "碧根果", "核桃仁", "开心果"],
      specs: ["750g/30 袋 · 6 种坚果 · 独立小包", "500g · 原味无添加 · 罐装"],
    },
    "牛奶": {
      category: "食品饮料", base: 59, icon: "food",
      aliases: ["纯牛奶", "盒装牛奶"],
      brands: [["伊利", 0.95], ["蒙牛", 0.95], ["光明", 1.0], ["特仑苏", 1.35], ["金典", 1.4], ["认养一头牛", 1.15], ["三元", 0.9], ["君乐宝", 0.9]],
      models: ["全脂纯牛奶", "脱脂早餐奶", "有机纯牛奶", "高钙儿童奶", "娟姗牛奶"],
      specs: ["250ml×24 盒 · 全脂 · 3.2g 蛋白", "250ml×12 盒 · 高钙 · 早餐奶"],
    },
    "咖啡豆": {
      category: "食品饮料", base: 89, icon: "food",
      aliases: ["咖啡", "咖啡粉", "挂耳咖啡"],
      brands: [["星巴克", 1.6], ["瑞幸", 0.9], ["隅田川", 0.8], ["三顿半", 1.5], ["雀巢", 0.85], ["illy", 1.3], ["皮爷", 1.7], ["Seesaw", 1.4]],
      models: ["深烘意式", "中烘均衡", "浅烘果香", "冷萃拼配", "挂耳礼盒"],
      specs: ["500g · 阿拉比卡 · 中深烘焙", "250g×2 · 新鲜烘焙 · 意式拼配"],
    },
    "零食大礼包": {
      category: "食品饮料", base: 79, icon: "food",
      aliases: ["零食礼包", "零食礼盒", "零食"],
      brands: [["三只松鼠", 1.0], ["良品铺子", 1.1], ["百草味", 0.95], ["来伊份", 1.0], ["盐津铺子", 0.85], ["雅客", 0.8], ["旺旺", 0.75], ["盼盼", 0.7]],
      models: ["巨型礼盒", "肉脯组合", "辣味零食", "混合口味", "节日送礼"],
      specs: ["1500g · 30 包混合 · 礼盒装", "1000g · 肉脯坚果 · 送礼佳选"],
    },
    "巧克力": {
      category: "食品饮料", base: 69, icon: "food",
      aliases: ["黑巧克力", "巧克力礼盒"],
      brands: [["德芙", 0.95], ["费列罗", 1.4], ["歌帝梵", 2.6], ["好时", 1.0], ["瑞士莲", 1.5], ["明治", 1.0], ["每日黑巧", 1.2], ["士力架", 0.75]],
      models: ["黑巧 72%", "榛果牛奶", "夹心礼盒", "松露巧克力", "低糖黑巧"],
      specs: ["120g · 72% 黑巧 · 独立包装", "24 粒礼盒 · 榛果夹心"],
    },
    "茶叶": {
      category: "食品饮料", base: 129, icon: "food",
      aliases: ["绿茶", "红茶", "龙井", "茶"],
      brands: [["八马", 1.4], ["小罐茶", 2.2], ["天福茗茶", 1.3], ["中茶", 1.0], ["大益", 1.5], ["竹叶青", 1.6], ["艺福堂", 0.8], ["张一元", 1.1]],
      models: ["明前龙井", "金骏眉红茶", "铁观音", "熟普茶饼", "茉莉花茶"],
      specs: ["250g · 明前特级 · 罐装", "250g · 原产地 · 礼盒装"],
    },
    "气泡水": {
      category: "食品饮料", base: 49, icon: "food",
      aliases: ["苏打水", "无糖气泡水"],
      brands: [["元气森林", 0.95], ["巴黎水", 1.3], ["圣培露", 1.3], ["屈臣氏", 0.85], ["可口可乐", 0.9], ["农夫山泉", 0.8], ["百事", 0.85], ["好望水", 1.1]],
      models: ["白桃味无糖", "青柠味", "原味苏打", "0 糖 0 脂", "整箱囤货"],
      specs: ["330ml×24 罐 · 0 糖 0 脂 0 卡", "330ml×12 瓶 · 青柠味 · 含气"],
    },
    "自热火锅": {
      category: "食品饮料", base: 39, icon: "food",
      aliases: ["自热锅", "方便火锅"],
      brands: [["海底捞", 1.4], ["自嗨锅", 1.0], ["小龙坎", 1.25], ["大龙燚", 1.15], ["莫小仙", 0.75], ["百草味", 0.9], ["良品铺子", 1.0], ["三只松鼠", 0.95]],
      models: ["麻辣牛肉", "番茄牛腩", "麻辣素食", "宽粉牛肉", "菌菇三鲜"],
      specs: ["410g · 麻辣牛肉 · 自热即食", "300g×2 盒 · 番茄牛腩 · 免火"],
    },
    "蜂蜜": {
      category: "食品饮料", base: 79, icon: "food",
      aliases: ["蜂蜜水", "土蜂蜜"],
      brands: [["百花", 1.0], ["汪氏", 1.2], ["冠生园", 0.9], ["同仁堂", 1.6], ["康维他", 2.6], ["森蜂园", 1.0], ["蜂之语", 0.95], ["老山", 1.05]],
      models: ["洋槐蜜", "枣花蜜", "百花蜜", "椴树蜜", "便携条装"],
      specs: ["500g · 洋槐蜜 · 一级品", "500g×2 瓶 · 天然成熟蜜"],
    },

    /* ---------- 母婴宠物 ---------- */
    "纸尿裤": {
      category: "母婴宠物", base: 129, icon: "baby",
      aliases: ["尿不湿", "拉拉裤"],
      brands: [["帮宝适", 1.0], ["好奇", 0.98], ["花王", 1.15], ["尤妮佳", 1.08], ["大王", 1.2], ["babycare", 1.1], ["安儿乐", 0.75], ["雀氏", 0.8]],
      models: ["超薄透气", "夜用加长", "拉拉裤", "新生儿 NB", "敏感肌亲肤"],
      specs: ["L 码 42 片 · 超薄透气 · 夜用", "M 码 60 片 · 柔软亲肤 · 拉拉裤"],
    },
    "婴儿奶粉": {
      category: "母婴宠物", base: 269, icon: "baby",
      aliases: ["奶粉", "宝宝奶粉", "婴幼儿奶粉"],
      brands: [["爱他美", 1.4], ["飞鹤", 1.25], ["惠氏", 1.3], ["美赞臣", 1.3], ["a2", 1.8], ["诺优能", 1.35], ["君乐宝", 1.0], ["合生元", 1.25]],
      models: ["1 段新生", "2 段较大婴儿", "3 段幼儿", "有机配方", "A2 蛋白"],
      specs: ["800g · 2 段 · 6-12 月龄", "900g · 3 段 · 12-36 月龄"],
    },
    "奶瓶": {
      category: "母婴宠物", base: 89, icon: "baby",
      aliases: ["婴儿奶瓶", "宽口径奶瓶"],
      brands: [["贝亲", 1.0], ["新安怡", 1.3], ["布朗博士", 1.4], ["可么多么", 1.5], ["hegen", 2.0], ["b.box", 1.5], ["世喜", 1.2], ["NUK", 1.1]],
      models: ["宽口径玻璃", "PPSU 防胀气", "硅胶软瓶", "学饮鸭嘴", "奶瓶套装"],
      specs: ["240ml · 宽口径玻璃 · 防胀气", "240ml · PPSU · 耐高温"],
    },
    "婴儿推车": {
      category: "母婴宠物", base: 899, icon: "baby",
      aliases: ["推车", "宝宝推车", "遛娃神器"],
      brands: [["好孩子", 1.3], ["babycare", 1.6], ["逸乐途", 1.4], ["昆塔斯", 2.2], ["博格步", 5.5], ["UPPAbaby", 4.5], ["DearMom", 1.8], ["酷骑", 1.2]],
      models: ["轻便伞车", "高景观", "可坐可躺", "一键收车", "双胞胎车"],
      specs: ["0-3 岁 · 一键收车 · 可登机", "高景观 · 双向推行 · 避震车轮"],
    },
    "儿童安全座椅": {
      category: "母婴宠物", base: 1299, icon: "baby",
      aliases: ["安全座椅", "宝宝安全座椅"],
      brands: [["宝得适", 2.0], ["好孩子", 1.2], ["babyfirst", 1.0], ["欧颂", 1.3], ["迈凯伦", 1.6], ["感恩", 0.9], ["惠尔顿", 1.1], ["Cybex", 3.2]],
      models: ["0-12 岁 i-Size", "0-4 岁旋转", "9 月-12 岁", "便携增高垫", "ISOFIX 硬接口"],
      specs: ["0-12 岁 · ISOFIX · 360° 旋转", "0-4 岁 · i-Size · 侧撞防护"],
    },
    "猫粮": {
      category: "母婴宠物", base: 119, icon: "pet",
      aliases: ["猫主粮", "成猫粮", "幼猫粮"],
      brands: [["皇家", 1.4], ["渴望", 2.6], ["爱肯拿", 2.4], ["网易严选", 0.85], ["麦富迪", 0.75], ["伯纳天纯", 1.1], ["诚实一口", 0.95], ["高爷家", 1.05]],
      models: ["全价成猫粮", "无谷鲜肉", "冻干双拼", "幼猫奶糕", "室内化毛"],
      specs: ["2kg · 全价成猫 · 无谷高蛋白", "1.5kg · 冻干双拼 · 全阶段"],
    },
    "狗粮": {
      category: "母婴宠物", base: 139, icon: "pet",
      aliases: ["狗主粮", "成犬粮", "幼犬粮"],
      brands: [["皇家", 1.35], ["渴望", 2.7], ["爱肯拿", 2.5], ["伯纳天纯", 1.1], ["麦富迪", 0.75], ["网易严选", 0.9], ["疯狂小狗", 0.8], ["比瑞吉", 1.0]],
      models: ["全价成犬粮", "小型犬专用", "无谷低敏", "冻干双拼", "老年犬"],
      specs: ["2.5kg · 全价成犬 · 通用型", "1.5kg · 小型犬 · 无谷低敏"],
    },
    "猫砂": {
      category: "母婴宠物", base: 59, icon: "pet",
      aliases: ["豆腐猫砂", "膨润土猫砂"],
      brands: [["pidan", 1.2], ["N1", 1.1], ["洁客", 0.9], ["网易严选", 0.9], ["麦富迪", 0.8], ["耐威克", 0.9], ["倍趣", 1.0], ["里兜", 0.95]],
      models: ["豆腐混合砂", "原味豆腐砂", "膨润土除臭", "活性炭低尘", "绿茶味"],
      specs: ["6L×4 包 · 豆腐混合 · 强效除臭", "10kg · 膨润土 · 低尘结团"],
    },
    "宠物零食": {
      category: "母婴宠物", base: 39, icon: "pet",
      aliases: ["猫条", "猫零食", "狗零食"],
      brands: [["麦富迪", 0.9], ["顽皮", 1.0], ["网易严选", 0.95], ["疯狂小狗", 0.8], ["卫仕", 1.1], ["红狗", 1.2], ["多可特", 0.85], ["路斯", 0.9]],
      models: ["冻干鸡胸肉", "猫条礼盒", "磨牙棒", "小鱼干", "肉干混装"],
      specs: ["500g · 冻干鸡胸肉 · 高蛋白", "30 支 · 猫条 · 多口味混合"],
    },
  };

  const BLUEPRINTS = Object.entries(BLUEPRINT_DEFS).map(([name, def]) => ({
    key: name,
    name,
    category: def.category,
    base: def.base,
    icon: def.icon,
    aliases: def.aliases || [],
    brands: def.brands,
    models: def.models || [],
    specs: def.specs || [],
  }));

  const BLUEPRINT_LOOKUP = new Map();
  for (const blueprint of BLUEPRINTS) {
    BLUEPRINT_LOOKUP.set(normalize(blueprint.key), blueprint);
    for (const alias of blueprint.aliases) {
      const key = normalize(alias);
      if (key && !BLUEPRINT_LOOKUP.has(key)) BLUEPRINT_LOOKUP.set(key, blueprint);
    }
  }

  /* 用于「查询里包含品类词」的子串匹配：长词优先，避免把「防晒衣」认成「防晒霜」 */
  const BLUEPRINT_TERMS = [];
  for (const blueprint of BLUEPRINTS) {
    const terms = new Set([blueprint.key, ...blueprint.aliases].map(normalize).filter((term) => term.length >= 2));
    for (const term of terms) BLUEPRINT_TERMS.push([term, blueprint]);
  }
  BLUEPRINT_TERMS.sort((a, b) => b[0].length - a[0].length);

  /* 常见同义说法：输入说法 → 商品库 / 品类蓝图里的标准词 */
  const SYNONYMS = {
    充电宝: ["移动电源"],
    移动电源: ["充电宝"],
    电吹风: ["吹风机"],
    吹风机: ["电吹风"],
    防晒霜: ["防晒乳"],
    防晒乳: ["防晒霜"],
    防晒: ["防晒霜"],
    电动牙刷: ["牙刷"],
    牙刷: ["电动牙刷"],
    行李箱: ["拉杆箱", "登机箱"],
    拉杆箱: ["行李箱", "登机箱"],
    登机箱: ["行李箱", "拉杆箱"],
    帐篷: ["露营", "野营"],
    露营: ["帐篷"],
    野营: ["帐篷"],
    羽毛球拍: ["球拍"],
    球拍: ["羽毛球拍"],
    羽绒服: ["外套"],
    外套: ["羽绒服"],
    保温杯: ["水杯", "杯子"],
    水杯: ["保温杯"],
    台灯: ["护眼灯"],
    护眼灯: ["台灯"],
    四件套: ["床品"],
    床品: ["四件套"],
    空气炸锅: ["炸锅"],
    炸锅: ["空气炸锅"],
    扫地机器人: ["扫拖机器人", "扫地机"],
    扫地机: ["扫地机器人"],
    耳机: ["降噪耳机", "蓝牙耳机"],
    蓝牙耳机: ["降噪耳机", "无线耳机"],
    降噪耳机: ["降噪", "耳机"],
    咖啡: ["咖啡豆", "咖啡机"],
    咖啡机: ["咖啡"],
    跑鞋: ["运动鞋", "跑步鞋"],
    运动鞋: ["跑鞋", "球鞋"],
    双肩包: ["背包", "书包"],
    背包: ["双肩包"],
    香薰: ["香薰蜡烛", "香薰机"],
    香氛: ["香薰"],
    精华: ["精华液", "肌底液"],
    精华液: ["精华", "肌底液"],
    键盘: ["机械键盘"],
    礼物: ["送礼", "送人"],
    送礼: ["礼物"],
    跑步: ["跑鞋", "运动鞋"],
    健身: ["瑜伽垫", "哑铃"],
    瑜伽: ["瑜伽垫"],
    口腔: ["牙刷"],
    洗漱: ["洗发水", "沐浴露"],
    化妆品: ["口红", "粉底液", "面膜"],
    护肤品: ["精华", "面霜", "防晒霜"],
    洗发露: ["洗发水"],
    音箱: ["蓝牙音箱"],
    音响: ["蓝牙音箱"],
    平板电脑: ["平板"],
    电饭锅: ["电饭煲"],
    枕头: ["乳胶枕"],
    奶粉: ["婴儿奶粉"],
    尿不湿: ["纸尿裤"],
    猫砂盆: ["猫砂"],
    狗粮: ["狗主粮"],
    猫粮: ["猫主粮"],
    口红: ["唇膏", "唇釉"],
    唇釉: ["口红", "唇膏"],
    眼影: ["眼影盘"],
    彩妆: ["口红", "粉底液", "眼影盘"],
    粉底: ["粉底液"],
    底妆: ["粉底液"],
    防晒衣: ["防晒服"],
    防晒服: ["防晒衣"],
    移动硬盘: ["硬盘"],
  };

  /* 大类说法：输入整个类目词时，把该类目商品列出来 */
  const CATEGORY_WORDS = {
    "数码影音": ["数码", "数码产品", "电子产品", "3c", "数码影音", "影音", "数码家电"],
    "家用电器": ["家电", "家用电器", "电器", "小家电", "厨房电器", "生活电器", "电子产品"],
    "美妆个护": ["美妆", "个护", "美妆个护", "护肤", "护肤品", "化妆品", "彩妆", "洗护"],
    "运动户外": ["运动", "户外", "运动户外", "运动装备", "户外装备", "运动用品"],
    "服饰鞋包": ["服饰", "服装", "衣服", "鞋", "鞋子", "箱包", "服饰鞋包", "穿搭"],
    "家居生活": ["家居", "家居生活", "家居用品", "日用", "日用百货", "家纺", "厨房用品"],
    "食品饮料": ["食品", "饮料", "零食", "食品饮料", "吃的", "饮品", "生鲜"],
    "母婴宠物": ["母婴", "宠物", "母婴用品", "宠物用品", "母婴宠物", "宝宝用品", "毛孩子"],
  };

  /* 品牌别名：避免模拟检索出的品牌与已收录商品重复（如 耐克 / NIKE） */
  const BRAND_ALIASES = {
    索尼: ["sony"],
    耐克: ["nike"],
    阿迪达斯: ["adidas"],
    尤尼克斯: ["yonex"],
    斯伯丁: ["spalding"],
    戴森: ["dyson"],
    德龙: ["delonghi"],
    科沃斯: ["ecovacs"],
    兰蔻: ["lancome"],
    雅诗兰黛: ["estee"],
    安热沙: ["anessa"],
    飞利浦: ["philips"],
    新秀丽: ["samsonite"],
    优衣库: ["uniqlo"],
    无印良品: ["muji"],
    网易严选: ["netease"],
    小米: ["xiaomi", "米家"],
    米家: ["mijia", "小米"],
    回力: ["warrior"],
    蕉内: ["bananain"],
    卡诗: ["kerastase"],
    圣罗兰: ["ysl"],
    Apple: ["apple"],
    罗技: ["logitech"],
    石头: ["roborock"],
  };

  const SIM_PICKS = ["券后好价", "近期低价", "热卖款", "口碑款", "补贴好价", "回购率高"];

  function tokenizeQuery(rawQuery) {
    const parts = String(rawQuery || "").match(/[a-z0-9]+|[\u4e00-\u9fff]+/gi) || [];
    return [...new Set(parts.map(normalize).filter(Boolean))];
  }

  function resolveBlueprint(rawQuery) {
    const q = normalize(rawQuery);
    if (!q) return null;

    if (BLUEPRINT_LOOKUP.has(q)) return BLUEPRINT_LOOKUP.get(q);

    /* 先看每个词的同义说法（如 电吹风 → 吹风机） */
    for (const token of tokenizeQuery(rawQuery)) {
      if (BLUEPRINT_LOOKUP.has(token)) return BLUEPRINT_LOOKUP.get(token);
      for (const alt of SYNONYMS[token] || []) {
        const hit = BLUEPRINT_LOOKUP.get(normalize(alt));
        if (hit) return hit;
      }
    }

    /* 查询里包含品类词，如「加绒雪地靴」「好用的降噪耳机」 */
    for (const [term, blueprint] of BLUEPRINT_TERMS) {
      if (q.includes(term)) {
        const rest = q.replace(term, "");
        /* 配件类搜索（手机壳、耳机套…）不套用主商品蓝图 */
        if (/壳|膜|贴|套|支架|挂绳|挂件|配件|维修|租赁/.test(rest)) return null;
        return blueprint;
      }
    }

    /* 查询本身是更短的品类词，如「耳机」「咖啡机」在表里已有别名，这里兜底部分缩写 */
    if (q.length >= 3) {
      const keyMatches = BLUEPRINT_TERMS.filter(([term]) => term.startsWith(q) || term.endsWith(q));
      if (keyMatches.length) return keyMatches[keyMatches.length - 1][1];
    }

    return null;
  }

  function resolveCategoryWords(rawQuery) {
    const q = normalize(rawQuery);
    if (!q) return [];
    const hits = [];
    for (const [category, words] of Object.entries(CATEGORY_WORDS)) {
      const all = [category, ...words].map(normalize);
      if (all.includes(q) || all.some((word) => word.length >= 2 && q.includes(word))) hits.push(category);
    }
    return hits;
  }

  function inferCategory(rawQuery) {
    const q = normalize(rawQuery);
    if (!q) return "家居生活";
    if (/猫|狗|宠|尿裤|拉拉裤|婴儿|宝宝|儿童|奶瓶|奶粉|推车|安全座椅|玩具|绘本|童装|湿巾|待产/.test(q)) return "母婴宠物";
    if (/零食|坚果|牛奶|酸奶|咖啡|茶|巧克力|饼干|饮料|气泡水|蜂蜜|自热|火锅|糖|糕|酱|米|面|油|酒|食品|雪糕|冰淇淋|月饼|粽|水果|蔬菜|肉|鸡蛋|海鲜|水产|干货/.test(q)) return "食品饮料";
    if (/跑鞋|登山|徒步|篮球|足球|羽毛球|网球|乒乓|瑜伽|帐篷|露营|哑铃|健腹|泳镜|泳衣|滑雪|骑行|头盔|健身|冲锋衣|户外|运动/.test(q)) return "运动户外";
    if (/口红|唇|粉底|底妆|眼影|睫毛|眉笔|腮红|高光|修容|面霜|乳液|精华|防晒|面膜|香水|洗发|护发|沐浴|身体乳|护手|牙膏|牙刷|剃须|美容|护肤|彩妆|化妆|美妆|个护/.test(q)) return "美妆个护";
    if (/靴|鞋|衣|裤|裙|包|帽|袜|围巾|手套|皮带|首饰|项链|手链|表带|穿搭|服/.test(q)) return "服饰鞋包";
    if (/耳机|手机|平板|电脑|键盘|鼠标|音箱|音响|充电|电源|相机|摄像|手表|手环|硬盘|存储|路由|显示器|投影|游戏机|数码|电子/.test(q)) return "数码影音";
    if (/空调|冰箱|洗衣机|热水器|电视|吸尘|扫地|风扇|空调扇|微波炉|烤箱|电磁炉|豆浆|榨汁|电饭|锅|壶|灶|消毒柜|洗碗机|净化器|除湿|加湿|取暖|电暖|吹风|剃须|电器|家电|料理/.test(q)) return "家用电器";
    return "家居生活";
  }

  function makeFallbackBlueprint(query, category) {
    const clean = String(query).trim().slice(0, 16);
    return {
      key: `custom:${normalize(clean)}`,
      name: clean,
      category,
      base: CATEGORY_BASE_PRICE[category] || 199,
      icon: (CATEGORY_META[category] || CATEGORY_META["家居生活"]).icon,
      aliases: [],
      brands: CATEGORY_BRANDS[category] || CATEGORY_BRANDS["家居生活"],
      models: [],
      specs: [`${CATEGORY_BASE_SPEC[category] || "官方标配"} · 多规格可选`],
      isFallback: true,
    };
  }

  /* ---------------------------------------------------------
     已收录商品的搜索打分（保留原有同义 / 多词 / 长句匹配）
     --------------------------------------------------------- */

  const SEARCH_PROFILES = new Map(
    products.map((product) => [
      product.id,
      {
        haystack: normalize(
          `${product.title} ${product.short} ${product.brand} ${product.category} ${product.spec} ${product.pick}`
        ),
        keywords: [...new Set(product.keywords.map(normalize).filter(Boolean))],
      },
    ])
  );

  function termScore(profile, term, allowContainsKeyword) {
    if (!term) return 0;
    const { haystack, keywords } = profile;
    let best = 0;

    if (haystack.includes(term)) best = Math.max(best, 100 + Math.min(term.length, 8) * 3);
    if (keywords.includes(term)) best = Math.max(best, 96);

    for (const keyword of keywords) {
      if (keyword.length < 2) continue;
      if (term.length >= 2 && keyword.includes(term)) {
        best = Math.max(best, 52 + Math.min(term.length, 6) * 5);
      } else if (allowContainsKeyword && term.includes(keyword)) {
        best = Math.max(best, 44 + Math.min(keyword.length, 6) * 5);
      }
    }

    return best;
  }

  function scoreProduct(product, rawQuery) {
    const query = String(rawQuery || "").trim();
    const q = normalize(query);
    if (!q) return 0;

    const profile = SEARCH_PROFILES.get(product.id);
    if (!profile) return 0;

    const tokens = tokenizeQuery(query);
    if (!tokens.length) return 0;

    let total = 0;
    let matchedTokens = 0;

    for (const token of tokens) {
      const variants = [token, ...(SYNONYMS[token] || []).map(normalize).filter(Boolean)];
      let best = 0;

      for (const variant of variants) {
        let score = termScore(profile, variant, variant === token);
        if (score > 0 && variant !== token && q.includes(variant)) score += 12;
        if (score > best) best = score;
      }

      if (best > 0) matchedTokens += 1;
      total += best;
    }

    if (tokens.length > 1 && matchedTokens < tokens.length) return 0;
    const phraseScore = termScore(profile, q, true);
    if (phraseScore > 0) total = Math.max(total, phraseScore + Math.max(0, tokens.length - 1) * 18);
    if (total <= 0 || (matchedTokens === 0 && phraseScore === 0)) return 0;
    if (tokens.length > 1 && matchedTokens === tokens.length) total += 36;

    return total;
  }

  function findMatches(rawQuery) {
    const query = String(rawQuery || "").trim();
    if (!query) return [];
    return products
      .map((product) => ({ product, score: scoreProduct(product, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || b.product.save - a.product.save || a.product.index - b.product.index);
  }

  /* ---------------------------------------------------------
     模拟检索：按蓝图品牌池生成多品牌候选商品 + 6 平台券后价
     --------------------------------------------------------- */

  function brandCovered(brand, curated) {
    if (!curated.length) return false;
    const terms = [normalize(brand), ...(BRAND_ALIASES[brand] || []).map(normalize)].filter(Boolean);
    return curated.some((product) => {
      const haystack = normalize(`${product.brand} ${product.title} ${product.short}`);
      return terms.some((term) => haystack.includes(term));
    });
  }

  function createSimulatedProduct(blueprint, brand, factor, index, query) {
    const seed = hashString(`${blueprint.key}|${brand}`);
    const rnd = mulberry32(seed);
    const model = blueprint.models.length ? blueprint.models[index % blueprint.models.length] : "";
    const spec = blueprint.specs.length ? blueprint.specs[index % blueprint.specs.length] : CATEGORY_BASE_SPEC[blueprint.category] || "官方标配";
    const title = model ? `${brand} ${blueprint.name}（${model}）` : `${brand} ${blueprint.name}`;
    const short = `${brand} ${blueprint.name}`;
    const base = blueprint.base * factor * (0.9 + rnd() * 0.22);

    const offers = PLATFORM_KEYS.map((key) => {
      const offerRnd = mulberry32(hashString(`${blueprint.key}|${brand}|${key}`));
      const price = roundTo9(base * (PLATFORM_BIAS[key] + (offerRnd() - 0.5) * 0.075));
      return makeOffer(key, price, offerRnd);
    });

    const rating = Math.round((4.6 + rnd() * 0.35) * 10) / 10;
    const reviews = Math.round(1200 + rnd() * 36000);
    const pick = SIM_PICKS[Math.floor(rnd() * SIM_PICKS.length)];
    const meta = CATEGORY_META[blueprint.category] || CATEGORY_META["家居生活"];

    return summarizeProduct(
      {
        id: `sim-${hashString(`${blueprint.key}|${brand}`).toString(36)}-${index}`,
        brand,
        short,
        title,
        spec,
        category: blueprint.category,
        image: "",
        searchTerm: title,
        rating,
        reviews,
        pick,
        keywords: [blueprint.name, query, blueprint.category, brand, ...blueprint.aliases],
        isSimulated: true,
        displayBrand: brand,
        art: { icon: blueprint.icon || meta.icon, word: blueprint.name, brand },
        index,
        categoryIndex: CATEGORY_ORDER.indexOf(blueprint.category),
      },
      offers
    );
  }

  function generateFromBlueprint(blueprint, query, curated) {
    const items = [];
    for (const [brand, factor] of blueprint.brands) {
      if (items.length >= 8) break;
      if (brandCovered(brand, curated)) continue;
      items.push(createSimulatedProduct(blueprint, brand, factor, items.length, query));
    }
    return items;
  }

  /* 检索总入口：已收录匹配 + 模拟检索候选 */
  function searchCatalog(rawQuery) {
    const query = String(rawQuery || "").trim().slice(0, 40);
    if (!query) return { items: products.slice(), blueprint: null, meta: null };

    const curated = findMatches(query).map((entry) => entry.product);
    const blueprint = resolveBlueprint(query);

    if (!blueprint) {
      const categoryHits = resolveCategoryWords(query);
      if (categoryHits.length) {
        const seen = new Set(curated.map((product) => product.id));
        const extra = products.filter((product) => categoryHits.includes(product.category) && !seen.has(product.id));
        const list = curated.length ? [...curated, ...extra] : extra;
        if (list.length) {
          return {
            items: list,
            blueprint: null,
            meta: { curatedCount: list.length, simCount: 0, categoryOnly: true },
          };
        }
      }
    }

    /* 没有对应品类蓝图、但已收录商品能搜到时，直接展示已收录结果，不再凭空生成同名候选 */
    if (!blueprint && curated.length) {
      return { items: curated, blueprint: null, meta: { curatedCount: curated.length, simCount: 0, categoryOnly: false } };
    }

    const target = blueprint || makeFallbackBlueprint(query, inferCategory(query));
    const generated = generateFromBlueprint(target, query, curated);
    const items = [...curated, ...generated];

    /* 极端兜底：蓝图品牌池为空时，至少展示已收录结果 */
    if (!items.length) return { items: curated, blueprint: target, meta: { curatedCount: curated.length, simCount: 0 } };

    return {
      items,
      blueprint: target,
      meta: { curatedCount: curated.length, simCount: generated.length, categoryOnly: false },
    };
  }

  /* ---------------------------------------------------------
     DOM 引用
     --------------------------------------------------------- */

  const siteHeader = document.getElementById("top");
  const menuToggle = document.getElementById("menuToggle");
  const mobileNav = document.getElementById("mobileNav");

  const searchForm = document.getElementById("searchForm");
  const searchBox = searchForm;
  const searchInput = document.getElementById("searchInput");
  const searchClear = document.getElementById("searchClear");
  const searchHint = document.getElementById("searchHint");
  const previewCard = document.getElementById("previewCard");

  const categoryTabs = document.getElementById("categoryTabs");
  const resultSummary = document.getElementById("resultSummary");
  const sortSelect = document.getElementById("sortSelect");
  const productGrid = document.getElementById("productGrid");
  const emptyState = document.getElementById("emptyState");
  const emptyText = document.getElementById("emptyText");
  const emptyReset = document.getElementById("emptyReset");
  const totalCount = document.getElementById("totalCount");

  const compareModal = document.getElementById("compareModal");
  const compareBody = document.getElementById("compareBody");

  const favoritesLayer = document.getElementById("favoritesLayer");
  const favList = document.getElementById("favList");

  const toast = document.getElementById("toast");
  const toTop = document.getElementById("toTop");

  /* ---------------------------------------------------------
     应用状态
     --------------------------------------------------------- */

  const state = {
    query: "",
    category: "全部",
    sort: "recommended",
    baseResults: products.slice(),
    meta: null,
    visibleCount: 0,
  };

  /* 当前页面可查到的商品（已收录 + 本次检索结果 + 关注快照） */
  const registry = new Map();
  function registerProducts(list) {
    for (const product of list || []) {
      if (product && product.id) registry.set(product.id, product);
    }
  }
  registerProducts(products);

  const FAV_KEY = "smartcompare_favorites_v1";
  const LEGACY_FAV_KEY = "zhijia_favorites_v1";

  let favLastFocused = null;
  let toastTimer = 0;
  let searchErrorTimer = 0;
  let composing = false;
  let favorites = [];

  /* ---------------------------------------------------------
     渲染：Hero 预览卡片
     --------------------------------------------------------- */

  function priceRowsHTML(product) {
    const { offers, lowest, highest } = product;
    const span = highest.price - lowest.price;

    return offers
      .map((offer) => {
        const isLow = offer.key === lowest.key;
        const width = span === 0 ? 100 : Math.round(20 + (80 * (highest.price - offer.price)) / span);
        return `
          <div class="price-row${isLow ? " is-low" : ""}">
            <span class="p-name"><i class="p-dot" style="--pc:${offer.color}"></i>${offer.name}${isLow ? '<span class="low-flag">最低</span>' : ""}</span>
            <span class="p-bar" aria-hidden="true"><i style="width:${width}%"></i></span>
            <span class="p-price">${formatPrice(offer.price)}</span>
          </div>`;
      })
      .join("");
  }

  function renderPreview() {
    const product = productById.get("sony-xm5");
    if (!product) return;
    const low = product.lowest;

    previewCard.innerHTML = `
      <div class="preview-top">
        <span class="preview-label">${ICONS.scales} 券后比价预览</span>
        <span class="preview-live"><i></i>已比 ${product.offers.length} 个平台</span>
      </div>
      <div class="preview-product">
        <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}" width="86" height="86">
        <div class="preview-info">
          <span class="preview-brand">${escapeHTML(product.brand)}</span>
          <h2>${escapeHTML(product.title)}</h2>
          <p class="preview-meta">${escapeHTML(product.spec)}<span aria-hidden="true">·</span><span class="pm-star">${ICONS.star}${product.rating}</span></p>
        </div>
      </div>
      <div class="compare" role="group" aria-label="${escapeHTML(product.title)} 各平台券后价对比，最低为${low.name} ${formatPrice(low.price)}" title="比价条越长，代表相对最高价省得越多">
        <div class="compare-head"><span>平台券后价</span><span>到手价</span></div>
        ${priceRowsHTML(product)}
      </div>
      <div class="preview-foot">
        <div>
          <span class="preview-low-label">全网券后最低 · ${low.name}</span>
          <div class="preview-price"><span>¥</span>${low.price.toLocaleString("zh-CN")}</div>
          <span class="preview-save">比均价省 ${formatPrice(product.save)} · 已含券</span>
        </div>
        <a class="preview-buy" href="${platformLink(product, low.key)}" target="_blank" rel="noopener noreferrer" aria-label="去${low.name}领券购买 ${escapeHTML(product.title)}">
          去${low.name}领券 ${ICONS.arrowUpRight}
        </a>
      </div>`;
  }

  /* ---------------------------------------------------------
     渲染：类目标签、摘要、商品卡片
     --------------------------------------------------------- */

  function renderCategoryTabs() {
    const counts = new Map(CATEGORY_ORDER.map((name) => [name, 0]));
    for (const product of state.baseResults) {
      counts.set(product.category, (counts.get(product.category) || 0) + 1);
    }
    const tabs = [{ name: "全部", count: state.baseResults.length }].concat(
      CATEGORY_ORDER.filter((name) => counts.get(name) > 0).map((name) => ({ name, count: counts.get(name) }))
    );

    categoryTabs.innerHTML = tabs
      .map(
        (tab) => `
          <button class="cat-tab" type="button" data-category="${escapeHTML(tab.name)}" aria-pressed="${state.category === tab.name}">
            ${escapeHTML(tab.name)}<span class="cat-count">${tab.count}</span>
          </button>`
      )
      .join("");
  }

  function updateCategoryTabs() {
    categoryTabs.querySelectorAll(".cat-tab").forEach((tab) => {
      tab.setAttribute("aria-pressed", String(tab.dataset.category === state.category));
    });
  }

  function renderSummary() {
    const count = state.visibleCount;
    const meta = state.meta;
    let html = "";

    if (state.query) {
      const parts = [];
      if (state.category !== "全部") parts.push(state.category);
      parts.push(`找到 ${count} 款相关商品`);
      if (meta && state.category === "全部") {
        const mix = [];
        if (meta.curatedCount > 0) mix.push(`${meta.curatedCount} 款已收录`);
        if (meta.simCount > 0) mix.push(`${meta.simCount} 款模拟检索`);
        if (mix.length) parts.push(mix.join(" + "));
      }
      html = `
        <span class="summary-strong">“${escapeHTML(state.query)}”</span>
        <span class="summary-dot" aria-hidden="true"></span>
        <span>${escapeHTML(parts.join(" · "))}</span>
        <button class="clear-filter" type="button" data-clear-filter>重置搜索 ${ICONS.closeSmall}</button>`;
    } else if (state.category !== "全部") {
      html = `
        <span class="summary-strong">${escapeHTML(state.category)}</span>
        <span class="summary-dot" aria-hidden="true"></span>
        <span>共 ${count} 款 · 已按券后价汇总</span>
        <button class="clear-filter" type="button" data-clear-filter>查看全部 ${ICONS.closeSmall}</button>`;
    } else {
      html = `
        <span class="summary-strong">全部好价</span>
        <span class="summary-dot" aria-hidden="true"></span>
        <span>共 ${count} 款商品 · 已汇总 ${PLATFORM_KEYS.length} 大平台券后价</span>`;
    }

    resultSummary.innerHTML = html;
  }

  /* 商品图：已收录用实拍图；模拟检索结果用程序化品类插画（不依赖外链） */
  function mediaHTML(product, options = {}) {
    const { lazy = true, small = false } = options;
    if (product.image) {
      return `<img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}"${lazy ? ' loading="lazy"' : ""} width="900" height="700">`;
    }
    const meta = CATEGORY_META[product.category] || CATEGORY_META["家居生活"];
    const iconKey = (product.art && product.art.icon) || meta.icon;
    const tint = (product.art && product.art.tint) || meta.tint;
    const tone = (product.art && product.art.tone) || meta.tone;
    const icon = ICONS[iconKey] || ICONS[meta.icon] || ICONS.digital;
    const word = (product.art && product.art.word) || product.short || product.category;
    return `<div class="art-cover${small ? " art-cover--sm" : ""}" style="--tint:${tint};--tone:${tone}" role="img" aria-label="${escapeHTML(product.title)} 品类示意图">
        <span class="art-icon" aria-hidden="true">${icon}</span>
        ${small ? "" : `<strong class="art-word">${escapeHTML(word)}</strong><em class="art-brand">${escapeHTML(product.brand)}</em>`}
      </div>`;
  }

  function offerBoxHTML(product) {
    const low = product.lowest;
    return `
      <div class="offer-box">
        <div class="offer-main">
          <span class="offer-label">券后最低</span>
          <strong class="offer-price"><small>¥</small>${low.price.toLocaleString("zh-CN")}</strong>
          <span class="offer-origin">原价 ${formatPrice(low.original)}</span>
          <span class="offer-cut">已领券减 ${formatPrice(low.couponTotal)}</span>
        </div>
        <div class="offer-meta">
          <span>${low.name} · 已领 ${low.couponCount} 张券</span>
          <span>比均价省 ${formatPrice(product.save)}</span>
        </div>
      </div>`;
  }

  function cardHTML(product, index) {
    const low = product.lowest;
    const active = isFavorite(product.id);
    const reviewsLabel = formatReviews(product.reviews);
    const titleAttr = escapeHTML(product.title);
    const isSim = Boolean(product.isSimulated);
    const secondBadge = isSim
      ? `<span class="badge-pick badge-sim">模拟检索</span>`
      : `<span class="badge-pick">${escapeHTML(product.pick)}</span>`;

    return `
      <article class="product-card" style="--i:${Math.min(index, 8)}" data-id="${escapeHTML(product.id)}" data-category="${escapeHTML(product.category)}"${isSim ? ' data-sim="1"' : ""}>
        <div class="card-media${product.image ? "" : " is-art"}">
          ${mediaHTML(product)}
          <div class="card-badges">
            <span class="badge-save">比均价省 ${product.savePct}%</span>
            ${secondBadge}
          </div>
          <button class="fav-btn${active ? " is-active" : ""}" type="button" data-fav="${escapeHTML(product.id)}" aria-pressed="${active}" aria-label="${active ? "取消关注" : "关注"} ${titleAttr}">
            ${ICONS.heart}
          </button>
          <span class="media-chip">${ICONS.scales} 已比 ${product.offers.length} 个平台</span>
        </div>

        <div class="card-body">
          <div class="card-meta">
            <span class="card-meta-left">
              <span class="card-brand">${escapeHTML(product.brand)}</span>
            </span>
            <span class="card-rating" aria-label="评分 ${product.rating}，${reviewsLabel} 条评价">${ICONS.star}${product.rating}<em>${reviewsLabel} 评价</em></span>
          </div>

          <h3 class="card-title" id="title-${escapeHTML(product.id)}">${titleAttr}</h3>

          <p class="card-spec">
            <span class="spec-cat">${escapeHTML(product.category)}</span>
            <span class="spec-dot" aria-hidden="true">·</span>
            ${escapeHTML(product.spec)}
          </p>

          ${offerBoxHTML(product)}

          <div class="card-foot">
            <div class="save-block">
              <span class="save-label">券后最低 · ${low.name}</span>
              <strong class="save-amount">${formatPrice(low.price)}</strong>
            </div>
            <button class="buy-btn" type="button" data-compare="${escapeHTML(product.id)}" aria-label="查看 ${titleAttr} 在 ${product.offers.length} 个平台的券后比价">
              看券后比价 ${ICONS.arrowRight}
            </button>
          </div>
        </div>
      </article>`;
  }

  function renderProductGrid(visible) {
    if (totalCount) totalCount.textContent = String(products.length);

    if (!visible.length) {
      productGrid.innerHTML = "";
      productGrid.hidden = true;
      emptyState.hidden = false;
      emptyText.textContent = state.query
        ? `没有找到与“${state.query}”匹配的商品。点击“重新搜索”换个关键词试试，或者查看全部好价。`
        : "这个类目暂时还没有好物，去看看其他类目吧。";
      return;
    }

    emptyState.hidden = true;
    productGrid.hidden = false;
    productGrid.innerHTML = visible
      .map((product, index) => cardHTML(product, index))
      .join("")
      .trim();
  }

  function getVisibleProducts() {
    const base = state.baseResults;
    let list = state.category === "全部" ? base.slice() : base.filter((product) => product.category === state.category);

    switch (state.sort) {
      case "price-asc":
        list.sort((a, b) => a.lowest.price - b.lowest.price || a.index - b.index);
        break;
      case "saving-desc":
        list.sort((a, b) => b.save - a.save || b.savePct - a.savePct || a.index - b.index);
        break;
      case "rating-desc":
        list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews || b.save - a.save || a.index - b.index);
        break;
      case "recommended":
      default: {
        const order = new Map(state.baseResults.map((product, position) => [product.id, position]));
        list.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
        break;
      }
    }
    return list;
  }

  function refreshResults() {
    const visible = getVisibleProducts();
    state.visibleCount = visible.length;
    renderProductGrid(visible);
    renderCategoryTabs();
    updateCategoryTabs();
    renderSummary();
    return visible;
  }

  /* ---------------------------------------------------------
     比价详情弹窗（券后价）
     --------------------------------------------------------- */

  function renderCompare(product) {
    const offers = product.offers.slice().sort((a, b) => a.price - b.price || PLATFORM_KEYS.indexOf(a.key) - PLATFORM_KEYS.indexOf(b.key));
    const low = offers[0];
    const high = offers[offers.length - 1];
    const couponCount = offers.reduce((sum, offer) => sum + offer.couponCount, 0);
    const maxSave = high.price - low.price;
    const titleAttr = escapeHTML(product.title);
    const reviewsLabel = formatReviews(product.reviews);

    const rows = offers
      .map((offer, index) => {
        const isLow = index === 0;
        return `
          <article class="cmp-row${isLow ? " is-low" : ""}" role="listitem" style="--i:${Math.min(index, 8)}">
            <div class="cmp-row-main">
              <span class="cmp-platform">
                <i class="p-dot" style="--pc:${offer.color}"></i>
                ${escapeHTML(offer.name)}
                ${isLow ? '<span class="low-flag">券后最低</span>' : ""}
              </span>
              <div class="cmp-coupons">
                <span class="coupon-tag">${escapeHTML(offer.platformCoupon.label)}</span>
                ${offer.storeCoupon.amount ? `<span class="coupon-tag coupon-tag--store">${escapeHTML(offer.storeCoupon.label)}</span>` : ""}
              </div>
            </div>
            <div class="cmp-row-prices">
              <span class="cmp-original">原价 <s>${formatPrice(offer.original)}</s></span>
              <span class="cmp-cut">券后立减 ${formatPrice(offer.couponTotal)}</span>
              <strong class="cmp-final">${formatPrice(offer.price)}</strong>
              <a class="cmp-link" href="${platformLink(product, offer.key)}" target="_blank" rel="noopener noreferrer" aria-label="去${offer.name}领券购买 ${titleAttr}，券后价 ${formatPrice(offer.price)}">
                领券购买 ${ICONS.arrowUpRight}
              </a>
            </div>
          </article>`;
      })
      .join("");

    compareBody.innerHTML = `
      <div class="modal-steps" aria-hidden="true">
        <span class="is-done">1 搜索</span><i></i><span class="is-done">2 选款</span><i></i><span class="is-current">3 领券比价</span>
      </div>

      <div class="cmp-head">
        <div class="cmp-media">
          ${mediaHTML(product, { lazy: false, small: true })}
        </div>
        <div class="cmp-info">
          <span class="cmp-brand">${escapeHTML(product.brand)} · ${escapeHTML(product.category)}</span>
          <h2 id="compareTitle">${titleAttr}</h2>
          <p class="cmp-sub" id="compareSub">${escapeHTML(product.spec)} · 评分 ${product.rating} · ${reviewsLabel} 条评价</p>
        </div>
      </div>

      <div class="cmp-stats">
        <div class="cmp-stat"><span>已检索平台</span><strong>${offers.length} 家</strong></div>
        <div class="cmp-stat"><span>可领优惠券</span><strong>${couponCount} 张</strong></div>
        <div class="cmp-stat is-best"><span>券后最多省</span><strong>${formatPrice(maxSave)}</strong></div>
      </div>

      <p class="cmp-note">${ICONS.ticket}<span>已汇总各平台可叠加的平台券与店铺券，按券后到手价从低到高排序；点击“领券购买”直达对应平台。</span></p>

      <div class="cmp-list" role="list" aria-label="各平台券后价对比">
        ${rows}
      </div>

      <div class="cmp-foot">
        <div class="cmp-best">
          <span>全网券后最低 · ${escapeHTML(low.name)}</span>
          <strong>${formatPrice(low.price)}</strong>
          <em>原价 ${formatPrice(low.original)}，已领券省 ${formatPrice(low.couponTotal)} · 比均价省 ${formatPrice(product.save)}</em>
        </div>
        <a class="buy-btn cmp-buy" href="${platformLink(product, low.key)}" target="_blank" rel="noopener noreferrer" aria-label="去${low.name}领券购买 ${titleAttr}，券后价 ${formatPrice(low.price)}">
          去${low.name}领券购买 ${ICONS.arrowUpRight}
        </a>
      </div>
      <p class="cmp-disclaimer">演示版：检索结果、价格与优惠券为本地模拟数据，实际到手价以各电商平台结算页为准。</p>`;
  }

  let compareProductId = null;
  let compareLastFocused = null;

  function openCompare(product, trigger) {
    if (!product) return;
    compareProductId = product.id;
    compareLastFocused = trigger instanceof HTMLElement ? trigger : document.activeElement;

    hideToast();
    closeMobileNav();
    closeFavorites({ restoreFocus: false });

    renderCompare(product);
    compareModal.hidden = false;
    syncBodyLock();

    window.requestAnimationFrame(() => {
      const closeButton = compareModal.querySelector(".modal-close");
      if (closeButton) closeButton.focus({ preventScroll: true });
    });
  }

  function closeCompare({ restoreFocus = true } = {}) {
    if (!compareModal || compareModal.hidden) return;
    compareModal.hidden = true;
    compareProductId = null;
    syncBodyLock();

    if (restoreFocus) {
      const fallback = document.querySelector(".search-submit");
      const target =
        compareLastFocused && document.contains(compareLastFocused) && compareLastFocused.offsetParent !== null
          ? compareLastFocused
          : fallback;
      if (target) target.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------
     筛选动作
     --------------------------------------------------------- */

  function applyFilter({ query = "", category = "全部" } = {}, options = {}) {
    const cleanQuery = String(query).trim().slice(0, 40);

    if (cleanQuery) {
      const result = searchCatalog(cleanQuery);
      state.query = cleanQuery;
      state.category = "全部";
      state.baseResults = result.items;
      state.meta = result.meta;
      registerProducts(result.items);
    } else {
      state.query = "";
      state.category = category || "全部";
      state.baseResults = products.slice();
      state.meta = null;
    }

    if (options.resetSort) {
      state.sort = "recommended";
      sortSelect.value = "recommended";
    }

    closeMobileNav();
    closeCompare({ restoreFocus: false });
    closeFavorites({ restoreFocus: false });

    syncSearchInput();
    const visible = refreshResults();

    if (options.scroll) {
      window.requestAnimationFrame(() => {
        const section = document.getElementById("deals");
        if (section) section.scrollIntoView({ behavior: motionBehavior(), block: "start" });
      });
    }

    if (options.focusTab) {
      window.requestAnimationFrame(() => {
        const active = categoryTabs.querySelector(".cat-tab");
        if (active) active.focus({ preventScroll: true });
      });
    }

    if (options.toast) {
      if (!visible.length) {
        showToast("暂时没有找到相关商品，换个关键词试试");
      } else if (state.query) {
        const meta = state.meta || {};
        if (meta.simCount > 0 && meta.curatedCount > 0) {
          showToast(`已检索到 ${visible.length} 款相关商品（${meta.curatedCount} 款已收录 + ${meta.simCount} 款模拟检索），选一款看券后价`);
        } else if (meta.simCount > 0) {
          showToast(`已为你检索到 ${visible.length} 款相关商品，选一款看各平台券后价`);
        } else {
          showToast(`已为你找到 ${visible.length} 款相关商品（${state.category === "全部" ? "全部类目" : state.category}）`);
        }
      } else {
        const scope = state.category === "全部" ? "全部好价" : `“${state.category}”类`;
        showToast(`已切换到${scope}，共 ${visible.length} 款`);
      }
    }

    return visible;
  }

  function setCategory(category) {
    state.category = category || "全部";
    const visible = refreshResults();
    const active = categoryTabs.querySelector('.cat-tab[aria-pressed="true"]');
    if (active) active.focus({ preventScroll: true });
    return visible;
  }

  /* ---------------------------------------------------------
     搜索输入与提示
     --------------------------------------------------------- */

  function syncSearchInput() {
    searchInput.value = state.query;
    searchClear.hidden = state.query.length === 0;
    hideSearchError();
  }

  function clearInvalidState() {
    searchBox.classList.remove("is-invalid");
    searchHint.hidden = true;
    window.clearTimeout(searchErrorTimer);
  }

  function hideSearchError() {
    clearInvalidState();
  }

  function showSearchError(message) {
    searchHint.textContent = message;
    searchHint.hidden = false;
    searchBox.classList.remove("is-invalid");
    void searchBox.offsetWidth;
    searchBox.classList.add("is-invalid");
    searchInput.focus({ preventScroll: true });

    window.clearTimeout(searchErrorTimer);
    searchErrorTimer = window.setTimeout(() => {
      searchBox.classList.remove("is-invalid");
      searchHint.hidden = true;
    }, 4200);
  }

  function focusSearch() {
    closeMobileNav();
    const target = document.getElementById("searchForm");
    if (target) target.scrollIntoView({ behavior: motionBehavior(), block: "center" });
    window.setTimeout(
      () => {
        searchInput.focus({ preventScroll: true });
        if (searchInput.value) searchInput.select();
      },
      reduceMotion.matches ? 0 : 320
    );
  }

  /* ---------------------------------------------------------
     我的关注（保存商品快照，兼容模拟检索商品与旧版 id 列表）
     --------------------------------------------------------- */

  function normalizeFavorite(item) {
    if (typeof item === "string") return productById.get(item) || null;
    if (!item || typeof item !== "object") return null;
    if (!item.id || !Array.isArray(item.offers) || !item.offers.length || !item.lowest) return null;
    return item;
  }

  function loadFavorites() {
    try {
      const rawNew = window.localStorage.getItem(FAV_KEY);
      const rawOld = rawNew === null ? window.localStorage.getItem(LEGACY_FAV_KEY) : null;
      const raw = JSON.parse(rawNew ?? rawOld ?? "[]");
      if (!Array.isArray(raw)) return [];

      const map = new Map();
      for (const item of raw) {
        const product = normalizeFavorite(item);
        if (product && !map.has(product.id)) map.set(product.id, product);
      }
      const list = [...map.values()];

      /* 旧版只存了商品 id：读取时转换为快照写回；品牌更名时期的旧键也在此迁移 */
      if (rawNew === null) {
        window.localStorage.setItem(FAV_KEY, JSON.stringify(list));
        if (rawOld !== null) window.localStorage.removeItem(LEGACY_FAV_KEY);
      }
      return list;
    } catch (error) {
      return [];
    }
  }

  function saveFavorites() {
    try {
      window.localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    } catch (error) {
      /* 本地存储不可用时仍保留内存状态 */
    }
    updateFavBadges();
  }

  function isFavorite(id) {
    return favorites.some((product) => product.id === id);
  }

  function updateFavBadges() {
    document.querySelectorAll("[data-fav-count]").forEach((badge) => {
      badge.textContent = String(favorites.length);
      badge.hidden = favorites.length === 0;
    });

    document.querySelectorAll(".fav-trigger").forEach((trigger) => {
      trigger.setAttribute(
        "aria-label",
        favorites.length ? `查看我的关注，已关注 ${favorites.length} 件商品` : "查看我的关注"
      );
    });
  }

  function syncFavoriteButtons() {
    productGrid.querySelectorAll(".fav-btn").forEach((button) => {
      const active = isFavorite(button.dataset.fav);
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));

      const product = registry.get(button.dataset.fav);
      if (product) button.setAttribute("aria-label", `${active ? "取消关注" : "关注"} ${product.title}`);
    });
  }

  function toggleFavorite(product, button) {
    if (!product) return;

    const index = favorites.findIndex((item) => item.id === product.id);
    const adding = index === -1;

    if (adding) favorites.unshift(product);
    else favorites.splice(index, 1);

    registerProducts([product]);
    saveFavorites();
    syncFavoriteButtons();

    if (button) {
      button.classList.remove("pop");
      void button.offsetWidth;
      button.classList.add("pop");
    }

    if (!favoritesLayer.hidden) renderFavorites();

    const label = product.short || product.title;
    showToast(adding ? `已关注「${label}」，随时回来比价` : `已取消关注「${label}」`);
  }

  function renderFavorites() {
    if (!favorites.length) {
      favList.innerHTML = `
        <div class="fav-empty">
          <div class="fav-empty-ico" aria-hidden="true">${ICONS.heartBig}</div>
          <h3>还没有关注任何好物</h3>
          <p>看到心仪的商品，点一下卡片右上角的心形，就能把它收进这里，随时回来比价。</p>
          <button class="btn btn-primary" type="button" data-fav-browse>去逛逛今日好价 ${ICONS.arrowRight}</button>
        </div>`;
      return;
    }

    favList.innerHTML = favorites
      .map((product) => {
        const low = product.lowest;
        return `
          <article class="fav-item">
            <div class="fav-thumb">${mediaHTML(product, { small: true })}</div>
            <div class="fav-info">
              <span class="fav-cat">${escapeHTML(product.category)} · ${product.offers.length} 平台券后价</span>
              <h3 class="fav-title">${escapeHTML(product.title)}</h3>
              <div class="fav-price-row">
                <strong>${formatPrice(low.price)}</strong>
                <span>${low.name} · 券后最低</span>
              </div>
              <div class="fav-actions">
                <button class="fav-buy" type="button" data-compare="${escapeHTML(product.id)}">看券后比价 ${ICONS.arrowRight}</button>
                <button class="fav-remove" type="button" data-fav-remove="${escapeHTML(product.id)}">取消关注</button>
              </div>
            </div>
          </article>`;
      })
      .join("");
  }

  function openFavorites(trigger) {
    closeMobileNav();
    closeCompare({ restoreFocus: false });

    hideToast();
    favLastFocused = trigger instanceof HTMLElement ? trigger : document.activeElement;
    renderFavorites();

    favoritesLayer.hidden = false;
    syncBodyLock();

    window.requestAnimationFrame(() => {
      const closeButton = favoritesLayer.querySelector(".favorites-drawer .modal-close");
      if (closeButton) closeButton.focus({ preventScroll: true });
    });
  }

  function closeFavorites({ restoreFocus = true } = {}) {
    if (favoritesLayer.hidden) return;
    favoritesLayer.hidden = true;
    syncBodyLock();

    if (restoreFocus) {
      const fallback = document.querySelector(".header-actions .fav-trigger");
      const target =
        favLastFocused && document.contains(favLastFocused) && favLastFocused.offsetParent !== null
          ? favLastFocused
          : fallback;
      if (target) target.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------
     遮罩层滚动锁定、焦点循环
     --------------------------------------------------------- */

  function syncBodyLock() {
    const locked = (compareModal && !compareModal.hidden) || !favoritesLayer.hidden;
    document.body.classList.toggle("no-scroll", locked);
  }

  function getFocusable(layer) {
    return [...layer.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.offsetParent !== null
    );
  }

  function closeMobileNav() {
    if (!mobileNav || mobileNav.hidden) return;
    mobileNav.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "打开菜单");
  }

  /* ---------------------------------------------------------
     轻提示
     --------------------------------------------------------- */

  function hideToast() {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.classList.remove("is-show");
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-show"), 2800);
  }

  /* ---------------------------------------------------------
     滚动相关：吸顶样式、导航高亮、回到顶部
     --------------------------------------------------------- */

  const howSection = document.getElementById("how");
  const dealsSection = document.getElementById("deals");
  const navLinks = [...document.querySelectorAll(".main-nav .nav-link[href^='#']")];

  function updateScrollUI() {
    const y = window.scrollY || window.pageYOffset || 0;

    siteHeader.classList.toggle("is-scrolled", y > 8);
    toTop.hidden = y < 520;

    if (howSection && dealsSection) {
      const probe = y + 150;
      let active = "#top";
      if (probe >= dealsSection.offsetTop) active = "#deals";
      else if (probe >= howSection.offsetTop) active = "#how";

      navLinks.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === active);
      });
    }
  }

  /* ---------------------------------------------------------
     入场动画
     --------------------------------------------------------- */

  function setupReveal() {
    const items = [...document.querySelectorAll(".reveal")];

    if (!("IntersectionObserver" in window) || reduceMotion.matches) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    items.forEach((el) => observer.observe(el));
  }

  /* ---------------------------------------------------------
     事件绑定
     --------------------------------------------------------- */

  function bindEvents() {
    /* 搜索：直接检索并列出相关商品，不再阻断式弹窗 */
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (composing) return;

      const query = searchInput.value.trim();
      if (!query) {
        showSearchError("先输入一个商品关键词，比如「雪地靴」「降噪耳机」");
        return;
      }

      hideSearchError();
      searchInput.value = query;
      applyFilter({ query }, { scroll: true, toast: true, resetSort: true });
    });

    searchInput.addEventListener("compositionstart", () => {
      composing = true;
    });

    searchInput.addEventListener("compositionend", () => {
      composing = false;
    });

    searchInput.addEventListener("input", () => {
      searchClear.hidden = searchInput.value.length === 0;
      clearInvalidState();
    });

    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      searchClear.hidden = true;
      clearInvalidState();
      searchInput.focus({ preventScroll: true });
    });

    /* 全局点击代理：聚焦搜索、打开关注、热搜词、页脚类目 */
    document.addEventListener("click", (event) => {
      const focusBtn = event.target.closest("[data-focus-search]");
      if (focusBtn) {
        event.preventDefault();
        focusSearch();
        return;
      }

      const favBtn = event.target.closest("[data-open-favorites]");
      if (favBtn) {
        event.preventDefault();
        openFavorites(favBtn);
        return;
      }

      const hotBtn = event.target.closest("[data-hot]");
      if (hotBtn) {
        const query = hotBtn.dataset.hot;
        hideSearchError();
        applyFilter({ query }, { scroll: true, toast: true, resetSort: true });
        return;
      }

      const footerCategory = event.target.closest("[data-footer-category]");
      if (footerCategory) {
        applyFilter(
          { query: "", category: footerCategory.dataset.footerCategory },
          { scroll: true, toast: true, resetSort: true }
        );
      }
    });

    /* 类目标签：在当前检索结果内过滤 */
    categoryTabs.addEventListener("click", (event) => {
      const tab = event.target.closest(".cat-tab");
      if (!tab) return;
      setCategory(tab.dataset.category);
    });

    /* 排序 */
    sortSelect.addEventListener("change", () => {
      state.sort = sortSelect.value;
      refreshResults();
    });

    /* 摘要里的重置 */
    resultSummary.addEventListener("click", (event) => {
      if (!event.target.closest("[data-clear-filter]")) return;
      if (state.query) applyFilter({ query: "", category: "全部" }, { scroll: false, focusTab: true });
      else applyFilter({ query: "", category: "全部" }, { scroll: false, resetSort: true, focusTab: true });
    });

    /* 商品卡片：关注、看券后比价 */
    productGrid.addEventListener("click", (event) => {
      const favButton = event.target.closest("[data-fav]");
      if (favButton) {
        toggleFavorite(registry.get(favButton.dataset.fav), favButton);
        return;
      }

      const compareButton = event.target.closest("[data-compare]");
      if (compareButton) {
        openCompare(registry.get(compareButton.dataset.compare), compareButton);
      }
    });

    /* 空状态 */
    emptyReset.addEventListener("click", () => {
      applyFilter({ query: "", category: "全部" }, { scroll: false, resetSort: true, focusTab: true });
    });

    /* 比价详情弹窗 */
    compareModal.addEventListener("click", (event) => {
      if (event.target.closest("[data-close-compare]")) closeCompare();
    });

    /* 我的关注抽屉 */
    favoritesLayer.addEventListener("click", (event) => {
      if (event.target.closest("[data-close-favorites]")) closeFavorites();
    });

    favList.addEventListener("click", (event) => {
      const removeButton = event.target.closest("[data-fav-remove]");
      if (removeButton) {
        toggleFavorite(registry.get(removeButton.dataset.favRemove), null);
        return;
      }

      const compareButton = event.target.closest("[data-compare]");
      if (compareButton) {
        openCompare(registry.get(compareButton.dataset.compare), compareButton);
        return;
      }

      if (event.target.closest("[data-fav-browse]")) {
        closeFavorites({ restoreFocus: false });
        applyFilter({ query: "", category: "全部" }, { scroll: true, resetSort: true });
      }
    });

    /* 移动端菜单 */
    menuToggle.addEventListener("click", (event) => {
      event.stopPropagation();
      const willOpen = mobileNav.hidden;
      mobileNav.hidden = !willOpen;
      menuToggle.setAttribute("aria-expanded", String(willOpen));
      menuToggle.setAttribute("aria-label", willOpen ? "关闭菜单" : "打开菜单");
    });

    mobileNav.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) closeMobileNav();
    });

    document.addEventListener("click", (event) => {
      if (mobileNav.hidden) return;
      if (mobileNav.contains(event.target) || menuToggle.contains(event.target)) return;
      closeMobileNav();
    });

    /* 键盘：Esc 与焦点循环 */
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!favoritesLayer.hidden) {
          closeFavorites();
          return;
        }
        if (compareModal && !compareModal.hidden) {
          closeCompare();
          return;
        }
        closeMobileNav();
        return;
      }

      if (event.key !== "Tab") return;

      const layer = !favoritesLayer.hidden ? favoritesLayer : compareModal && !compareModal.hidden ? compareModal : null;
      if (!layer) return;

      const focusable = getFocusable(layer);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !layer.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !layer.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    });

    /* 滚动与回到顶部 */
    window.addEventListener("scroll", updateScrollUI, { passive: true });
    window.addEventListener("resize", () => {
      updateSearchPlaceholder();
      updateScrollUI();
      if (window.innerWidth > 960) closeMobileNav();
    });

    toTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: motionBehavior() });
      window.setTimeout(
        () => {
          const brand = document.querySelector(".site-header .brand");
          if (brand) brand.focus({ preventScroll: true });
        },
        reduceMotion.matches ? 0 : 420
      );
    });
  }

  function updateSearchPlaceholder() {
    const width = window.innerWidth;
    if (width <= 360) searchInput.placeholder = "搜商品，如：雪地靴";
    else if (width <= 600) searchInput.placeholder = "搜商品，如：雪地靴、耳机";
    else searchInput.placeholder = "搜索商品，如：雪地靴、降噪耳机";
  }

  /* ---------------------------------------------------------
     初始化
     --------------------------------------------------------- */

  function init() {
    updateSearchPlaceholder();
    renderPreview();

    favorites = loadFavorites();
    registerProducts(favorites);
    updateFavBadges();

    renderCategoryTabs();
    refreshResults();
    setupReveal();
    bindEvents();
    updateScrollUI();
  }

  init();
})();
