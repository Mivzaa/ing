(() => {
  'use strict';

  const STORAGE_KEY = 'ing_smart_app_v2';

  const TYPE_LABELS = {
    word: 'KELİME',
    sentence: 'CÜMLE',
    phrase: 'KALIP'
  };

  const LEVEL_LABELS = {
    basic: 'Temel',
    intermediate: 'Orta',
    advanced: 'İleri'
  };

  const CATEGORY_LABELS = {
    daily: 'Günlük Hayat',
    speaking: 'Günlük Konuşma',
    tech: 'Web & Tekno'
  };

  // İlk açılışta doğrudan "Temel" seviye seçili gelir
  const defaultState = {
    theme: 'dark',
    levelFilter: 'basic',       // 'basic' | 'intermediate' | 'advanced' | 'smart' | 'all'
    skipBasic: false,           // "Temel'i atla" seçeneği
    typeFilter: 'all',          // 'all' | 'word' | 'sentence' | 'phrase'
    categoryFilter: 'all',      // 'all' | 'daily' | 'tech'
    rotationMode: 'on_open',    // 'on_open' | 'interval' | 'manual'
    intervalMinutes: 15,
    quizMode: false,
    currentItemId: null,
    lastCardShownAt: 0,
    recentIds: [],
    progress: {}                // { [id]: { box: 0..4, needsReview: bool, seen: num, reviewHits: num, lastSeen: ts } }
  };

  let state = loadState();
  let allItems = [];
  let currentItem = null;
  let intervalTimerId = null;
  let lastHiddenAt = 0;

  const el = {
    smartStatusText: document.getElementById('smartStatusText'),
    offlineBadge: document.getElementById('offlineBadge'),
    masteryBarFill: document.getElementById('masteryBarFill'),
    learningCard: document.getElementById('learningCard'),
    cardTypeBadge: document.getElementById('cardTypeBadge'),
    cardLevelBadge: document.getElementById('cardLevelBadge'),
    cardCategoryBadge: document.getElementById('cardCategoryBadge'),
    cardMemoryBadge: document.getElementById('cardMemoryBadge'),
    cardEnText: document.getElementById('cardEnText'),
    cardTrText: document.getElementById('cardTrText'),
    exampleLabel: document.getElementById('exampleLabel'),
    cardExampleEn: document.getElementById('cardExampleEn'),
    cardExampleTr: document.getElementById('cardExampleTr'),
    meaningWrap: document.getElementById('meaningWrap'),
    btnRevealMeaning: document.getElementById('btnRevealMeaning'),
    chkQuizMode: document.getElementById('chkQuizMode'),
    rotationStatusLabel: document.getElementById('rotationStatusLabel'),
    activeFilterSummary: document.getElementById('activeFilterSummary'),
    btnSkipBasic: document.getElementById('btnSkipBasic'),
    btnShowAgain: document.getElementById('btnShowAgain'),
    btnSkipCard: document.getElementById('btnSkipCard'),
    btnKnewIt: document.getElementById('btnKnewIt'),
    btnSpeakEn: document.getElementById('btnSpeakEn'),
    btnSpeakExample: document.getElementById('btnSpeakExample'),
    btnToggleTheme: document.getElementById('btnToggleTheme'),
    metaThemeColor: document.getElementById('metaThemeColor'),
    modalFilters: document.getElementById('modalFilters'),
    modalTimer: document.getElementById('modalTimer'),
    modalStats: document.getElementById('modalStats'),
    modalWidget: document.getElementById('modalWidget'),
    customMinutesInput: document.getElementById('customMinutesInput'),
    minutesPickerBox: document.getElementById('minutesPickerBox'),
    statLearnedCount: document.getElementById('statLearnedCount'),
    statReviewCount: document.getElementById('statReviewCount'),
    statSmartTier: document.getElementById('statSmartTier'),
    statTotalPool: document.getElementById('statTotalPool'),
    reviewItemsList: document.getElementById('reviewItemsList'),
    copyFeedbackText: document.getElementById('copyFeedbackText'),
    toastMsg: document.getElementById('toastMsg')
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        ...defaultState,
        ...saved,
        progress: saved.progress || {},
        recentIds: Array.isArray(saved.recentIds) ? saved.recentIds : []
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function showToast(text) {
    el.toastMsg.textContent = text;
    el.toastMsg.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      el.toastMsg.hidden = true;
    }, 2200);
  }

  // --- AKILLI ZORLUK VE KADEMELİ İLERLEME HESABI ---
  // Zorluk Kademeleri (difficulty 1..8):
  // 1: Temel • Kelime
  // 2: Temel • Kısa Cümle
  // 3: Temel • Kalıp
  // 4, 5, 6: Orta Seviye
  // 7, 8: İleri Seviye
  function getSmartProfile() {
    let learnedCount = 0;
    let basicLearnedCount = 0;
    let nonBasicPoints = 0;
    let reviewCount = 0;
    let totalPoints = 0;

    const itemById = new Map(allItems.map((it) => [String(it.id), it]));

    for (const key of Object.keys(state.progress)) {
      const p = state.progress[key];
      if (!p) continue;
      if (p.box >= 1 && !p.needsReview) {
        learnedCount++;
        const pts = Math.min(p.box, 3);
        totalPoints += pts;
        const itemObj = itemById.get(String(key));
        if (itemObj && itemObj.level === 'basic') {
          basicLearnedCount++;
        } else {
          nonBasicPoints += pts;
        }
      }
      if (p.needsReview) {
        reviewCount++;
      }
    }

    // Temel seviye kendi içindeki sıra: Önce Kelime (Z1) -> sonra Kısa Cümle (Z2) -> sonra Kalıp (Z3)
    let basicSubStage = 1; // 1: Kelime, 2: Kelime+Cümle, 3: Kelime+Cümle+Kalıp
    if (basicLearnedCount >= 30) {
      basicSubStage = 3;
    } else if (basicLearnedCount >= 14) {
      basicSubStage = 2;
    }

    let unlockedDifficulty = 1;
    let tierLabel = 'Temel • Kelime';

    if (state.skipBasic) {
      // "Temel'i atla" aktifse doğrudan Orta (Z4..6) -> İleri (Z7..8) ilerler
      if (nonBasicPoints >= 65) {
        unlockedDifficulty = 8;
        tierLabel = 'İleri+ Seviye';
      } else if (nonBasicPoints >= 42) {
        unlockedDifficulty = 7;
        tierLabel = 'İleriye Geçiş';
      } else if (nonBasicPoints >= 22) {
        unlockedDifficulty = 6;
        tierLabel = 'Orta+ Seviye';
      } else if (nonBasicPoints >= 10) {
        unlockedDifficulty = 5;
        tierLabel = 'Orta Seviye';
      } else {
        unlockedDifficulty = 4;
        tierLabel = 'Orta Başlangıç';
      }
    } else {
      // Normal Akıllı Mod: Temel (Kelime -> Cümle -> Kalıp) -> Orta -> İleri
      if (totalPoints >= 120) {
        unlockedDifficulty = 8;
        tierLabel = 'İleri+ Seviye';
      } else if (totalPoints >= 90) {
        unlockedDifficulty = 7;
        tierLabel = 'İleri Seviye';
      } else if (totalPoints >= 68) {
        unlockedDifficulty = 6;
        tierLabel = 'Orta+ Seviye';
      } else if (totalPoints >= 50) {
        unlockedDifficulty = 5;
        tierLabel = 'Orta Seviye';
      } else if (totalPoints >= 36) {
        unlockedDifficulty = 4;
        tierLabel = 'Orta Başlangıç';
      } else if (totalPoints >= 24) {
        unlockedDifficulty = 3;
        tierLabel = 'Temel • Kalıp';
      } else if (totalPoints >= 12) {
        unlockedDifficulty = 2;
        tierLabel = 'Temel • Cümle';
      } else {
        unlockedDifficulty = 1;
        tierLabel = 'Temel • Kelime';
      }
    }

    return {
      learnedCount,
      basicLearnedCount,
      basicSubStage,
      reviewCount,
      totalPoints,
      unlockedDifficulty,
      tierLabel
    };
  }

  function getFilteredPool() {
    const profile = getSmartProfile();

    return allItems.filter((item) => {
      // Tür filtresi
      if (state.typeFilter !== 'all' && item.type !== state.typeFilter) {
        return false;
      }
      // Kategori filtresi
      if (state.categoryFilter !== 'all' && item.category !== state.categoryFilter) {
        return false;
      }
      // "Temel'i atla" aktifse (ve kullanıcı doğrudan Temel'de değilse) Temel kartları çıkar
      if (state.skipBasic && state.levelFilter !== 'basic' && item.level === 'basic') {
        return false;
      }

      if (state.levelFilter === 'basic') {
        if (item.level !== 'basic') return false;
        // Tüm türler seçiliyse Temel içinde önce Kelime -> sonra Kısa Cümle -> sonra Kalıp açılır
        if (state.typeFilter === 'all') {
          const p = state.progress[item.id];
          if (p && p.needsReview) return true;
          return item.difficulty <= profile.basicSubStage;
        }
        return true;
      }

      if (state.levelFilter === 'intermediate') {
        return item.level === 'intermediate';
      }

      if (state.levelFilter === 'advanced') {
        return item.level === 'advanced';
      }

      if (state.levelFilter === 'smart') {
        const p = state.progress[item.id];
        if (p && p.needsReview && !(state.skipBasic && item.level === 'basic')) {
          return true;
        }
        return item.difficulty <= profile.unlockedDifficulty;
      }

      return true;
    });
  }

  // --- AKILLI KART SEÇİMİ (ÖNCE KELİME -> CÜMLE -> KALIP + TEKRAR ÖNCELİĞİ) ---
  function pickSmartNextItem(excludeCurrent = true) {
    let pool = getFilteredPool();

    // Eğer Temel alt aşamasındaki tüm kartlar öğrenildiyse bir sonraki Temel aşamasını da havuza dahil et
    if (state.levelFilter === 'basic' && state.typeFilter === 'all') {
      const hasUnlearnedInSubPool = pool.some((it) => {
        const p = state.progress[it.id];
        return !p || p.needsReview || p.box < 1;
      });
      if (!hasUnlearnedInSubPool) {
        pool = allItems.filter(
          (it) =>
            it.level === 'basic' &&
            (state.categoryFilter === 'all' || it.category === state.categoryFilter)
        );
      }
    }

    if (pool.length === 0) {
      pool = state.skipBasic ? allItems.filter((it) => it.level !== 'basic') : allItems;
      if (pool.length === 0) pool = allItems;
    }

    const profile = getSmartProfile();
    const recentSet = new Set(state.recentIds.slice(-Math.min(8, Math.floor(pool.length / 2))));

    const weighted = pool.map((item) => {
      if (excludeCurrent && currentItem && pool.length > 1 && item.id === currentItem.id) {
        return { item, weight: 0 };
      }

      const p = state.progress[item.id];
      let weight = 1.0;

      if (!p) {
        weight = 2.5;
        // Temel seviyede yeni kartlarda Kelime -> Kısa Cümle -> Kalıp önceliğini destekle
        if (item.level === 'basic' && state.typeFilter === 'all') {
          if (item.type === 'word') weight = 3.6;
          else if (item.type === 'sentence') weight = 2.8;
          else weight = 2.2;
        } else if (state.levelFilter === 'smart' && item.difficulty === profile.unlockedDifficulty) {
          weight = 3.4;
        }
      } else if (p.needsReview) {
        // "Tekrar göster" denmiş kartlar çok daha sık çıkar!
        const isVeryRecent = state.recentIds.slice(-2).includes(item.id) && pool.length > 4;
        weight = isVeryRecent ? 1.2 : 7.8 + Math.min(p.reviewHits || 1, 4) * 1.2;
      } else if (p.box === 1) {
        weight = 1.25;
      } else if (p.box === 2) {
        weight = 0.5;
      } else if (p.box >= 3) {
        weight = 0.16;
      }

      if (recentSet.has(item.id) && !(p && p.needsReview)) {
        weight *= 0.15;
      }

      return { item, weight };
    });

    const totalWeight = weighted.reduce((acc, entry) => acc + entry.weight, 0);
    if (totalWeight <= 0) {
      return pool[Math.floor(Math.random() * pool.length)];
    }

    let roll = Math.random() * totalWeight;
    for (const entry of weighted) {
      roll -= entry.weight;
      if (roll <= 0) {
        return entry.item;
      }
    }
    return weighted[weighted.length - 1].item;
  }

  function showItem(item, animate = true) {
    if (!item) return;
    currentItem = item;
    state.currentItemId = item.id;
    state.lastCardShownAt = Date.now();
    state.recentIds = [...state.recentIds.filter((id) => id !== item.id), item.id].slice(-18);
    saveState();

    if (animate) {
      el.learningCard.classList.add('card-enter');
      setTimeout(() => el.learningCard.classList.remove('card-enter'), 170);
    }

    el.cardTypeBadge.textContent = TYPE_LABELS[item.type] || 'İÇERİK';
    const lvlName = LEVEL_LABELS[item.level] || 'Temel';
    el.cardLevelBadge.textContent = `${lvlName} • Z${item.difficulty}`;
    el.cardCategoryBadge.textContent = CATEGORY_LABELS[item.category] || '';

    const p = state.progress[item.id];
    el.cardMemoryBadge.className = 'badge badge-memory';
    if (p && p.needsReview) {
      el.cardMemoryBadge.textContent = '🔁 Sık Tekrar';
      el.cardMemoryBadge.classList.add('status-review');
    } else if (p && p.box >= 2) {
      el.cardMemoryBadge.textContent = '✓ Öğrenildi';
      el.cardMemoryBadge.classList.add('status-learned');
    } else if (p && p.box === 1) {
      el.cardMemoryBadge.textContent = 'Tanıdık ✓';
      el.cardMemoryBadge.classList.add('status-learned');
    } else {
      el.cardMemoryBadge.textContent = 'Yeni';
    }

    el.cardEnText.textContent = item.en;
    el.cardEnText.classList.toggle('is-long', item.en.length > 26);

    el.cardTrText.textContent = item.tr;
    if (item.example && item.example.includes('\n')) {
      el.exampleLabel.textContent = 'MİNİ DİYALOG';
    } else {
      el.exampleLabel.textContent = item.type === 'sentence' ? 'DİYALOG / KULLANIM ÖRNEĞİ' : 'ÖRNEK CÜMLE';
    }
    el.cardExampleEn.textContent = item.example;
    el.cardExampleTr.textContent = item.exampleTr || '';

    applyQuizConcealState();
    updateHeaderProgress();
    updateRotationLabel();
  }

  function applyQuizConcealState() {
    if (state.quizMode) {
      el.meaningWrap.classList.add('concealed');
      el.btnRevealMeaning.hidden = false;
    } else {
      el.meaningWrap.classList.remove('concealed');
      el.btnRevealMeaning.hidden = true;
    }
  }

  function updateHeaderProgress() {
    const profile = getSmartProfile();
    const activeTotal = state.skipBasic
      ? allItems.filter((i) => i.level !== 'basic').length
      : allItems.length;
    const pct = Math.min(100, Math.max(3, Math.round((profile.learnedCount / Math.max(1, activeTotal)) * 100)));
    el.masteryBarFill.style.width = `${pct}%`;

    let modeLabel = profile.tierLabel;
    if (state.levelFilter === 'basic') {
      const stageText =
        profile.basicSubStage === 1
          ? 'Kelime Aşaması'
          : profile.basicSubStage === 2
          ? 'Kelime + Cümle'
          : 'Tüm Temel Kartlar';
      modeLabel = `Temel (${stageText})`;
    } else if (state.levelFilter === 'intermediate') {
      modeLabel = 'Orta Seviye';
    } else if (state.levelFilter === 'advanced') {
      modeLabel = 'İleri Seviye';
    } else if (state.levelFilter === 'all') {
      modeLabel = state.skipBasic ? 'Orta + İleri' : 'Tüm Seviyeler';
    }

    const reviewPart = profile.reviewCount > 0 ? ` • ${profile.reviewCount} tekrar` : '';
    el.smartStatusText.textContent = `${modeLabel} • ${profile.learnedCount} öğrenildi${reviewPart}`;
  }

  // --- KULLANICI AKSİYONLARI: BİLDİM & TEKRAR GÖSTER ---
  function markKnewIt() {
    if (!currentItem) return;
    const prevProfile = getSmartProfile();
    const prev = state.progress[currentItem.id] || { box: 0, needsReview: false, seen: 0, reviewHits: 0 };

    const wasReview = prev.needsReview;
    state.progress[currentItem.id] = {
      box: Math.min(4, (prev.box || 0) + 1),
      needsReview: false,
      seen: (prev.seen || 0) + 1,
      reviewHits: Math.max(0, (prev.reviewHits || 0) - 1),
      lastSeen: Date.now()
    };
    saveState();

    const nextProfile = getSmartProfile();
    if (state.levelFilter === 'smart' && nextProfile.unlockedDifficulty > prevProfile.unlockedDifficulty) {
      showToast(`🎉 Harika! Yeni aşama açıldı: ${nextProfile.tierLabel}`);
    } else if (state.levelFilter === 'basic' && nextProfile.basicSubStage > prevProfile.basicSubStage) {
      const stageMsg = nextProfile.basicSubStage === 2 ? 'Temel Kısa Cümleler açıldı!' : 'Temel Kalıplar açıldı!';
      showToast(`🎉 Süper gidiyorsun! ${stageMsg}`);
    } else if (wasReview) {
      showToast('✅ Tekrar listesinden öğrenilenlere geçti!');
    }

    showItem(pickSmartNextItem(true));
  }

  function markShowAgain() {
    if (!currentItem) return;
    const prev = state.progress[currentItem.id] || { box: 0, needsReview: false, seen: 0, reviewHits: 0 };

    state.progress[currentItem.id] = {
      box: 0,
      needsReview: true,
      seen: (prev.seen || 0) + 1,
      reviewHits: (prev.reviewHits || 0) + 1,
      lastSeen: Date.now()
    };
    saveState();

    showToast('🔁 Not alındı, daha sık karşına çıkacak');
    showItem(pickSmartNextItem(true));
  }

  // --- SESLİ TELAFFUZ (ÇEVRİMDIŞI iOS DESTEKLİ) ---
  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) {
      showToast('Bu tarayıcıda seslendirme desteklenmiyor');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = 0.9;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && /Samantha|Ava|Alex|Enhanced/i.test(v.name)) ||
      voices.find((v) => v.lang && v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang && v.lang.startsWith('en'));
    if (preferred) utter.voice = preferred;

    window.speechSynthesis.speak(utter);
  }

  // --- OTOMATİK DEĞİŞİM (DAKİKA AYARI & EKRANI HER AÇTIĞIMDA) ---
  function setupRotationTimer() {
    if (intervalTimerId) {
      clearInterval(intervalTimerId);
      intervalTimerId = null;
    }
    updateRotationLabel();

    if (state.rotationMode === 'interval') {
      intervalTimerId = setInterval(() => {
        if (document.hidden) return;
        const targetMs = Math.max(1, state.intervalMinutes) * 60 * 1000;
        const elapsed = Date.now() - (state.lastCardShownAt || Date.now());
        if (elapsed >= targetMs) {
          showItem(pickSmartNextItem(true));
        } else {
          updateRotationLabel();
        }
      }, 1000);
    }
  }

  function updateRotationLabel() {
    if (state.rotationMode === 'on_open') {
      el.rotationStatusLabel.textContent = 'Ekranı her açtığında değişir';
    } else if (state.rotationMode === 'manual') {
      el.rotationStatusLabel.textContent = 'Manuel değişim açık';
    } else {
      const targetMs = Math.max(1, state.intervalMinutes) * 60 * 1000;
      const remSec = Math.max(0, Math.ceil((targetMs - (Date.now() - state.lastCardShownAt)) / 1000));
      const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
      const ss = String(remSec % 60).padStart(2, '0');
      el.rotationStatusLabel.textContent = `${state.intervalMinutes} dk'da bir (${mm}:${ss})`;
    }
  }

  function handleAppWakeup() {
    if (!allItems.length) return;
    if (state.rotationMode === 'on_open') {
      if (Date.now() - lastHiddenAt >= 2500) {
        showItem(pickSmartNextItem(true));
      }
    } else if (state.rotationMode === 'interval') {
      const targetMs = Math.max(1, state.intervalMinutes) * 60 * 1000;
      if (Date.now() - state.lastCardShownAt >= targetMs) {
        showItem(pickSmartNextItem(true));
      } else {
        updateRotationLabel();
      }
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    el.metaThemeColor.setAttribute('content', state.theme === 'dark' ? '#0b1120' : '#f1f5f9');
  }

  function syncFilterButtons() {
    document.querySelectorAll('[data-filter-group="level"]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === state.levelFilter);
    });
    document.querySelectorAll('[data-filter-group="type"]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === state.typeFilter);
    });
    document.querySelectorAll('[data-filter-group="category"]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === state.categoryFilter);
    });
    el.btnSkipBasic.classList.toggle('active', !!state.skipBasic);
    el.btnSkipBasic.textContent = state.skipBasic ? "✓ Temel atlandı" : "⏭️ Temel'i atla";
    el.chkQuizMode.checked = !!state.quizMode;

    // Ana ekrandaki tek satırlık özet çubuğunu güncelle
    const lvlSummaryMap = {
      basic: 'Temel',
      intermediate: 'Orta',
      advanced: 'İleri',
      smart: state.skipBasic ? '🧠 Akıllı (Orta+)' : '🧠 Akıllı',
      all: state.skipBasic ? 'Orta + İleri' : 'Tüm Seviyeler'
    };
    const catSummaryMap = {
      all: 'Tüm Konular',
      speaking: 'Günlük Konuşma',
      daily: 'Günlük Hayat',
      tech: 'Web & Tekno'
    };
    const typeSummaryMap = {
      all: 'Tüm Türler',
      word: 'Sadece Kelime',
      sentence: 'Sadece Cümle',
      phrase: 'Sadece Kalıp'
    };
    if (el.activeFilterSummary) {
      el.activeFilterSummary.textContent = `🎯 ${lvlSummaryMap[state.levelFilter] || 'Temel'} • ${catSummaryMap[state.categoryFilter] || 'Tüm Konular'} • ${typeSummaryMap[state.typeFilter] || 'Tüm Türler'}`;
    }
  }

  function syncTimerModalUI() {
    document.querySelectorAll('[data-rot-mode]').forEach((btn) => {
      btn.classList.toggle('selected', btn.dataset.rotMode === state.rotationMode);
    });
    el.minutesPickerBox.style.opacity = state.rotationMode === 'interval' ? '1' : '0.55';
    el.customMinutesInput.value = state.intervalMinutes;
    document.querySelectorAll('.min-pill').forEach((pill) => {
      pill.classList.toggle('active', Number(pill.dataset.mins) === Number(state.intervalMinutes));
    });
  }

  function renderStatsModal() {
    const profile = getSmartProfile();
    el.statLearnedCount.textContent = String(profile.learnedCount);
    el.statReviewCount.textContent = String(profile.reviewCount);
    el.statSmartTier.textContent = profile.tierLabel;
    el.statTotalPool.textContent = String(allItems.length);

    const reviewItems = allItems.filter((item) => state.progress[item.id]?.needsReview);
    el.reviewItemsList.innerHTML = '';

    if (reviewItems.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.innerHTML = '<span>Henüz "Tekrar göster" dediğin bir kart yok.</span>';
      el.reviewItemsList.appendChild(emptyLi);
      return;
    }

    reviewItems.forEach((item) => {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = item.en;
      const span = document.createElement('span');
      span.textContent = item.tr;
      li.appendChild(strong);
      li.appendChild(span);
      li.addEventListener('click', () => {
        el.modalStats.hidden = true;
        showItem(item);
      });
      el.reviewItemsList.appendChild(li);
    });
  }

  // --- SCRIPTABLE WIDGET KODU ÜRETİCİ ---
  async function generatePersonalizedWidgetScript() {
    const baseUrl = window.location.href.split('?')[0].split('#')[0].replace(/\/index\.html$/, '').replace(/\/$/, '');
    const appUrl = baseUrl.startsWith('http') ? `${baseUrl}/` : 'https://KULLANICI_ADIN.github.io/ing/';
    const dataUrl = `${appUrl}data/items.json`;
    const refreshMins = Math.max(5, Number(state.intervalMinutes) || 15);

    let preferredLevel = 'basic';
    if (state.levelFilter === 'intermediate') preferredLevel = 'intermediate';
    else if (state.levelFilter === 'advanced') preferredLevel = 'advanced';
    else if (state.levelFilter === 'all') preferredLevel = 'all';
    else if (state.levelFilter === 'smart') preferredLevel = state.skipBasic ? 'intermediate' : 'basic';

    const skipBasicFlag = state.skipBasic ? 'true' : 'false';
    const preferredType = state.typeFilter || 'all';
    const preferredCategory = state.categoryFilter || 'all';

    try {
      const res = await fetch('./scriptable-widget.js');
      if (res.ok) {
        let template = await res.text();
        template = template
          .replace(/const APP_URL = ".*?";/, `const APP_URL = "${appUrl}";`)
          .replace(/const DATA_URL = ".*?";/, `const DATA_URL = "${dataUrl}";`)
          .replace(/const REFRESH_MINUTES = \d+;/, `const REFRESH_MINUTES = ${refreshMins};`)
          .replace(/const LEVEL_FILTER = ".*?";/, `const LEVEL_FILTER = "${preferredLevel}";`)
          .replace(/const SKIP_BASIC = (true|false);/, `const SKIP_BASIC = ${skipBasicFlag};`)
          .replace(/const TYPE_FILTER = ".*?";/, `const TYPE_FILTER = "${preferredType}";`)
          .replace(/const CATEGORY_FILTER = ".*?";/, `const CATEGORY_FILTER = "${preferredCategory}";`);
        return template;
      }
    } catch {
      // Fallback
    }
    return `// Lütfen klasördeki scriptable-widget.js dosyasını kullanın.\n// APP_URL: ${appUrl}`;
  }

  function bindEvents() {
    el.btnKnewIt.addEventListener('click', markKnewIt);
    el.btnShowAgain.addEventListener('click', markShowAgain);
    el.btnSkipCard.addEventListener('click', () => showItem(pickSmartNextItem(true)));

    el.btnSpeakEn.addEventListener('click', () => currentItem && speakText(currentItem.en.replace(/\.\.\./g, '')));
    el.btnSpeakExample.addEventListener('click', () => {
      if (!currentItem) return;
      const cleanEx = currentItem.example.replace(/^[AB]:\s*/gm, '').replace(/\n/g, ' ');
      speakText(cleanEx);
    });

    el.btnRevealMeaning.addEventListener('click', () => {
      el.meaningWrap.classList.remove('concealed');
      el.btnRevealMeaning.hidden = true;
    });

    el.chkQuizMode.addEventListener('change', (e) => {
      state.quizMode = e.target.checked;
      saveState();
      applyQuizConcealState();
    });

    el.btnToggleTheme.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });

    // Seviye ve Tür Filtreleri
    document.querySelectorAll('[data-filter-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const group = btn.dataset.filterGroup;
        const val = btn.dataset.value;
        if (group === 'level') {
          state.levelFilter = val;
          // Kullanıcı doğrudan "Temel"e basarsa "Temel'i atla"yı kapat ki Temel kartları görsün
          if (val === 'basic' && state.skipBasic) {
            state.skipBasic = false;
          }
        }
        if (group === 'type') {
          state.typeFilter = val;
        }
        if (group === 'category') {
          state.categoryFilter = val;
        }
        saveState();
        syncFilterButtons();
        showItem(pickSmartNextItem(false));
      });
    });

    // "Temel'i atla" butonu
    el.btnSkipBasic.addEventListener('click', () => {
      state.skipBasic = !state.skipBasic;
      if (state.skipBasic && state.levelFilter === 'basic') {
        state.levelFilter = 'smart';
        showToast("⏭️ Temel seviye atlandı — Orta seviyeden akıllı mod açıldı");
      } else if (state.skipBasic) {
        showToast("⏭️ Temel seviye kartları gizlendi");
      } else {
        showToast("✓ Temel seviye tekrar dahil edildi");
      }
      saveState();
      syncFilterButtons();
      showItem(pickSmartNextItem(false));
    });

    // Modallar
    document.getElementById('btnOpenFilters').addEventListener('click', () => {
      syncFilterButtons();
      el.modalFilters.hidden = false;
    });
    document.getElementById('btnOpenTimer').addEventListener('click', () => {
      syncTimerModalUI();
      el.modalTimer.hidden = false;
    });
    document.getElementById('btnQuickRotation').addEventListener('click', () => {
      syncTimerModalUI();
      el.modalTimer.hidden = false;
    });
    document.getElementById('btnOpenStats').addEventListener('click', () => {
      renderStatsModal();
      el.modalStats.hidden = false;
    });
    document.getElementById('btnOpenWidget').addEventListener('click', () => {
      el.copyFeedbackText.hidden = true;
      el.modalWidget.hidden = false;
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.closeModal).hidden = true;
      });
    });

    [el.modalFilters, el.modalTimer, el.modalStats, el.modalWidget].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    document.querySelectorAll('[data-rot-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.rotationMode = btn.dataset.rotMode;
        state.lastCardShownAt = Date.now();
        saveState();
        syncTimerModalUI();
        setupRotationTimer();
        showToast('⏱️ Değişim ayarı güncellendi');
      });
    });

    document.querySelectorAll('.min-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.intervalMinutes = Number(pill.dataset.mins);
        state.rotationMode = 'interval';
        state.lastCardShownAt = Date.now();
        saveState();
        syncTimerModalUI();
        setupRotationTimer();
        showToast(`⏲️ Her ${state.intervalMinutes} dakikada bir yenilenecek`);
      });
    });

    document.getElementById('btnSaveCustomMin').addEventListener('click', () => {
      const val = Math.min(720, Math.max(1, parseInt(el.customMinutesInput.value, 10) || 15));
      state.intervalMinutes = val;
      state.rotationMode = 'interval';
      state.lastCardShownAt = Date.now();
      saveState();
      syncTimerModalUI();
      setupRotationTimer();
      el.modalTimer.hidden = true;
      showToast(`⏲️ Her ${val} dakikada bir yenilenecek`);
    });

    document.getElementById('btnResetProgress').addEventListener('click', () => {
      if (window.confirm('Tüm öğrenilen ve tekrar listesi kayıtların sıfırlansın mı?')) {
        state.progress = {};
        state.recentIds = [];
        saveState();
        renderStatsModal();
        updateHeaderProgress();
        showItem(pickSmartNextItem(false));
        showToast('İlerleme sıfırlandı');
      }
    });

    document.getElementById('btnCopyWidgetScript').addEventListener('click', async () => {
      const code = await generatePersonalizedWidgetScript();
      try {
        await navigator.clipboard.writeText(code);
        el.copyFeedbackText.hidden = false;
        showToast('📋 Widget kodu kopyalandı!');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = code;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        el.copyFeedbackText.hidden = false;
        showToast('📋 Widget kodu kopyalandı!');
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        lastHiddenAt = Date.now();
      } else {
        handleAppWakeup();
      }
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) handleAppWakeup();
    });

    const syncNetworkBadge = () => {
      el.offlineBadge.hidden = navigator.onLine;
    };
    window.addEventListener('online', syncNetworkBadge);
    window.addEventListener('offline', syncNetworkBadge);
    syncNetworkBadge();

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') markKnewIt();
      if (e.key === 'ArrowLeft') markShowAgain();
      if (e.key === ' ') {
        e.preventDefault();
        if (state.quizMode && el.meaningWrap.classList.contains('concealed')) {
          el.meaningWrap.classList.remove('concealed');
          el.btnRevealMeaning.hidden = true;
        } else {
          showItem(pickSmartNextItem(true));
        }
      }
    });
  }

  async function init() {
    applyTheme();
    syncFilterButtons();
    bindEvents();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    try {
      const response = await fetch('./data/items.json');
      allItems = await response.json();
    } catch {
      el.cardEnText.textContent = 'Veri yüklenemedi';
      el.cardTrText.textContent = 'Lütfen uygulamayı bir web sunucusu veya GitHub Pages üzerinden açın.';
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const widgetItemId = Number(params.get('id'));
    if (widgetItemId) {
      const matched = allItems.find((i) => i.id === widgetItemId);
      if (matched) {
        if (window.history && window.history.replaceState) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        showItem(matched, false);
        setupRotationTimer();
        return;
      }
    }

    const savedItem = allItems.find((i) => i.id === state.currentItemId);
    const targetMs = Math.max(1, state.intervalMinutes) * 60 * 1000;
    const intervalExpired = state.rotationMode === 'interval' && (Date.now() - state.lastCardShownAt >= targetMs);

    if (savedItem && state.rotationMode === 'manual') {
      showItem(savedItem, false);
    } else if (savedItem && state.rotationMode === 'interval' && !intervalExpired) {
      showItem(savedItem, false);
    } else {
      showItem(pickSmartNextItem(false), false);
    }

    setupRotationTimer();
  }

  init();
})();
