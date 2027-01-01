(function (root) {
  'use strict';

  function computeExerciseMetrics(sets) {
    const completed = (sets || []).filter((s) => s && s.completed);
    let volume = 0;
    let maxWeight = 0;
    let totalReps = 0;
    let easyCount = 0;
    let justRightCount = 0;
    let failureCount = 0;

    for (const s of completed) {
      const w = Math.max(0, Number(s.weight) || 0);
      const r = Math.max(0, Number(s.reps) || 0);
      volume += w * r;
      totalReps += r;
      if (w > maxWeight) maxWeight = w;
      if (s.rpe === 'easy') easyCount += 1;
      else if (s.rpe === 'failure') failureCount += 1;
      else justRightCount += 1;
    }

    let overallRpe = 'just_right';
    if (completed.length > 0) {
      if (easyCount > justRightCount && failureCount === 0 && easyCount > 0) {
        overallRpe = 'easy';
      } else if (failureCount >= completed.length / 2) {
        overallRpe = 'failure';
      }
    }

    return {
      completedSets: completed.length,
      volume: Math.round(volume * 10) / 10,
      maxWeight,
      totalReps,
      overallRpe
    };
  }

  function compareLogsChronological(a, b) {
    const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateCmp !== 0) return dateCmp;
    const timeCmp = String(a.completedAt || a.date || '').localeCompare(String(b.completedAt || b.date || ''));
    if (timeCmp !== 0) return timeCmp;
    return String(a.id || '').localeCompare(String(b.id || ''));
  }

  function getExerciseHistory(logs, exerciseId) {
    const entries = [];
    const sortedLogs = [...(logs || [])].sort(compareLogsChronological);

    for (const log of sortedLogs) {
      const exEntry = (log.exercises || []).find((e) => e.exerciseId === exerciseId);
      if (!exEntry) continue;
      const metrics = computeExerciseMetrics(exEntry.sets);
      if (metrics.completedSets === 0) continue;
      entries.push({
        logId: log.id,
        date: log.date,
        completedAt: log.completedAt || log.date,
        isBackfilled: Boolean(log.isBackfilled),
        venue: exEntry.venue,
        sets: exEntry.sets,
        volume: exEntry.volume !== undefined ? exEntry.volume : metrics.volume,
        maxWeight: exEntry.maxWeight !== undefined ? exEntry.maxWeight : metrics.maxWeight,
        totalReps: metrics.totalReps,
        overallRpe: exEntry.overallRpe || metrics.overallRpe,
        isWeightPR: Boolean(exEntry.isWeightPR),
        isVolumePR: Boolean(exEntry.isVolumePR)
      });
    }
    return entries;
  }

  function getHistoricalBest(logs, exerciseId, excludeLogId) {
    const history = getExerciseHistory(logs, exerciseId).filter((h) => h.logId !== excludeLogId);
    let bestWeight = 0;
    let bestVolume = 0;
    for (const h of history) {
      if (h.maxWeight > bestWeight) bestWeight = h.maxWeight;
      if (h.volume > bestVolume) bestVolume = h.volume;
    }
    return { bestWeight, bestVolume, hasHistory: history.length > 0 };
  }

  function evaluatePR(logs, exerciseId, currentSets, excludeLogId) {
    const metrics = computeExerciseMetrics(currentSets);
    if (metrics.completedSets === 0) {
      return { isWeightPR: false, isVolumePR: false, metrics };
    }
    const { bestWeight, bestVolume, hasHistory } = getHistoricalBest(logs, exerciseId, excludeLogId);
    if (!hasHistory) {
      return { isWeightPR: false, isVolumePR: false, metrics };
    }
    const isWeightPR = metrics.maxWeight > 0 && metrics.maxWeight > bestWeight;
    const isVolumePR = metrics.volume > 0 && metrics.volume > bestVolume;
    return { isWeightPR, isVolumePR, metrics };
  }

  function shouldSuggestOverload(logs, exerciseId) {
    const history = getExerciseHistory(logs, exerciseId);
    if (history.length < 2) return false;
    const lastTwo = history.slice(-2);
    return lastTwo[0].overallRpe === 'easy' && lastTwo[1].overallRpe === 'easy';
  }

  function getLastExerciseTemplate(logs, exercise, preferredVenue) {
    const history = getExerciseHistory(logs, exercise.id);
    if (history.length > 0) {
      // Prefer same venue if available, otherwise latest record
      const matchingVenue = [...history].reverse().find((h) => h.venue === (preferredVenue || exercise.venue));
      const ref = matchingVenue || history[history.length - 1];
      const completedSets = (ref.sets || []).filter((s) => s && s.completed);
      if (completedSets.length > 0) {
        return completedSets.map((s) => ({
          weight: Number(s.weight) || 0,
          reps: Number(s.reps) || exercise.defaultReps || 10,
          rpe: 'just_right',
          completed: false
        }));
      }
    }

    const setsCount = exercise.defaultSets || 4;
    const defaultWeight =
      (preferredVenue || exercise.venue) === '徒手' ? 0 : Number(exercise.defaultWeight) || 0;
    const defaultReps = Number(exercise.defaultReps) || 10;
    return Array.from({ length: setsCount }, () => ({
      weight: defaultWeight,
      reps: defaultReps,
      rpe: 'just_right',
      completed: false
    }));
  }

  function parseYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{6,15}$/.test(seg) ? seg : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{6,15}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
        return /^[a-zA-Z0-9_-]{6,15}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  }

  function isValidHttpUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function recalculateAllLogs(logs) {
    const sorted = [...(logs || [])].sort(compareLogsChronological);
    const bestByExercise = new Map();

    for (const log of sorted) {
      let totalVolume = 0;
      const entries = Array.isArray(log.exercises) ? log.exercises : [];
      for (const entry of entries) {
        const metrics = computeExerciseMetrics(entry.sets);
        entry.volume = metrics.volume;
        entry.maxWeight = metrics.maxWeight;
        entry.completedSets = metrics.completedSets;
        entry.overallRpe = metrics.overallRpe;

        if (metrics.completedSets === 0) {
          entry.isWeightPR = false;
          entry.isVolumePR = false;
          continue;
        }

        const prev = bestByExercise.get(entry.exerciseId);
        if (!prev) {
          entry.isWeightPR = false;
          entry.isVolumePR = false;
          bestByExercise.set(entry.exerciseId, {
            bestWeight: metrics.maxWeight,
            bestVolume: metrics.volume
          });
        } else {
          entry.isWeightPR = metrics.maxWeight > 0 && metrics.maxWeight > prev.bestWeight;
          entry.isVolumePR = metrics.volume > 0 && metrics.volume > prev.bestVolume;
          prev.bestWeight = Math.max(prev.bestWeight, metrics.maxWeight);
          prev.bestVolume = Math.max(prev.bestVolume, metrics.volume);
        }

        totalVolume += metrics.volume;
      }
      log.totalVolume = Math.round(totalVolume * 10) / 10;
    }

    return sorted;
  }

  const AnalyticsEngine = {
    computeExerciseMetrics,
    compareLogsChronological,
    getExerciseHistory,
    getHistoricalBest,
    evaluatePR,
    recalculateAllLogs,
    shouldSuggestOverload,
    getLastExerciseTemplate,
    parseYouTubeId,
    isValidHttpUrl
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.AnalyticsEngine = AnalyticsEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AnalyticsEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
