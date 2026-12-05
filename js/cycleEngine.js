(function (root) {
  'use strict';

  const Constants =
    (root.IronCycle && root.IronCycle.Constants) ||
    (typeof require !== 'undefined' ? require('./constants.js') : null);

  const SLOTS = Constants.CYCLE_SLOTS;

  function formatDateLocal(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return formatDateLocal(dt);
  }

  function createInitialCycle(todayStr) {
    const today = todayStr || formatDateLocal();
    return {
      currentSlotIndex: 0,
      cycleNumber: 1,
      slotScheduledDate: today,
      completedToday: null,
      postponedDate: null
    };
  }

  function cloneCycle(cycle) {
    return {
      currentSlotIndex: Number(cycle.currentSlotIndex) || 0,
      cycleNumber: Math.max(1, Number(cycle.cycleNumber) || 1),
      slotScheduledDate: cycle.slotScheduledDate || formatDateLocal(),
      completedToday: cycle.completedToday ? { ...cycle.completedToday } : null,
      postponedDate: cycle.postponedDate || null
    };
  }

  function advanceOneSlot(cycle) {
    const next = cloneCycle(cycle);
    const nextIdx = (next.currentSlotIndex + 1) % SLOTS.length;
    if (nextIdx === 0) {
      next.cycleNumber += 1;
    }
    next.currentSlotIndex = nextIdx;
    return next;
  }

  function syncCycleForDate(cycle, todayStr) {
    const today = todayStr || formatDateLocal();
    let next = cloneCycle(cycle);

    if (next.completedToday && next.completedToday.date !== today) {
      next.completedToday = null;
    }
    if (next.postponedDate && next.postponedDate !== today) {
      next.postponedDate = null;
    }

    const slot = SLOTS[next.currentSlotIndex];
    // If a rest day was scheduled before today and has elapsed, advance to the next slot for today
    if (slot && slot.type === 'rest' && next.slotScheduledDate < today) {
      next = advanceOneSlot(next);
      next.slotScheduledDate = today;
    }

    return next;
  }

  function completeWorkoutSlot(cycle, todayStr, logId) {
    const today = todayStr || formatDateLocal();
    const curSlot = SLOTS[cycle.currentSlotIndex];
    let next = advanceOneSlot(cycle);
    next.completedToday = {
      date: today,
      slotIndex: cycle.currentSlotIndex,
      dayId: curSlot.dayId,
      logId: logId || null
    };
    next.postponedDate = null;
    next.slotScheduledDate = addDays(today, 1);
    return next;
  }

  function postponeTodayToRest(cycle, todayStr) {
    const today = todayStr || formatDateLocal();
    const next = cloneCycle(cycle);
    next.postponedDate = today;
    return next;
  }

  function cancelPostpone(cycle) {
    const next = cloneCycle(cycle);
    next.postponedDate = null;
    return next;
  }

  function trainNextEarly(cycle, todayStr) {
    const today = todayStr || formatDateLocal();
    let next = cloneCycle(cycle);
    const wasCompletedToday = Boolean(next.completedToday && next.completedToday.date === today);

    next.completedToday = null;
    next.postponedDate = null;

    if (wasCompletedToday) {
      // currentSlotIndex already points to the next scheduled slot
      if (SLOTS[next.currentSlotIndex].type === 'rest') {
        next = advanceOneSlot(next);
      }
      next.slotScheduledDate = today;
      return next;
    }

    const curSlot = SLOTS[next.currentSlotIndex];
    if (curSlot.type === 'rest') {
      next = advanceOneSlot(next);
      next.slotScheduledDate = today;
      return next;
    }

    // Current slot is a workout not yet done today: jump to the next workout slot
    do {
      next = advanceOneSlot(next);
    } while (SLOTS[next.currentSlotIndex].type !== 'workout');
    next.slotScheduledDate = today;
    return next;
  }

  function getTodayViewModel(cycle, todayStr) {
    const today = todayStr || formatDateLocal();
    const synced = syncCycleForDate(cycle, today);
    const slot = SLOTS[synced.currentSlotIndex];
    const isCompletedToday = Boolean(synced.completedToday && synced.completedToday.date === today);
    const isPostponedToday = synced.postponedDate === today;

    let status = 'workout';
    if (isCompletedToday) {
      status = 'completed_today';
    } else if (isPostponedToday) {
      status = 'postponed_rest';
    } else if (slot.type === 'rest') {
      status = 'scheduled_rest';
    }

    const nextSlotIdx = (synced.currentSlotIndex + 1) % SLOTS.length;
    let nextWorkoutIdx = synced.currentSlotIndex;
    if (status === 'workout') {
      do {
        nextWorkoutIdx = (nextWorkoutIdx + 1) % SLOTS.length;
      } while (SLOTS[nextWorkoutIdx].type !== 'workout');
    } else {
      while (SLOTS[nextWorkoutIdx].type !== 'workout') {
        nextWorkoutIdx = (nextWorkoutIdx + 1) % SLOTS.length;
      }
    }

    return {
      cycle: synced,
      status,
      currentSlot: slot,
      nextSlot: SLOTS[nextSlotIdx],
      nextWorkoutSlot: SLOTS[nextWorkoutIdx],
      completedDaySlot: synced.completedToday ? SLOTS[synced.completedToday.slotIndex] : null
    };
  }

  const CycleEngine = {
    SLOTS,
    formatDateLocal,
    addDays,
    createInitialCycle,
    syncCycleForDate,
    completeWorkoutSlot,
    postponeTodayToRest,
    cancelPostpone,
    trainNextEarly,
    getTodayViewModel
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.CycleEngine = CycleEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CycleEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
