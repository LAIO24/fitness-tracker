(function (root) {
  'use strict';

  const Constants =
    (root.IronCycle && root.IronCycle.Constants) ||
    (typeof require !== 'undefined' ? require('./constants.js') : null);
  const CycleEngine =
    (root.IronCycle && root.IronCycle.CycleEngine) ||
    (typeof require !== 'undefined' ? require('./cycleEngine.js') : null);

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState(todayStr) {
    return {
      version: Constants.BACKUP_VERSION,
      settings: cloneDeep(Constants.DEFAULT_SETTINGS),
      cycle: CycleEngine.createInitialCycle(todayStr),
      exercises: cloneDeep(Constants.INITIAL_EXERCISES),
      logs: [],
      activeDraft: null
    };
  }

  function normalizeState(raw, todayStr) {
    const base = createDefaultState(todayStr);
    if (!raw || typeof raw !== 'object') return base;

    if (raw.settings && typeof raw.settings === 'object') {
      const rawVol = Number(raw.settings.soundVolume);
      base.settings = {
        defaultRestSeconds: Math.min(600, Math.max(10, Number(raw.settings.defaultRestSeconds) || 60)),
        soundEnabled: raw.settings.soundEnabled !== false,
        soundVolume: Number.isFinite(rawVol) && rawVol > 0
          ? Math.min(1, Math.max(0.1, Math.round(rawVol * 100) / 100))
          : 0.9,
        countdownBeepEnabled: raw.settings.countdownBeepEnabled !== false,
        notificationsEnabled: raw.settings.notificationsEnabled !== false,
        vibrateEnabled: raw.settings.vibrateEnabled !== false,
        autoWakeLockDuringWorkout: raw.settings.autoWakeLockDuringWorkout !== false
      };
    }

    if (raw.cycle && typeof raw.cycle === 'object') {
      const idx = Number(raw.cycle.currentSlotIndex);
      base.cycle = CycleEngine.syncCycleForDate(
        {
          currentSlotIndex: Number.isInteger(idx) && idx >= 0 && idx < 6 ? idx : 0,
          cycleNumber: Math.max(1, Number(raw.cycle.cycleNumber) || 1),
          slotScheduledDate:
            typeof raw.cycle.slotScheduledDate === 'string'
              ? raw.cycle.slotScheduledDate
              : CycleEngine.formatDateLocal(),
          completedToday: raw.cycle.completedToday || null,
          postponedDate: raw.cycle.postponedDate || null
        },
        todayStr
      );
    }

    const defaultById = new Map(base.exercises.map((d) => [d.id, d]));

    if (Array.isArray(raw.exercises) && raw.exercises.length > 0) {
      base.exercises = raw.exercises
        .filter((e) => e && typeof e === 'object' && e.id && e.dayId && e.name)
        .map((e) => {
          const def = defaultById.get(String(e.id));
          const venue = Constants.VENUES.includes(e.venue) ? e.venue : '啞鈴';
          // Backfill venue variants & diagramType from defaults for older saved states
          const variants = e.variants || (def ? cloneDeep(def.variants) : null);
          const activeVariant = variants && variants[venue] ? variants[venue] : null;
          return {
            id: String(e.id),
            code: String(e.code || (def ? def.code : '')),
            dayId: String(e.dayId),
            targetMuscle: String(e.targetMuscle || (def ? def.targetMuscle : '')),
            name: String(e.name),
            venue,
            equipmentLabel: String(e.equipmentLabel || (activeVariant ? activeVariant.equipmentLabel : venue)),
            defaultWeight: Math.max(0, Number(e.defaultWeight) || 0),
            defaultSets: Math.max(1, Number(e.defaultSets) || 4),
            defaultReps: Math.max(1, Number(e.defaultReps) || 10),
            restSeconds: Number.isFinite(Number(e.restSeconds)) && Number(e.restSeconds) > 0
              ? Math.min(600, Math.max(5, Math.round(Number(e.restSeconds))))
              : 60,
            metricUnit: e.metricUnit === 'seconds' ? 'seconds' : 'reps',
            diagramType: e.diagramType || (activeVariant ? activeVariant.diagramType : def ? def.diagramType : 'bench_press'),
            variants,
            progression: e.progression || (activeVariant ? activeVariant.progression : def ? def.progression : null),
            imageUrl: typeof e.imageUrl === 'string' ? e.imageUrl : '',
            youtubeUrl: typeof e.youtubeUrl === 'string' ? e.youtubeUrl : '',
            cues: typeof e.cues === 'string' ? e.cues : (def ? def.cues : ''),
            isCustom: Boolean(e.isCustom)
          };
        });
    }

    if (Array.isArray(raw.logs)) {
      base.logs = raw.logs.filter((l) => l && typeof l === 'object' && l.id && l.date && Array.isArray(l.exercises));
    }

    if (raw.activeDraft && typeof raw.activeDraft === 'object' && raw.activeDraft.dayId) {
      base.activeDraft = raw.activeDraft;
    }

    return base;
  }

  function loadState(todayStr) {
    if (typeof localStorage === 'undefined') {
      return createDefaultState(todayStr);
    }
    try {
      const raw = localStorage.getItem(Constants.STORAGE_KEY);
      if (!raw) return createDefaultState(todayStr);
      return normalizeState(JSON.parse(raw), todayStr);
    } catch {
      return createDefaultState(todayStr);
    }
  }

  function saveState(state) {
    if (typeof localStorage === 'undefined') return false;
    try {
      localStorage.setItem(Constants.STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  function exportBackupJson(state) {
    const payload = {
      app: 'IronCycle',
      backupVersion: Constants.BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      data: state
    };
    return JSON.stringify(payload, null, 2);
  }

  function parseAndValidateBackup(jsonString, todayStr) {
    if (typeof jsonString !== 'string' || !jsonString.trim()) {
      return { ok: false, error: '匯入內容不可為空' };
    }
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      return { ok: false, error: 'JSON 格式錯誤，無法解析檔案' };
    }

    const candidate = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!candidate || typeof candidate !== 'object') {
      return { ok: false, error: '備份檔結構不完整' };
    }
    if (!Array.isArray(candidate.exercises) || !Array.isArray(candidate.logs) || !candidate.cycle) {
      return { ok: false, error: '備份檔缺少必要欄位（exercises / logs / cycle）' };
    }

    const normalized = normalizeState(candidate, todayStr);
    return {
      ok: true,
      state: normalized,
      summary: {
        exercisesCount: normalized.exercises.length,
        logsCount: normalized.logs.length,
        cycleNumber: normalized.cycle.cycleNumber
      }
    };
  }

  const Storage = {
    createDefaultState,
    normalizeState,
    loadState,
    saveState,
    exportBackupJson,
    parseAndValidateBackup
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.Storage = Storage;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Storage;
  }
})(typeof window !== 'undefined' ? window : globalThis);
