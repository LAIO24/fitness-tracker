(function (root) {
  'use strict';

  const Constants =
    (root.IronCycle && root.IronCycle.Constants) ||
    (typeof require !== 'undefined' ? require('./constants.js') : null);
  const CycleEngine =
    (root.IronCycle && root.IronCycle.CycleEngine) ||
    (typeof require !== 'undefined' ? require('./cycleEngine.js') : null);
  const AnalyticsEngine =
    (root.IronCycle && root.IronCycle.AnalyticsEngine) ||
    (typeof require !== 'undefined' ? require('./analyticsEngine.js') : null);
  const Storage =
    (root.IronCycle && root.IronCycle.Storage) ||
    (typeof require !== 'undefined' ? require('./storage.js') : null);

  function syncDraftEntryWithExercise(entry, ex) {
    const targetWeight = Math.max(0, Number(ex.defaultWeight) || 0);
    const targetSets = Math.max(1, Math.round(Number(ex.defaultSets) || 4));
    const targetReps = Math.max(1, Math.round(Number(ex.defaultReps) || 10));

    entry.venue = ex.venue || entry.venue || '啞鈴';
    if (!Array.isArray(entry.sets)) {
      entry.sets = [];
    }

    let updatedUncompleted = 0;
    let preservedCompleted = 0;
    let added = 0;
    let removed = 0;

    for (const set of entry.sets) {
      if (set && set.completed) {
        preservedCompleted += 1;
      } else if (set) {
        set.weight = targetWeight;
        set.reps = targetReps;
        updatedUncompleted += 1;
      }
    }

    while (entry.sets.length < targetSets) {
      entry.sets.push({
        weight: targetWeight,
        reps: targetReps,
        rpe: 'just_right',
        completed: false
      });
      added += 1;
    }

    for (let i = entry.sets.length - 1; i >= 0 && entry.sets.length > targetSets; i -= 1) {
      if (!entry.sets[i] || !entry.sets[i].completed) {
        entry.sets.splice(i, 1);
        removed += 1;
      }
    }

    return { updatedUncompleted, added, removed, preservedCompleted };
  }

  function createStore() {
    let state = Storage.loadState(CycleEngine.formatDateLocal());
    const listeners = new Set();

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function persistAndNotify(silent) {
      Storage.saveState(state);
      if (!silent) {
        listeners.forEach((fn) => fn(state));
      }
    }

    function getState() {
      return state;
    }

    function ensureTodaySync() {
      const today = CycleEngine.formatDateLocal();
      const synced = CycleEngine.syncCycleForDate(state.cycle, today);
      if (JSON.stringify(synced) !== JSON.stringify(state.cycle)) {
        state.cycle = synced;
        Storage.saveState(state);
      }
    }

    function getOrCreateDraftForDay(dayId) {
      ensureTodaySync();
      const today = CycleEngine.formatDateLocal();
      if (state.activeDraft && state.activeDraft.dayId === dayId && state.activeDraft.date === today) {
        // Ensure any newly added exercises for this day are included in the draft
        const dayExercises = state.exercises.filter((e) => e.dayId === dayId);
        const existingIds = new Set(state.activeDraft.exercises.map((e) => e.exerciseId));
        let updated = false;
        for (const ex of dayExercises) {
          if (!existingIds.has(ex.id)) {
            state.activeDraft.exercises.push({
              exerciseId: ex.id,
              venue: ex.venue,
              sets: AnalyticsEngine.getLastExerciseTemplate(state.logs, ex, ex.venue)
            });
            updated = true;
          }
        }
        if (updated) Storage.saveState(state);
        return state.activeDraft;
      }

      const dayExercises = state.exercises.filter((e) => e.dayId === dayId);
      state.activeDraft = {
        date: today,
        dayId,
        startedAt: new Date().toISOString(),
        exercises: dayExercises.map((ex) => ({
          exerciseId: ex.id,
          venue: ex.venue,
          sets: AnalyticsEngine.getLastExerciseTemplate(state.logs, ex, ex.venue)
        }))
      };
      Storage.saveState(state);
      return state.activeDraft;
    }

    function updateSetField(exerciseId, setIndex, field, value, silent) {
      if (!state.activeDraft) return;
      const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
      if (!entry || !entry.sets[setIndex]) return;
      entry.sets[setIndex][field] = value;
      persistAndNotify(Boolean(silent));
    }

    function toggleSetCompleted(exerciseId, setIndex) {
      if (!state.activeDraft) return false;
      const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
      if (!entry || !entry.sets[setIndex]) return false;
      const nextVal = !entry.sets[setIndex].completed;
      entry.sets[setIndex].completed = nextVal;
      persistAndNotify(false);
      return nextVal;
    }

    function addSetToDraft(exerciseId) {
      if (!state.activeDraft) return;
      const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
      if (!entry) return;
      const last = entry.sets[entry.sets.length - 1] || { weight: 10, reps: 10, rpe: 'just_right' };
      entry.sets.push({
        weight: Number(last.weight) || 0,
        reps: Number(last.reps) || 10,
        rpe: last.rpe || 'just_right',
        completed: false
      });
      persistAndNotify(false);
    }

    function removeSetFromDraft(exerciseId, setIndex) {
      if (!state.activeDraft) return;
      const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
      if (!entry || entry.sets.length <= 1) return;
      entry.sets.splice(setIndex, 1);
      persistAndNotify(false);
    }

    function switchExerciseVenue(exerciseId, newVenue) {
      if (!Constants.VENUES.includes(newVenue)) return;
      const ex = state.exercises.find((e) => e.id === exerciseId);
      if (ex) {
        ex.venue = newVenue;
        if (ex.variants && ex.variants[newVenue]) {
          const v = ex.variants[newVenue];
          ex.name = v.name;
          ex.equipmentLabel = v.equipmentLabel;
          ex.defaultWeight = v.defaultWeight;
          ex.defaultSets = v.defaultSets || 4;
          ex.defaultReps = v.defaultReps || 10;
          ex.diagramType = v.diagramType || ex.diagramType;
          ex.cues = v.cues || ex.cues;
          ex.progression = v.progression || null;
        }
      }
      if (state.activeDraft) {
        const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
        if (entry) {
          entry.venue = newVenue;
          // Auto-load last template for that venue if no sets completed yet in current draft
          const anyCompleted = entry.sets.some((s) => s.completed);
          if (!anyCompleted && ex) {
            entry.sets = AnalyticsEngine.getLastExerciseTemplate(state.logs, ex, newVenue);
          }
        }
      }
      persistAndNotify(false);
    }

    function applyProgressionExercise(exerciseId) {
      const ex = state.exercises.find((e) => e.id === exerciseId);
      if (!ex || !ex.progression) return false;
      ex.name = ex.progression.name;
      if (ex.progression.cues) ex.cues = ex.progression.cues;
      if (ex.variants && ex.variants[ex.venue]) {
        ex.variants[ex.venue].name = ex.progression.name;
        if (ex.progression.cues) ex.variants[ex.venue].cues = ex.progression.cues;
      }
      persistAndNotify(false);
      return true;
    }

    function completeActiveWorkout() {
      if (!state.activeDraft) return null;
      const today = CycleEngine.formatDateLocal();
      const draft = state.activeDraft;
      const logId = `log-${Date.now()}`;

      let totalVolume = 0;
      const prSummary = [];

      const loggedExercises = draft.exercises.map((entry) => {
        const ex = state.exercises.find((e) => e.id === entry.exerciseId);
        const evalRes = AnalyticsEngine.evaluatePR(state.logs, entry.exerciseId, entry.sets);
        totalVolume += evalRes.metrics.volume;
        if (evalRes.isWeightPR || evalRes.isVolumePR) {
          prSummary.push({
            exerciseId: entry.exerciseId,
            name: ex ? ex.name : entry.exerciseId,
            isWeightPR: evalRes.isWeightPR,
            isVolumePR: evalRes.isVolumePR,
            maxWeight: evalRes.metrics.maxWeight,
            volume: evalRes.metrics.volume
          });
        }
        return {
          exerciseId: entry.exerciseId,
          name: ex ? ex.name : entry.exerciseId,
          venue: entry.venue,
          sets: entry.sets.map((s) => ({
            weight: Math.max(0, Number(s.weight) || 0),
            reps: Math.max(0, Number(s.reps) || 0),
            rpe: s.rpe || 'just_right',
            completed: Boolean(s.completed)
          })),
          volume: evalRes.metrics.volume,
          maxWeight: evalRes.metrics.maxWeight,
          completedSets: evalRes.metrics.completedSets,
          overallRpe: evalRes.metrics.overallRpe,
          isWeightPR: evalRes.isWeightPR,
          isVolumePR: evalRes.isVolumePR
        };
      });

      const logRecord = {
        id: logId,
        date: today,
        completedAt: new Date().toISOString(),
        dayId: draft.dayId,
        cycleNumber: state.cycle.cycleNumber,
        totalVolume: Math.round(totalVolume * 10) / 10,
        exercises: loggedExercises
      };

      state.logs.push(logRecord);
      state.cycle = CycleEngine.completeWorkoutSlot(state.cycle, today, logId);
      state.activeDraft = null;
      persistAndNotify(false);

      return { logRecord, prSummary };
    }

    function createBackfillDraftForDay(date, dayId) {
      const dayExercises = state.exercises.filter((e) => e.dayId === dayId);
      return {
        date,
        dayId,
        exercises: dayExercises.map((ex) => ({
          exerciseId: ex.id,
          venue: ex.venue,
          sets: AnalyticsEngine.getLastExerciseTemplate(state.logs, ex, ex.venue)
        }))
      };
    }

    function getLogsByDate(date) {
      return (state.logs || []).filter((l) => l.date === date);
    }

    function findBackfillConflicts(date, exerciseIds) {
      const idSet = new Set(exerciseIds || []);
      const conflicts = [];
      for (const log of state.logs || []) {
        if (log.date !== date) continue;
        for (const entry of log.exercises || []) {
          if (idSet.has(entry.exerciseId)) {
            const ex = state.exercises.find((e) => e.id === entry.exerciseId);
            conflicts.push({
              logId: log.id,
              dayId: log.dayId,
              exerciseId: entry.exerciseId,
              exerciseName: entry.name || (ex ? ex.name : entry.exerciseId),
              isBackfilled: Boolean(log.isBackfilled),
              existingSetsCount: (entry.sets || []).filter((s) => s && s.completed).length,
              existingVolume: Number(entry.volume) || 0
            });
          }
        }
      }
      return conflicts;
    }

    function buildLoggedExerciseEntry(entry) {
      const ex = state.exercises.find((e) => e.id === entry.exerciseId);
      const normalizedSets = (entry.sets || []).map((s) => ({
        weight: Math.max(0, Number(s.weight) || 0),
        reps: Math.max(0, Number(s.reps) || 0),
        rpe: s.rpe || 'just_right',
        completed: Boolean(s.completed)
      }));
      const metrics = AnalyticsEngine.computeExerciseMetrics(normalizedSets);
      return {
        exerciseId: entry.exerciseId,
        name: ex ? ex.name : entry.name || entry.exerciseId,
        venue: entry.venue || (ex ? ex.venue : '啞鈴'),
        sets: normalizedSets,
        volume: metrics.volume,
        maxWeight: metrics.maxWeight,
        completedSets: metrics.completedSets,
        overallRpe: metrics.overallRpe,
        isWeightPR: false,
        isVolumePR: false
      };
    }

    function saveBackfillWorkout({ date, dayId, exercises, conflictMode = 'replace' }) {
      if (!date || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return null;
      }

      const validEntries = (exercises || [])
        .map(buildLoggedExerciseEntry)
        .filter((e) => e.completedSets > 0);
      if (validEntries.length === 0) {
        return null;
      }

      const resolvedDayId =
        dayId ||
        (state.exercises.find((e) => e.id === validEntries[0].exerciseId)?.dayId) ||
        'day1';

      let targetLog = null;

      if (conflictMode === 'replace') {
        const incomingIds = new Set(validEntries.map((e) => e.exerciseId));
        // Update existing entry in-place if found on same date, and remove duplicates across other logs on same date
        const updatedExerciseIds = new Set();
        for (const log of state.logs) {
          if (log.date !== date) continue;
          const nextExercises = [];
          for (const existing of log.exercises || []) {
            if (incomingIds.has(existing.exerciseId)) {
              if (!updatedExerciseIds.has(existing.exerciseId)) {
                const replacement = validEntries.find((v) => v.exerciseId === existing.exerciseId);
                if (replacement) {
                  nextExercises.push(replacement);
                  updatedExerciseIds.add(existing.exerciseId);
                  log.isBackfilled = true;
                  if (!targetLog) targetLog = log;
                }
              }
              // Skip duplicate occurrences on the same date
            } else {
              nextExercises.push(existing);
            }
          }
          log.exercises = nextExercises;
        }
        // Remove any logs on that date that became empty
        state.logs = state.logs.filter((l) => Array.isArray(l.exercises) && l.exercises.length > 0);

        const remainingEntries = validEntries.filter((v) => !updatedExerciseIds.has(v.exerciseId));
        if (remainingEntries.length > 0) {
          // If there's already a log on the same date & dayId, append non-conflicting exercises into it
          const sameDayLog = state.logs.find((l) => l.date === date && l.dayId === resolvedDayId);
          if (sameDayLog) {
            sameDayLog.exercises.push(...remainingEntries);
            sameDayLog.isBackfilled = true;
            if (!targetLog) targetLog = sameDayLog;
          } else {
            const newLog = {
              id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              date,
              completedAt: new Date().toISOString(),
              dayId: resolvedDayId,
              cycleNumber: state.cycle.cycleNumber,
              isBackfilled: true,
              totalVolume: 0,
              exercises: remainingEntries
            };
            state.logs.push(newLog);
            if (!targetLog) targetLog = newLog;
          }
        }
      } else {
        // 'append': always create a separate new log record
        const newLog = {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          date,
          completedAt: new Date().toISOString(),
          dayId: resolvedDayId,
          cycleNumber: state.cycle.cycleNumber,
          isBackfilled: true,
          totalVolume: 0,
          exercises: validEntries
        };
        state.logs.push(newLog);
        targetLog = newLog;
      }

      // Recalculate all logs chronologically so PR badges and totalVolume stay accurate
      // IMPORTANT: Do NOT modify state.cycle or state.activeDraft
      state.logs = AnalyticsEngine.recalculateAllLogs(state.logs);
      const savedLog = (targetLog && state.logs.find((l) => l.id === targetLog.id)) || targetLog;
      const prSummary = savedLog
        ? (savedLog.exercises || [])
            .filter((e) => e.isWeightPR || e.isVolumePR)
            .map((e) => ({
              exerciseId: e.exerciseId,
              name: e.name,
              isWeightPR: e.isWeightPR,
              isVolumePR: e.isVolumePR,
              maxWeight: e.maxWeight,
              volume: e.volume
            }))
        : [];

      persistAndNotify(false);
      return { logRecord: savedLog, prSummary, mode: conflictMode };
    }

    function deleteLog(logId) {
      const idx = state.logs.findIndex((l) => l.id === logId);
      if (idx === -1) return false;
      state.logs.splice(idx, 1);
      state.logs = AnalyticsEngine.recalculateAllLogs(state.logs);
      persistAndNotify(false);
      return true;
    }

    function postponeToday() {
      const today = CycleEngine.formatDateLocal();
      state.cycle = CycleEngine.postponeTodayToRest(state.cycle, today);
      persistAndNotify(false);
    }

    function undoPostpone() {
      state.cycle = CycleEngine.cancelPostpone(state.cycle);
      persistAndNotify(false);
    }

    function trainNextEarly() {
      const today = CycleEngine.formatDateLocal();
      state.cycle = CycleEngine.trainNextEarly(state.cycle, today);
      state.activeDraft = null;
      persistAndNotify(false);
    }

    function updateExercise(exerciseId, patch) {
      const ex = state.exercises.find((e) => e.id === exerciseId);
      if (!ex) return { updated: false, draftSynced: false };
      Object.assign(ex, patch);

      if (ex.variants && ex.variants[ex.venue]) {
        const variant = ex.variants[ex.venue];
        const variantKeys = ['name', 'equipmentLabel', 'defaultWeight', 'defaultSets', 'defaultReps', 'cues'];
        for (const key of variantKeys) {
          if (patch && key in patch) {
            variant[key] = patch[key];
          }
        }
      }

      const shouldSyncDraft =
        patch &&
        ('defaultWeight' in patch ||
          'defaultSets' in patch ||
          'defaultReps' in patch ||
          'venue' in patch ||
          'metricUnit' in patch);

      let draftSynced = false;
      if (shouldSyncDraft && state.activeDraft && Array.isArray(state.activeDraft.exercises)) {
        const entry = state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId);
        if (entry) {
          syncDraftEntryWithExercise(entry, ex);
          draftSynced = true;
        }
      }

      persistAndNotify(false);
      return { updated: true, draftSynced };
    }

    function syncExerciseInDraft(exerciseId) {
      const ex = state.exercises.find((e) => e.id === exerciseId);
      const entry =
        state.activeDraft && Array.isArray(state.activeDraft.exercises)
          ? state.activeDraft.exercises.find((e) => e.exerciseId === exerciseId)
          : null;
      if (!ex || !entry) return { synced: false };
      const stats = syncDraftEntryWithExercise(entry, ex);
      persistAndNotify(false);
      return { synced: true, ...stats };
    }

    function syncAllExercisesInDraft() {
      if (!state.activeDraft || !Array.isArray(state.activeDraft.exercises)) {
        return { syncedCount: 0, preservedCompleted: 0 };
      }
      let syncedCount = 0;
      let preservedCompleted = 0;
      for (const entry of state.activeDraft.exercises) {
        const ex = state.exercises.find((e) => e.id === entry.exerciseId);
        if (!ex) continue;
        const stats = syncDraftEntryWithExercise(entry, ex);
        syncedCount += 1;
        preservedCompleted += stats.preservedCompleted;
      }
      if (syncedCount > 0) {
        persistAndNotify(false);
      }
      return { syncedCount, preservedCompleted };
    }

    function addCustomExercise(payload) {
      const dayList = state.exercises.filter((e) => e.dayId === payload.dayId);
      const dayIndex = Constants.WORKOUT_DAYS.findIndex((d) => d.id === payload.dayId) + 1;
      const code = `${dayIndex}-${dayList.length + 1}`;
      const newEx = {
        id: `ex-custom-${Date.now()}`,
        code,
        dayId: payload.dayId,
        name: payload.name.trim(),
        venue: payload.venue || '啞鈴',
        equipmentLabel: payload.equipmentLabel || payload.venue || '自訂器材',
        defaultWeight: Math.max(0, Number(payload.defaultWeight) || 0),
        defaultSets: Math.max(1, Number(payload.defaultSets) || 4),
        defaultReps: Math.max(1, Number(payload.defaultReps) || 10),
        restSeconds: Number.isFinite(Number(payload.restSeconds)) && Number(payload.restSeconds) > 0
          ? Math.min(600, Math.max(5, Math.round(Number(payload.restSeconds))))
          : 60,
        metricUnit: payload.metricUnit === 'seconds' ? 'seconds' : 'reps',
        imageUrl: (payload.imageUrl || '').trim(),
        youtubeUrl: (payload.youtubeUrl || '').trim(),
        cues: (payload.cues || '').trim(),
        isCustom: true
      };
      state.exercises.push(newEx);

      // Also append to activeDraft if currently training this day
      if (state.activeDraft && state.activeDraft.dayId === newEx.dayId) {
        state.activeDraft.exercises.push({
          exerciseId: newEx.id,
          venue: newEx.venue,
          sets: AnalyticsEngine.getLastExerciseTemplate(state.logs, newEx, newEx.venue)
        });
      }

      persistAndNotify(false);
      return newEx;
    }

    function deleteExercise(exerciseId) {
      const idx = state.exercises.findIndex((e) => e.id === exerciseId && e.isCustom);
      if (idx === -1) return false;
      state.exercises.splice(idx, 1);
      if (state.activeDraft) {
        state.activeDraft.exercises = state.activeDraft.exercises.filter((e) => e.exerciseId !== exerciseId);
      }
      persistAndNotify(false);
      return true;
    }

    function updateSettings(patch, silent) {
      state.settings = { ...state.settings, ...patch };
      persistAndNotify(Boolean(silent));
    }

    function replaceState(newState) {
      state = newState;
      persistAndNotify(false);
    }

    function resetAllData() {
      state = Storage.createDefaultState(CycleEngine.formatDateLocal());
      persistAndNotify(false);
    }

    return {
      subscribe,
      getState,
      ensureTodaySync,
      getOrCreateDraftForDay,
      updateSetField,
      toggleSetCompleted,
      addSetToDraft,
      removeSetFromDraft,
      switchExerciseVenue,
      applyProgressionExercise,
      completeActiveWorkout,
      createBackfillDraftForDay,
      getLogsByDate,
      findBackfillConflicts,
      saveBackfillWorkout,
      deleteLog,
      postponeToday,
      undoPostpone,
      trainNextEarly,
      updateExercise,
      syncExerciseInDraft,
      syncAllExercisesInDraft,
      addCustomExercise,
      deleteExercise,
      updateSettings,
      replaceState,
      resetAllData
    };
  }

  const Store = { createStore, syncDraftEntryWithExercise };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.Store = Store;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Store;
  }
})(typeof window !== 'undefined' ? window : globalThis);
