(() => {
  const STORAGE_KEY = 'nucleo_ahsd_v1';
  const TIMER_KEY = 'nucleo_ahsd_timer';
  const INTRO_KEY = 'nucleo_ahsd_intro_hidden';

  const THEMES = ['calm-dark', 'soft-light', 'sepia', 'low-stim'];
  const FONT_SIZES = ['normal', 'large'];
  const REMINDER_OPTIONS = [15, 20, 25, 30, 45, 60];
  const BREAK_OPTIONS = [5, 10, 15];
  const SNOOZE_MIN = 5;
  const APP_VERSION = '1.1.0';
  const APP_DATE = '2026-12-29';
  const UPDATE_CHECK_MS = 30 * 60 * 1000;

  const PROMPTS_AHSD = [
    'O que te deixou intelectualmente subestimulado(a) ou superestimulado(a) hoje?',
    'Onde você percebeu masking (camuflagem social) hoje e quanto isso custou?',
    'Que conexão incomum entre dois assuntos diferentes sua mente fez recentemente?',
    'Seu perfeccionismo está protegendo um padrão alto ou te impedindo de testar algo?',
    'Qual das 5 superexcitabilidades mais pediu espaço hoje — e você conseguiu atendê-la?',
    'Se você não precisasse justificar sua produtividade para ninguém, no que mergulharia agora?'
  ];

  const STATUS_LABELS = {
    active: '🔥 Em Ebulição',
    simmering: '🍲 Fogo Baixo',
    paused: '⏸️ Pausado sem Culpa',
    done: '✅ Concluído'
  };

  const OE_LABELS = {
    intellectual: 'Intelectual',
    imaginative: 'Imaginativa',
    emotional: 'Emocional',
    sensory: 'Sensorial',
    psychomotor: 'Psicomotora'
  };

  const CHECKIN_FIELDS = {
    'in-energy': 'energy',
    'in-sensory': 'sensoryLoad',
    'in-social': 'socialBattery',
    'in-masking': 'masking'
  };

  const CHECKIN_PAIRS = [
    ['in-energy', 'val-energy'],
    ['in-sensory', 'val-sensory'],
    ['in-social', 'val-social'],
    ['in-masking', 'val-masking']
  ];

  const defaultState = {
    settings: {
      theme: 'calm-dark',
      fontSize: 'normal',
      reducedMotion: false,
      reminderMin: 25,
      breakMin: 5
    },
    entries: [],
    ideas: [],
    focusSessions: []
  };

  let state = loadState();
  let timerInterval = null;
  let timerSeconds = 15 * 60;
  let blockMin = 15;
  let timerRunning = false;
  let timerMode = 'focus';
  let focusRemaining = 0;
  let focusSinceBreak = 0;
  let nextReminderAt = 0;
  let lastTickAt = 0;
  let currentSession = null;
  let deferredInstallPrompt = null;
  let editingEntryId = null;
  let editingIdeaId = null;

  // Helpers
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return structuredClone(defaultState);
      return normalizeState(parsed);
    } catch {
      return structuredClone(defaultState);
    }
  }

  function normalizeState(raw) {
    return {
      settings: sanitizeSettings(raw.settings),
      entries: Array.isArray(raw.entries) ? raw.entries.filter(isValidEntry) : [],
      ideas: Array.isArray(raw.ideas) ? raw.ideas.filter(isValidIdea) : [],
      focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions.filter(isValidSession) : []
    };
  }

  function sanitizeSettings(raw) {
    const s = { ...defaultState.settings, ...(raw && typeof raw === 'object' ? raw : {}) };
    if (!THEMES.includes(s.theme)) s.theme = defaultState.settings.theme;
    if (!FONT_SIZES.includes(s.fontSize)) s.fontSize = defaultState.settings.fontSize;
    s.reducedMotion = s.reducedMotion === true;
    if (!REMINDER_OPTIONS.includes(s.reminderMin)) s.reminderMin = defaultState.settings.reminderMin;
    if (!BREAK_OPTIONS.includes(s.breakMin)) s.breakMin = defaultState.settings.breakMin;
    return s;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('Espaço local cheio. Exporte um backup em JSON.');
    }
  }

  function escapeHTML(str = '') {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  function formatDateBR(iso) {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function toLocalInputValue(value) {
    const d = new Date(value);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toDayKey(value) {
    return toLocalInputValue(value).slice(0, 10);
  }

  function toMin(seconds) {
    return Math.round(seconds / 60);
  }

  function chartWidth(id) {
    const width = document.getElementById(id).clientWidth;
    return width ? Math.max(260, Math.min(680, width - 4)) : 680;
  }

  function sortedNewest(list, key = 'createdAt') {
    return [...list].sort((a, b) => b[key].localeCompare(a[key]));
  }

  function checkedLabel(name) {
    const input = document.querySelector(`input[name="${name}"]:checked`);
    return input ? input.closest('.choice').textContent.trim() : '';
  }

  function isValidEntry(e) {
    return e && typeof e === 'object'
      && typeof e.id === 'string'
      && typeof e.createdAt === 'string' && !Number.isNaN(Date.parse(e.createdAt))
      && typeof e.stateTag === 'string'
      && typeof e.notes === 'string'
      && ['energy', 'sensoryLoad', 'socialBattery', 'masking'].every((k) => Number.isFinite(e[k]));
  }

  function isValidIdea(i) {
    return i && typeof i === 'object'
      && typeof i.id === 'string'
      && typeof i.title === 'string'
      && typeof i.createdAt === 'string' && !Number.isNaN(Date.parse(i.createdAt))
      && typeof i.status === 'string' && i.status in STATUS_LABELS
      && Array.isArray(i.tags);
  }

  function isValidSession(s) {
    return s && typeof s === 'object'
      && typeof s.id === 'string'
      && typeof s.startedAt === 'string' && !Number.isNaN(Date.parse(s.startedAt))
      && ['focusSeconds', 'breakSeconds', 'breaksTaken'].every((k) => Number.isFinite(s[k]));
  }

  // Inicialização
  function init() {
    document.getElementById('header-date').textContent =
      new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

    applySettings();
    bindIntro();
    bindUpdates();
    bindNavigation();
    bindCheckin();
    bindVault();
    bindUnblock();
    bindTimer();
    bindSettings();
    bindPWA();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (document.getElementById('tab-patterns').classList.contains('active')) renderPatterns();
      }, 150);
    });

    resetCheckinForm();
    resetIdeaForm();
    resetCycle();
    restoreTimer();
    updateTimerDisplay();
    renderEntries();
    renderIdeas();
    renderTimerLog();
    renderPatterns();
  }

  // Introdução (antes da página inicial)
  function bindIntro() {
    const intro = document.getElementById('intro');
    if (localStorage.getItem(INTRO_KEY) === '1') return;

    const slides = [...intro.querySelectorAll('.intro-slide')];
    const dots = document.getElementById('intro-dots');
    const prev = document.getElementById('btn-intro-prev');
    const next = document.getElementById('btn-intro-next');
    let current = 0;

    dots.innerHTML = slides.map(() => '<span class="intro-dot"></span>').join('');

    const show = (index) => {
      current = index;
      slides.forEach((slide, i) => slide.classList.toggle('active', i === index));
      [...dots.children].forEach((dot, i) => dot.classList.toggle('active', i === index));
      prev.classList.toggle('hidden', index === 0);
      next.textContent = index === slides.length - 1 ? 'Começar' : 'Próximo';
      next.focus({ preventScroll: true });
    };

    const finish = () => {
      if (document.getElementById('intro-skip').checked) {
        localStorage.setItem(INTRO_KEY, '1');
      }
      intro.classList.add('hidden');
    };

    prev.addEventListener('click', () => show(Math.max(0, current - 1)));
    next.addEventListener('click', () => {
      if (current === slides.length - 1) {
        finish();
      } else {
        show(current + 1);
      }
    });

    intro.classList.remove('hidden');
    show(0);
  }

  // Versão & atualizações
  function bindUpdates() {
    document.getElementById('app-version').textContent = `${APP_VERSION} (${APP_DATE})`;

    document.getElementById('btn-update').addEventListener('click', () => window.location.reload());
    document.getElementById('btn-update-later').addEventListener('click', () => {
      document.getElementById('update-banner').classList.add('hidden');
    });

    checkForUpdate();
    setInterval(checkForUpdate, UPDATE_CHECK_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    });
  }

  async function checkForUpdate() {
    if (!navigator.onLine) return;
    try {
      const response = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.version === 'string' && data.version !== APP_VERSION) {
        document.getElementById('update-text').textContent =
          `🆕 Nova atualização disponível (versão ${data.version}).`;
        document.getElementById('update-banner').classList.remove('hidden');
      }
    } catch {
      // Sem conexão ou arquivo indisponível: tenta de novo na próxima verificação.
    }
  }

  // Navegação por abas
  function bindNavigation() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
        window.scrollTo(0, 0);

        if (btn.dataset.tab === 'patterns') renderPatterns();
      });
    });
  }

  // Aba 1: Check-in
  function bindCheckin() {
    CHECKIN_PAIRS.forEach(([inId, valId]) => {
      const input = document.getElementById(inId);
      const out = document.getElementById(valId);
      input.addEventListener('input', () => { out.textContent = input.value; });
    });

    document.getElementById('btn-new-prompt').addEventListener('click', () => {
      const box = document.getElementById('prompt-display');
      const pick = PROMPTS_AHSD[Math.floor(Math.random() * PROMPTS_AHSD.length)];
      box.textContent = pick;
      box.classList.remove('hidden');
    });

    document.getElementById('checkin-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = new Date(document.getElementById('in-date').value);
      if (Number.isNaN(date.getTime())) {
        showToast('Informe uma data e hora válidas.');
        return;
      }

      const oe = {};
      document.querySelectorAll('[data-oe]').forEach((el) => {
        oe[el.dataset.oe] = Number(el.value);
      });

      const data = {
        createdAt: date.toISOString(),
        energy: Number(document.getElementById('in-energy').value),
        sensoryLoad: Number(document.getElementById('in-sensory').value),
        socialBattery: Number(document.getElementById('in-social').value),
        masking: Number(document.getElementById('in-masking').value),
        stateTag: document.getElementById('in-state-tag').value,
        notes: document.getElementById('in-notes').value.trim(),
        oe
      };

      if (editingEntryId) {
        const target = state.entries.find((item) => item.id === editingEntryId);
        if (target) Object.assign(target, data);
        showToast('Registro atualizado.');
      } else {
        state.entries.push({
          id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
          ...data
        });
        showToast('Check-in registrado localmente.');
      }

      saveState();
      resetCheckinForm();
      renderEntries();
    });

    document.getElementById('btn-cancel-checkin').addEventListener('click', resetCheckinForm);

    document.getElementById('search-entries').addEventListener('input', renderEntries);
    document.getElementById('filter-entries-date').addEventListener('input', renderEntries);
    document.getElementById('btn-clear-entries-date').addEventListener('click', () => {
      document.getElementById('filter-entries-date').value = '';
      renderEntries();
    });
  }

  function syncCheckinOutputs() {
    CHECKIN_PAIRS.forEach(([inId, valId]) => {
      document.getElementById(valId).textContent = document.getElementById(inId).value;
    });
  }

  function resetCheckinForm() {
    editingEntryId = null;
    document.getElementById('checkin-form').reset();
    document.getElementById('in-date').value = toLocalInputValue(new Date());
    syncCheckinOutputs();
    document.getElementById('btn-save-checkin').textContent = 'Salvar Registro de Hoje';
    document.getElementById('btn-cancel-checkin').classList.add('hidden');
  }

  function startEditEntry(entry) {
    editingEntryId = entry.id;
    document.getElementById('in-date').value = toLocalInputValue(entry.createdAt);
    Object.entries(CHECKIN_FIELDS).forEach(([inId, key]) => {
      document.getElementById(inId).value = entry[key];
    });
    const tagSelect = document.getElementById('in-state-tag');
    if (![...tagSelect.options].some((o) => o.value === entry.stateTag)) {
      tagSelect.add(new Option(entry.stateTag, entry.stateTag));
    }
    tagSelect.value = entry.stateTag;
    document.querySelectorAll('[data-oe]').forEach((el) => {
      el.value = entry.oe?.[el.dataset.oe] ?? 0;
    });
    document.getElementById('in-notes').value = entry.notes;
    syncCheckinOutputs();
    document.getElementById('btn-save-checkin').textContent = 'Salvar Alterações';
    document.getElementById('btn-cancel-checkin').classList.remove('hidden');
    document.getElementById('checkin-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderEntries() {
    const container = document.getElementById('entries-list');
    const q = document.getElementById('search-entries').value.trim().toLowerCase();
    const day = document.getElementById('filter-entries-date').value;
    const filtered = sortedNewest(state.entries).filter((e) =>
      (!q || e.notes.toLowerCase().includes(q) || e.stateTag.toLowerCase().includes(q)) &&
      (!day || toDayKey(e.createdAt) === day)
    );

    if (!filtered.length) {
      container.innerHTML = '<p class="muted">Nenhum registro encontrado.</p>';
      return;
    }

    container.innerHTML = filtered.map((e) => {
      const topOE = Object.entries(e.oe || {})
        .filter(([, v]) => v >= 2)
        .map(([k]) => `<span class="tag">${escapeHTML(OE_LABELS[k] || k)}</span>`)
        .join('');

      return `
        <article class="entry-item">
          <div class="item-top">
            <div>
              <strong>${escapeHTML(e.stateTag)}</strong>
              <div class="item-meta">${escapeHTML(formatDateBR(e.createdAt))}</div>
            </div>
            <div class="item-actions">
              <button class="mini-btn" data-edit-entry="${escapeHTML(e.id)}" title="Editar registro">✏️</button>
              <button class="mini-btn" data-del-entry="${escapeHTML(e.id)}" title="Excluir registro">🗑️</button>
            </div>
          </div>
          <div class="item-meta">
            Energia: ${e.energy}/5 • Sensorial: ${e.sensoryLoad}/5 • Social: ${e.socialBattery}/5 • Masking: ${e.masking}/3
          </div>
          ${e.notes ? `<p class="pre-line" style="margin-top:0.45rem;">${escapeHTML(e.notes)}</p>` : ''}
          ${topOE ? `<div class="tags-row">${topOE}</div>` : ''}
        </article>
      `;
    }).join('');

    container.querySelectorAll('[data-edit-entry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = state.entries.find((item) => item.id === btn.dataset.editEntry);
        if (target) startEditEntry(target);
      });
    });

    container.querySelectorAll('[data-del-entry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (editingEntryId === btn.dataset.delEntry) resetCheckinForm();
        state.entries = state.entries.filter((item) => item.id !== btn.dataset.delEntry);
        saveState();
        renderEntries();
      });
    });
  }

  // Aba 2: Cofre de Hiperfocos
  function bindVault() {
    document.getElementById('idea-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('idea-title').value.trim();
      if (!title) return;

      const tagsRaw = document.getElementById('idea-tags').value;
      const tags = tagsRaw.split(',').map((t) => t.trim()).filter(Boolean);

      const data = {
        title,
        description: document.getElementById('idea-desc').value.trim(),
        status: document.getElementById('idea-status').value,
        tags,
        nextStep: document.getElementById('idea-step').value.trim()
      };

      if (editingIdeaId) {
        const target = state.ideas.find((i) => i.id === editingIdeaId);
        if (target) Object.assign(target, data);
        showToast('Ideia atualizada.');
      } else {
        state.ideas.unshift({
          id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
          ...data,
          createdAt: new Date().toISOString()
        });
        showToast('Ideia guardada no cofre.');
      }

      saveState();
      resetIdeaForm();
      renderIdeas();
    });

    document.getElementById('btn-cancel-idea').addEventListener('click', resetIdeaForm);

    document.getElementById('filter-idea-status').addEventListener('change', renderIdeas);
    document.getElementById('filter-ideas-date').addEventListener('input', renderIdeas);
    document.getElementById('btn-clear-ideas-date').addEventListener('click', () => {
      document.getElementById('filter-ideas-date').value = '';
      renderIdeas();
    });
  }

  function resetIdeaForm() {
    editingIdeaId = null;
    document.getElementById('idea-form').reset();
    document.getElementById('btn-save-idea').textContent = 'Guardar no Cofre';
    document.getElementById('btn-cancel-idea').classList.add('hidden');
  }

  function startEditIdea(idea) {
    editingIdeaId = idea.id;
    document.getElementById('idea-title').value = idea.title;
    document.getElementById('idea-desc').value = idea.description || '';
    document.getElementById('idea-status').value = idea.status;
    document.getElementById('idea-tags').value = (idea.tags || []).join(', ');
    document.getElementById('idea-step').value = idea.nextStep || '';
    document.getElementById('btn-save-idea').textContent = 'Salvar Alterações';
    document.getElementById('btn-cancel-idea').classList.remove('hidden');
    document.getElementById('idea-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderIdeas() {
    const container = document.getElementById('ideas-list');
    const status = document.getElementById('filter-idea-status').value;
    const day = document.getElementById('filter-ideas-date').value;
    const list = sortedNewest(state.ideas).filter((i) =>
      (status === 'all' || i.status === status) &&
      (!day || toDayKey(i.createdAt) === day)
    );

    if (!list.length) {
      container.innerHTML = '<p class="muted">Nenhum hiperfoco neste filtro.</p>';
      return;
    }

    container.innerHTML = list.map((idea) => `
      <article class="idea-item">
        <div class="item-top">
          <div>
            <strong>${escapeHTML(idea.title)}</strong>
            <div class="item-meta">${escapeHTML(formatDateBR(idea.createdAt))}</div>
          </div>
          <div class="item-actions">
            <button class="mini-btn" data-edit-idea="${escapeHTML(idea.id)}" title="Editar ideia">✏️</button>
            <button class="mini-btn" data-del-idea="${escapeHTML(idea.id)}" title="Excluir ideia">🗑️</button>
          </div>
        </div>
        ${idea.description ? `<p class="small pre-line" style="margin-bottom:0.4rem;">${escapeHTML(idea.description)}</p>` : ''}
        ${idea.nextStep ? `<p class="item-meta">👉 Próximo passo: ${escapeHTML(idea.nextStep)}</p>` : ''}
        <div class="tags-row" style="align-items:center; justify-content:space-between; margin-top:0.6rem;">
          <div class="tags-row" style="margin:0;">
            ${(idea.tags || []).map((t) => `<span class="tag">#${escapeHTML(t)}</span>`).join('')}
          </div>
          <select class="input-compact" data-status-idea="${escapeHTML(idea.id)}">
            ${Object.entries(STATUS_LABELS).map(([val, label]) =>
              `<option value="${val}" ${idea.status === val ? 'selected' : ''}>${label}</option>`
            ).join('')}
          </select>
        </div>
      </article>
    `).join('');

    container.querySelectorAll('[data-edit-idea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = state.ideas.find((i) => i.id === btn.dataset.editIdea);
        if (target) startEditIdea(target);
      });
    });

    container.querySelectorAll('[data-del-idea]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (editingIdeaId === btn.dataset.delIdea) resetIdeaForm();
        state.ideas = state.ideas.filter((i) => i.id !== btn.dataset.delIdea);
        saveState();
        renderIdeas();
      });
    });

    container.querySelectorAll('[data-status-idea]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const target = state.ideas.find((i) => i.id === sel.dataset.statusIdea);
        if (target) {
          target.status = sel.value;
          saveState();
          renderIdeas();
        }
      });
    });
  }

  // Aba 3: Desbloqueio & Timer Gentil
  function bindUnblock() {
    const form = document.getElementById('unblock-form');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const weight = checkedLabel('weight');
      const criterion = checkedLabel('criterion');
      const costImperfect = document.getElementById('unblock-cost-imperfect').value.trim();
      const costStuck = document.getElementById('unblock-cost-stuck').value.trim();
      const micro = document.getElementById('unblock-micro').value.trim();

      state.ideas.unshift({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        title: `Desbloqueio: ${weight}`,
        description: [
          `Critério de "bom o suficiente": ${criterion}`,
          `Se sair imperfeito: ${costImperfect || '—'}`,
          `Se ficar travado: ${costStuck || '—'}`
        ].join('\n'),
        nextStep: micro || 'Fazer 2 minutos sem editar',
        status: 'active',
        tags: ['desbloqueio'],
        createdAt: new Date().toISOString()
      });

      saveState();
      form.reset();
      renderIdeas();
      setTimerMinutes(5);
      showToast('Enviado ao cofre! Timer ajustado para 5 min sem pressão.');
    });

    document.getElementById('btn-clear-unblock').addEventListener('click', () => form.reset());
  }

  function bindTimer() {
    document.querySelectorAll('.timer-preset').forEach((btn) => {
      btn.addEventListener('click', () => setTimerMinutes(Number(btn.dataset.min)));
    });

    document.getElementById('btn-timer-toggle').addEventListener('click', () => {
      if (timerRunning) {
        pauseTimer();
      } else {
        startTimer();
      }
    });

    document.getElementById('btn-timer-reset').addEventListener('click', () => setTimerMinutes(15));

    document.getElementById('timer-reminder').addEventListener('change', (e) => {
      state.settings.reminderMin = Number(e.target.value);
      nextReminderAt = state.settings.reminderMin * 60;
      saveState();
    });

    document.getElementById('timer-break').addEventListener('change', (e) => {
      state.settings.breakMin = Number(e.target.value);
      saveState();
    });

    document.getElementById('btn-break-now').addEventListener('click', startBreak);
    document.getElementById('btn-snooze').addEventListener('click', snoozeReminder);
  }

  function updateTimerDisplay() {
    const m = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
    const s = String(timerSeconds % 60).padStart(2, '0');
    document.getElementById('timer-display').textContent = `${m}:${s}`;
  }

  function syncTimerButton() {
    document.getElementById('btn-timer-toggle').textContent =
      timerRunning ? 'Pausar' : (currentSession ? 'Continuar' : 'Iniciar');
  }

  function resetCycle() {
    focusSinceBreak = 0;
    nextReminderAt = state.settings.reminderMin * 60;
  }

  function newSession() {
    return {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      startedAt: new Date().toISOString(),
      blockMin,
      reminderMin: state.settings.reminderMin,
      breakMin: state.settings.breakMin,
      focusSeconds: 0,
      breakSeconds: 0,
      breaksTaken: 0
    };
  }

  function setTimerMinutes(min) {
    pauseTimer();
    saveSession(false);
    hideReminder();
    blockMin = min;
    timerMode = 'focus';
    timerSeconds = min * 60;
    updateTimerDisplay();
    document.getElementById('timer-label').textContent = `Bloco gentil de ${min} minutos`;
  }

  function startTimer() {
    if (timerRunning) return;
    if (timerMode === 'focus' && timerSeconds <= 0) {
      timerSeconds = blockMin * 60;
      updateTimerDisplay();
    }
    if (!currentSession) currentSession = newSession();

    timerRunning = true;
    lastTickAt = Date.now();
    syncTimerButton();
    document.getElementById('timer-label').textContent = timerMode === 'break'
      ? `☕ Pausa de descanso — ${state.settings.breakMin} min, sem cobrança`
      : 'Em andamento — sem pressa, apenas presença';
    timerInterval = setInterval(tick, 1000);
  }

  function pauseTimer() {
    timerRunning = false;
    clearInterval(timerInterval);
    syncTimerButton();
    persistTimer();
  }

  function persistTimer() {
    try {
      if (!currentSession) {
        localStorage.removeItem(TIMER_KEY);
        return;
      }
      localStorage.setItem(TIMER_KEY, JSON.stringify({
        session: currentSession,
        timerMode,
        timerSeconds,
        focusRemaining,
        focusSinceBreak,
        nextReminderAt,
        blockMin
      }));
    } catch {
      // Armazenamento cheio: o timer continua funcionando sem a cópia de segurança.
    }
  }

  function restoreTimer() {
    try {
      const snap = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null');
      if (!snap || !isValidSession(snap.session)) return;
      currentSession = snap.session;
      timerMode = snap.timerMode === 'break' ? 'break' : 'focus';
      timerSeconds = Math.max(0, Number(snap.timerSeconds) || 0);
      focusRemaining = Math.max(0, Number(snap.focusRemaining) || 0);
      focusSinceBreak = Math.max(0, Number(snap.focusSinceBreak) || 0);
      nextReminderAt = Number(snap.nextReminderAt) || state.settings.reminderMin * 60;
      blockMin = Number(snap.blockMin) || 15;
      document.getElementById('timer-label').textContent = 'Sessão anterior recuperada — toque em Continuar.';
      syncTimerButton();
    } catch {
      localStorage.removeItem(TIMER_KEY);
    }
  }

  function stopTimerForDataChange() {
    pauseTimer();
    hideReminder();
    currentSession = null;
    persistTimer();
    timerMode = 'focus';
    timerSeconds = blockMin * 60;
    updateTimerDisplay();
    resetCycle();
    document.getElementById('timer-label').textContent = 'Pronto para começar sem pressão';
  }

  function tick() {
    const now = Date.now();
    const elapsed = Math.floor((now - lastTickAt) / 1000);
    if (elapsed < 1) return;
    lastTickAt += elapsed * 1000;

    const step = Math.min(elapsed, timerSeconds);
    if (timerMode === 'focus') {
      currentSession.focusSeconds += step;
      focusSinceBreak += step;
    } else {
      currentSession.breakSeconds += step;
    }
    timerSeconds -= step;
    updateTimerDisplay();
    persistTimer();

    if (timerSeconds <= 0) {
      if (timerMode === 'break') {
        endBreak();
      } else {
        finishBlock();
      }
      return;
    }

    if (timerMode === 'focus' && focusSinceBreak >= nextReminderAt) {
      showReminder();
    }
  }

  function finishBlock() {
    pauseTimer();
    saveSession(true);
    document.getElementById('timer-label').textContent = '✨ Bloco concluído! Descanse ou comece outro.';
    showToast('Bloco de tempo finalizado.');
  }

  function endBreak() {
    pauseTimer();
    timerMode = 'focus';
    timerSeconds = focusRemaining;
    updateTimerDisplay();
    resetCycle();
    document.getElementById('timer-label').textContent = 'Pausa concluída. Quando quiser, retome o foco.';
    showToast('Pausa concluída. Bom retorno!');
  }

  function showReminder() {
    pauseTimer();
    const mins = toMin(focusSinceBreak);
    const breakMin = state.settings.breakMin;
    document.getElementById('reminder-text').textContent =
      `Você está focado(a) há cerca de ${mins} min. Descanse pelo menos ${breakMin} min — sem tela, se possível.`;
    document.getElementById('btn-break-now').textContent = `Fazer pausa de ${breakMin} min`;
    document.getElementById('timer-label').textContent = 'Lembrete de pausa — escolha abaixo.';
    document.getElementById('reminder-modal').classList.remove('hidden');
    document.getElementById('btn-break-now').focus();
  }

  function hideReminder() {
    document.getElementById('reminder-modal').classList.add('hidden');
  }

  function startBreak() {
    hideReminder();
    currentSession.breaksTaken += 1;
    focusRemaining = timerSeconds;
    timerMode = 'break';
    timerSeconds = state.settings.breakMin * 60;
    updateTimerDisplay();
    renderTimerLog();
    startTimer();
  }

  function snoozeReminder() {
    hideReminder();
    nextReminderAt = focusSinceBreak + SNOOZE_MIN * 60;
    startTimer();
  }

  function saveSession(completed) {
    if (currentSession && (currentSession.focusSeconds > 0 || currentSession.breakSeconds > 0)) {
      currentSession.completed = completed;
      currentSession.endedAt = new Date().toISOString();
      state.focusSessions.push(currentSession);
      saveState();
    }
    currentSession = null;
    persistTimer();
    resetCycle();
    syncTimerButton();
    renderTimerLog();
  }

  function renderTimerLog() {
    const today = toDayKey(new Date());
    const allSessions = currentSession ? [...state.focusSessions, currentSession] : state.focusSessions;
    const breaksToday = allSessions
      .filter((s) => toDayKey(s.startedAt) === today)
      .reduce((total, s) => total + s.breaksTaken, 0);
    document.getElementById('timer-breaks-today').textContent = breaksToday;

    const box = document.getElementById('timer-log');
    const list = sortedNewest(state.focusSessions, 'startedAt').slice(0, 10);
    if (!list.length) {
      box.innerHTML = '<p class="muted">Nenhuma sessão registrada ainda. Inicie um bloco para começar o registro.</p>';
      return;
    }

    box.innerHTML = list.map((s) => `
      <article class="entry-item">
        <div class="item-top">
          <strong>${escapeHTML(formatDateBR(s.startedAt))}</strong>
          <span class="item-meta">${s.completed ? '✅ Concluído' : '⏸️ Interrompido'}</span>
        </div>
        <div class="item-meta">
          Foco: ${toMin(s.focusSeconds)} min • Pausas feitas: ${s.breaksTaken} • Descanso: ${toMin(s.breakSeconds)} min
        </div>
      </article>
    `).join('');
  }

  // Aba 4: Padrões & Gráficos SVG
  function renderFocusChart() {
    const box = document.getElementById('focus-chart');
    const summary = document.getElementById('focus-summary');
    const byDay = {};
    state.focusSessions.forEach((s) => {
      const key = toDayKey(s.startedAt);
      if (!byDay[key]) byDay[key] = { focus: 0, rest: 0, breaks: 0 };
      byDay[key].focus += s.focusSeconds;
      byDay[key].rest += s.breakSeconds;
      byDay[key].breaks += s.breaksTaken;
    });

    const days = Object.keys(byDay).sort().slice(-30);
    if (!days.length) {
      box.innerHTML = '<p class="muted">Use o Timer Gentil para visualizar seus tempos de foco e pausa.</p>';
      summary.textContent = '';
      return;
    }

    const w = chartWidth('focus-chart');
    const h = 230;
    const pad = 34;
    const base = h - pad;
    const totals = days.map((d) => ({ focus: toMin(byDay[d].focus), rest: toMin(byDay[d].rest) }));
    const maxVal = Math.max(...totals.map((t) => t.focus + t.rest), 1);
    const slot = (w - pad * 2) / days.length;
    const barW = Math.min(36, slot * 0.6);
    const scale = (min) => (min / maxVal) * (h - pad * 2);
    const labelEvery = Math.max(1, Math.ceil((days.length * 28) / (w - pad * 2)));

    const bars = days.map((d, i) => {
      const t = totals[i];
      const x = pad + i * slot + (slot - barW) / 2;
      const fh = scale(t.focus);
      const rh = scale(t.rest);
      return `
        <g>
          <title>${d}: ${t.focus} min de foco • ${t.rest} min de pausa • ${byDay[d].breaks} pausas</title>
          <rect x="${x}" y="${base - fh}" width="${barW}" height="${fh}" fill="var(--accent)" rx="3" />
          <rect x="${x}" y="${base - fh - rh}" width="${barW}" height="${rh}" fill="var(--calm)" rx="3" />
          <text x="${x + barW / 2}" y="${base + 14}" text-anchor="middle" font-size="9" fill="var(--text-muted)">${i % labelEvery === 0 ? d.slice(8) : ''}</text>
        </g>
      `;
    }).join('');

    box.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; max-width:720px; height:auto;">
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${base}" stroke="var(--border)" />
        <line x1="${pad}" y1="${base}" x2="${w - pad}" y2="${base}" stroke="var(--border)" />
        <text x="${pad - 6}" y="${pad + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)">${maxVal} min</text>
        <text x="${pad - 6}" y="${base}" text-anchor="end" font-size="10" fill="var(--text-muted)">0</text>
        ${bars}
      </svg>
    `;

    const sumFocus = totals.reduce((a, t) => a + t.focus, 0);
    const sumRest = totals.reduce((a, t) => a + t.rest, 0);
    const sumBreaks = days.reduce((a, d) => a + byDay[d].breaks, 0);
    summary.textContent = `Últimos ${days.length} dias com registro: ${sumFocus} min de foco • ${sumRest} min de pausa • ${sumBreaks} pausas feitas`;
  }

  function renderPatterns() {
    renderFocusChart();

    const chartBox = document.getElementById('chart-container');
    const oeBox = document.getElementById('oe-summary');
    const insightsBox = document.getElementById('insights-box');

    const recent = sortedNewest(state.entries).slice(0, 30).reverse();

    if (recent.length < 2) {
      chartBox.innerHTML = '<p class="muted">Registre ao menos 2 check-ins para visualizar o gráfico.</p>';
      oeBox.innerHTML = '<p class="muted">Sem dados suficientes ainda.</p>';
      insightsBox.innerHTML = '<p class="muted">Os padrões aparecerão aqui conforme seus registros.</p>';
      return;
    }

    const w = chartWidth('chart-container');
    const h = 210;
    const pad = 28;
    const stepX = (w - pad * 2) / (recent.length - 1);
    const toY = (val) => h - pad - ((val - 1) / 4) * (h - pad * 2);

    const energyPts = recent.map((e, i) => `${pad + i * stepX},${toY(e.energy)}`).join(' ');
    const sensoryPts = recent.map((e, i) => `${pad + i * stepX},${toY(e.sensoryLoad)}`).join(' ');

    chartBox.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%; max-width:720px; height:auto;">
        <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="var(--border)" />
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--border)" />
        <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${energyPts}" />
        <polyline fill="none" stroke="var(--danger)" stroke-width="2.5" stroke-dasharray="5,4" points="${sensoryPts}" />
        ${recent.map((e, i) => `
          <circle cx="${pad + i * stepX}" cy="${toY(e.energy)}" r="4" fill="var(--accent)" />
          <circle cx="${pad + i * stepX}" cy="${toY(e.sensoryLoad)}" r="3.5" fill="var(--danger)" />
        `).join('')}
      </svg>
      <div class="item-meta" style="margin-top:0.35rem;">
        <span style="color:var(--accent);">● Energia Mental</span> &nbsp;&nbsp;
        <span style="color:var(--danger);">● Carga Sensorial</span>
      </div>
    `;

    // Médias OE
    const totals = { intellectual: 0, imaginative: 0, emotional: 0, sensory: 0, psychomotor: 0 };
    recent.forEach((e) => {
      Object.keys(totals).forEach((k) => {
        totals[k] += Number(e.oe?.[k] || 0);
      });
    });

    oeBox.innerHTML = Object.entries(totals).map(([k, sum]) => {
      const avg = sum / recent.length;
      const pct = Math.round((avg / 3) * 100);
      return `
        <div class="oe-bar-row">
          <span>${OE_LABELS[k]}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          <span>${avg.toFixed(1)}/3</span>
        </div>
      `;
    }).join('');

    // Insights simples baseados nos registros
    const avgEnergy = recent.reduce((a, b) => a + b.energy, 0) / recent.length;
    const avgSensory = recent.reduce((a, b) => a + b.sensoryLoad, 0) / recent.length;
    const avgMasking = recent.reduce((a, b) => a + b.masking, 0) / recent.length;

    const notes = [];
    if (avgSensory >= 3.5) notes.push('⚡ Sua carga sensorial média está alta. Considere mais pausas sem tela e redução de ruído.');
    if (avgMasking >= 2) notes.push('🎭 Custo de masking elevado nos últimos registros — reserve tempo de autenticidade sem demanda social.');
    if (avgEnergy <= 2.3) notes.push('🔋 Energia mental baixa: priorize descanso real em vez de forçar produtividade.');
    if (!notes.length) notes.push('🌿 Seus indicadores médios estão relativamente equilibrados no recorte recente.');

    insightsBox.innerHTML = notes.map((n) => `<div class="entry-item">${escapeHTML(n)}</div>`).join('');
  }

  // Aba 5: Configurações & Exportação
  function applySettings() {
    const html = document.documentElement;
    html.setAttribute('data-theme', state.settings.theme);
    html.setAttribute('data-font', state.settings.fontSize);
    html.setAttribute('data-reduced-motion', String(state.settings.reducedMotion));

    document.getElementById('set-theme').value = state.settings.theme;
    document.getElementById('set-font').value = state.settings.fontSize;
    document.getElementById('set-reduced-motion').checked = state.settings.reducedMotion;
    document.getElementById('timer-reminder').value = String(state.settings.reminderMin);
    document.getElementById('timer-break').value = String(state.settings.breakMin);
  }

  function bindSettings() {
    document.getElementById('set-theme').addEventListener('change', (e) => {
      state.settings.theme = e.target.value;
      saveState();
      applySettings();
    });

    document.getElementById('set-font').addEventListener('change', (e) => {
      state.settings.fontSize = e.target.value;
      saveState();
      applySettings();
    });

    document.getElementById('set-reduced-motion').addEventListener('change', (e) => {
      state.settings.reducedMotion = e.target.checked;
      saveState();
      applySettings();
    });

    document.getElementById('btn-export-pdf').addEventListener('click', exportPDF);

    document.getElementById('btn-export-json').addEventListener('click', () => {
      downloadFile(`nucleo-ahsd-backup-${dateStamp()}.json`, JSON.stringify(state, null, 2), 'application/json');
    });

    document.getElementById('btn-export-md').addEventListener('click', () => {
      const lines = ['# Relatório Núcleo AH/SD\n', `Gerado em: ${new Date().toLocaleString('pt-BR')}\n\n## Registros\n`];
      sortedNewest(state.entries).forEach((e) => {
        lines.push(`### ${formatDateBR(e.createdAt)} — ${e.stateTag}`);
        lines.push(`- Energia: ${e.energy}/5 | Sensorial: ${e.sensoryLoad}/5 | Social: ${e.socialBattery}/5 | Masking: ${e.masking}/3`);
        if (e.notes) lines.push(`\n${e.notes}\n`);
      });
      downloadFile(`relatorio-terapia-ahsd-${dateStamp()}.md`, lines.join('\n'), 'text/markdown');
    });

    document.getElementById('input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const imported = JSON.parse(text);
        if (!imported || !Array.isArray(imported.entries) || !Array.isArray(imported.ideas)) {
          throw new Error('Formato inválido');
        }
        stopTimerForDataChange();
        state = normalizeState(imported);
        saveState();
        applySettings();
        resetCheckinForm();
        resetIdeaForm();
        resetCycle();
        renderEntries();
        renderIdeas();
        renderTimerLog();
        renderPatterns();
        showToast('Backup restaurado com sucesso.');
      } catch {
        showToast('Arquivo JSON inválido.');
      }
      e.target.value = '';
    });

    document.getElementById('btn-wipe-data').addEventListener('click', () => {
      if (confirm('Tem certeza que deseja apagar todos os registros e ideias deste dispositivo?')) {
        stopTimerForDataChange();
        state = structuredClone(defaultState);
        saveState();
        applySettings();
        resetCheckinForm();
        resetIdeaForm();
        resetCycle();
        renderEntries();
        renderIdeas();
        renderTimerLog();
        renderPatterns();
        showToast('Dados locais apagados.');
      }
    });
  }

  function dateStamp() {
    return toDayKey(new Date());
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPDF() {
    const rows = sortedNewest(state.entries).map((e) => `
      <article>
        <h3>${escapeHTML(formatDateBR(e.createdAt))} — ${escapeHTML(e.stateTag)}</h3>
        <p class="meta">Energia: ${e.energy}/5 • Sensorial: ${e.sensoryLoad}/5 • Social: ${e.socialBattery}/5 • Masking: ${e.masking}/3</p>
        ${e.notes ? `<p class="notes">${escapeHTML(e.notes)}</p>` : ''}
      </article>
    `).join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório Núcleo AH/SD</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #1a1a1a; margin: 2rem; font-size: 11pt; line-height: 1.5; }
    h1 { font-size: 18pt; margin-bottom: 0.25rem; }
    h3 { font-size: 11pt; margin-bottom: 0.15rem; }
    .meta { font-size: 9pt; color: #555; }
    .notes { white-space: pre-wrap; margin-top: 0.3rem; }
    article { border-bottom: 1px solid #ccc; padding: 0.6rem 0; page-break-inside: avoid; }
  </style>
</head>
<body>
  <h1>Relatório Núcleo AH/SD</h1>
  <p class="meta">Gerado em: ${escapeHTML(new Date().toLocaleString('pt-BR'))}</p>
  ${rows || '<p>Nenhum registro.</p>'}
</body>
</html>`;

    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed; right:0; bottom:0; width:0; height:0; border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    doc.open();
    doc.write(html);
    doc.close();
    const win = frame.contentWindow;
    win.addEventListener('afterprint', () => frame.remove());
    win.focus();
    win.print();
  }

  // PWA Service Worker & Instalação
  function bindPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const installBtn = document.getElementById('btn-install');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
