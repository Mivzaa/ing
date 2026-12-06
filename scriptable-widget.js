// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: language;

// ============================================================================
// AKILLI İNGİLİZCE — iPHONE KİLİT EKRANI & ANA EKRAN WIDGET KODU (SCRIPTABLE)
// İPUCU: Uygulamayı telefonunda açıp sağ üstteki "Widget" kutucuk ikonuna
// basarak "Hazır Widget Kodunu Kopyala" dersen aşağıdaki adres ve ayarlar otomatik dolar!
// ============================================================================

const APP_URL = "https://KULLANICI_ADIN.github.io/ing/";
const DATA_URL = "https://KULLANICI_ADIN.github.io/ing/data/items.json";

// Kaç dakikada bir yenilenmesini istediğin (iOS genelde en sık ~15 dk'da bir yeniler)
const REFRESH_MINUTES = 15;

// Filtre tercihlerin:
// LEVEL_FILTER:    "basic" (Temel) | "intermediate" (Orta) | "advanced" (İleri) | "all" (Tümü)
// SKIP_BASIC:      true ise Temel seviye kartlarını atlar
// TYPE_FILTER:     "all" (Tümü) | "word" (Kelime) | "sentence" (Cümle) | "phrase" (Kalıp)
// CATEGORY_FILTER: "all" (Tümü) | "speaking" (Günlük Konuşma) | "daily" (Günlük Hayat) | "tech" (Web & Tekno)
const LEVEL_FILTER = "basic";
const SKIP_BASIC = false;
const TYPE_FILTER = "all";
const CATEGORY_FILTER = "all";

// İlk kurulumda adres henüz düzenlenmediyse bile boş kalmaması için yedek başlangıç listesi
const FALLBACK_ITEMS = [
  {
    "id": 1,
    "en": "I",
    "tr": "ben",
    "type": "word",
    "level": "basic",
    "example": "I drink water every morning."
  },
  {
    "id": 128,
    "en": "button",
    "tr": "buton, düğme",
    "type": "word",
    "level": "basic",
    "example": "The blue button works well."
  },
  {
    "id": 214,
    "en": "Can you help me?",
    "tr": "Bana yardım edebilir misin?",
    "type": "sentence",
    "level": "basic",
    "example": "Excuse me, can you help me?"
  },
  {
    "id": 227,
    "en": "I am studying English now.",
    "tr": "Şu anda İngilizce çalışıyorum.",
    "type": "sentence",
    "level": "basic",
    "example": "Be quiet, I am studying now."
  },
  {
    "id": 240,
    "en": "good morning",
    "tr": "günaydın",
    "type": "phrase",
    "level": "basic",
    "example": "Good morning, have a nice day!"
  }
];

const TYPE_NAMES = {
  word: "KELİME",
  sentence: "CÜMLE",
  phrase: "KALIP"
};

const LEVEL_NAMES = {
  basic: "Temel Seviye",
  intermediate: "Orta Seviye",
  advanced: "İleri Seviye"
};

async function loadItems() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.documentsDirectory(), "ing_smart_items_v4_cache.json");
  const metaPath = fm.joinPath(fm.documentsDirectory(), "ing_smart_items_v4_meta.json");

  let cachedItems = null;
  let lastFetched = 0;

  if (fm.fileExists(cachePath)) {
    try {
      cachedItems = JSON.parse(fm.readString(cachePath));
    } catch (e) {}
  }
  if (fm.fileExists(metaPath)) {
    try {
      lastFetched = JSON.parse(fm.readString(metaPath)).lastFetched || 0;
    } catch (e) {}
  }

  const isPlaceholderUrl = DATA_URL.includes("KULLANICI_ADIN");
  const shouldRefreshCache = !cachedItems || (Date.now() - lastFetched > 12 * 60 * 60 * 1000);

  if (!isPlaceholderUrl && shouldRefreshCache) {
    try {
      const req = new Request(DATA_URL);
      req.timeoutInterval = 8;
      const remoteData = await req.loadJSON();
      if (Array.isArray(remoteData) && remoteData.length > 0) {
        fm.writeString(cachePath, JSON.stringify(remoteData));
        fm.writeString(metaPath, JSON.stringify({ lastFetched: Date.now() }));
        return remoteData;
      }
    } catch (err) {
      // İnternet yoksa sessizce telefondaki önbellekten devam et
    }
  }

  if (Array.isArray(cachedItems) && cachedItems.length > 0) {
    return cachedItems;
  }
  return FALLBACK_ITEMS;
}

function pickRandomItem(items, forLockScreen) {
  let pool = items.filter((item) => {
    if (SKIP_BASIC && item.level === "basic") return false;
    if (LEVEL_FILTER !== "all" && !(SKIP_BASIC && LEVEL_FILTER === "basic")) {
      if (item.level !== LEVEL_FILTER) return false;
    }
    if (TYPE_FILTER !== "all" && item.type !== TYPE_FILTER) return false;
    if (CATEGORY_FILTER !== "all" && item.category !== CATEGORY_FILTER) return false;
    if (forLockScreen && item.en.length > 42) return false;
    return true;
  });

  if (pool.length === 0) pool = items;
  return pool[Math.floor(Math.random() * pool.length)];
}

async function createWidget() {
  const family = config.widgetFamily || "medium";
  const isLockScreen = family.startsWith("accessory");
  const items = await loadItems();
  const item = pickRandomItem(items, isLockScreen);

  const w = new ListWidget();

  const cleanBase = APP_URL.endsWith("/") ? APP_URL : APP_URL + "/";
  if (!cleanBase.includes("KULLANICI_ADIN")) {
    w.url = `${cleanBase}?id=${item.id}`;
  }

  w.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);

  // --- 1) KİLİT EKRANI: SAAT ÜSTÜ TEK SATIR (accessoryInline) ---
  if (family === "accessoryInline") {
    const txt = w.addText(`🇬🇧 ${item.en} = ${item.tr}`);
    txt.font = Font.mediumSystemFont(12);
    txt.lineLimit = 1;
    return w;
  }

  // --- 2) KİLİT EKRANI: YUVARLAK (accessoryCircular) ---
  if (family === "accessoryCircular") {
    w.addSpacer();
    const enTxt = w.addText(item.en);
    enTxt.font = Font.boldSystemFont(11);
    enTxt.centerAlignText();
    enTxt.minimumScaleFactor = 0.6;
    enTxt.lineLimit = 2;
    w.addSpacer();
    return w;
  }

  // --- 3) KİLİT EKRANI: DİKDÖRTGEN KUTU (accessoryRectangular) ---
  if (family === "accessoryRectangular") {
    w.setPadding(2, 4, 2, 4);

    const badge = w.addText(`🇬🇧 ${TYPE_NAMES[item.type] || "İNGİLİZCE"}`);
    badge.font = Font.semiboldSystemFont(9);
    badge.textOpacity = 0.72;
    badge.lineLimit = 1;

    w.addSpacer(1);

    const enTxt = w.addText(item.en);
    enTxt.font = Font.boldSystemFont(14);
    enTxt.minimumScaleFactor = 0.72;
    enTxt.lineLimit = 2;

    w.addSpacer(1);

    const trTxt = w.addText(item.tr);
    trTxt.font = Font.regularSystemFont(12);
    trTxt.textOpacity = 0.88;
    trTxt.minimumScaleFactor = 0.75;
    trTxt.lineLimit = 1;

    return w;
  }

  // --- 4) ANA EKRAN WIDGET'LARI (Small / Medium / Large) ---
  const gradient = new LinearGradient();
  gradient.locations = [0, 1];
  gradient.colors = [new Color("#0f172a"), new Color("#1e1b4b")];
  w.backgroundGradient = gradient;

  const isSmall = family === "small";
  w.setPadding(isSmall ? 12 : 16, isSmall ? 13 : 18, isSmall ? 12 : 16, isSmall ? 13 : 18);

  const headerStack = w.addStack();
  headerStack.layoutHorizontally();
  headerStack.centerAlignContent();

  const pill = headerStack.addStack();
  pill.backgroundColor = new Color("#6366f1", 0.25);
  pill.cornerRadius = 6;
  pill.setPadding(3, 7, 3, 7);

  const typeLabel = pill.addText(TYPE_NAMES[item.type] || "KELİME");
  typeLabel.font = Font.boldSystemFont(9.5);
  typeLabel.textColor = new Color("#a5b4fc");

  headerStack.addSpacer();

  if (!isSmall) {
    const lvlLabel = headerStack.addText(LEVEL_NAMES[item.level] || "Temel Seviye");
    lvlLabel.font = Font.mediumSystemFont(10);
    lvlLabel.textColor = new Color("#94a3b8");
  }

  w.addSpacer(isSmall ? 8 : 10);

  const enMain = w.addText(item.en);
  enMain.font = Font.boldSystemFont(isSmall ? 17 : 21);
  enMain.textColor = new Color("#f8fafc");
  enMain.minimumScaleFactor = 0.68;
  enMain.lineLimit = isSmall ? 3 : 2;

  w.addSpacer(4);

  const trMain = w.addText(item.tr);
  trMain.font = Font.semiboldSystemFont(isSmall ? 13 : 15);
  trMain.textColor = new Color("#34d399");
  trMain.minimumScaleFactor = 0.75;
  trMain.lineLimit = 2;

  if (!isSmall && item.example) {
    w.addSpacer();
    const formattedEx = item.example.includes("\n") ? item.example : `"${item.example}"`;
    const exText = w.addText(formattedEx);
    exText.font = Font.italicSystemFont(12);
    exText.textColor = new Color("#cbd5e1");
    exText.lineLimit = family === "large" ? 4 : 2;
    exText.minimumScaleFactor = 0.8;

    if (family === "large" && item.exampleTr) {
      w.addSpacer(4);
      const exTrText = w.addText(item.exampleTr);
      exTrText.font = Font.regularSystemFont(11.5);
      exTrText.textColor = new Color("#94a3b8");
      exTrText.lineLimit = 2;
    }
  } else {
    w.addSpacer();
  }

  return w;
}

const widget = await createWidget();
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
