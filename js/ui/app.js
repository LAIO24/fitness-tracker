(function (root) {
  'use strict';

  const CycleEngine = root.IronCycle.CycleEngine;
  const AnalyticsEngine = root.IronCycle.AnalyticsEngine;
  const WakeLock = root.IronCycle.WakeLock;
  const TimerAudio = root.IronCycle.TimerAudio;
  const Storage = root.IronCycle.Storage;
  const Store = root.IronCycle.Store;
  const { escapeHtml, SVG } = root.IronCycle.UI.Icons;
  const { renderTodayView, renderPlateBadge } = root.IronCycle.UI.TodayView;
  const { renderProgramsView } = root.IronCycle.UI.ProgramsView;
  const { renderAnalyticsView } = root.IronCycle.UI.AnalyticsView;
  const { renderSettingsView } = root.IronCycle.UI.SettingsView;
  const { renderModal } = root.IronCycle.UI.Modals;

  function boot() {
    const appEl = document.getElementById('app');
    const timerBarRoot = document.getElementById('timer-bar-root');
    const modalRoot = document.getElementById('modal-root');
    const toastRoot = document.getElementById('toast-root');

    const store = Store.createStore();
    const uiState = {
      activeTab: 'today',
      selectedDate: CycleEngine.formatDateLocal(),
      backfillDraft: null,
      programDayFilter: 'day1',
      chartExerciseId: null,
      chartMetric: 'maxWeight',
      chartPointIndex: null,
      modal: null
    };

    function getCurrentEditableDraft() {
      const today = CycleEngine.formatDateLocal();
      if (
        uiState.activeTab === 'today' &&
        uiState.selectedDate < today &&
        uiState.backfillDraft &&
        uiState.backfillDraft.date === uiState.selectedDate
      ) {
        return { isBackfill: true, draft: uiState.backfillDraft };
      }
      return { isBackfill: false, draft: store.getState().activeDraft };
    }

    function commitBackfillPayload(payload, clearBackfillDraft) {
      const exerciseIds = (payload.exercises || []).map((e) => e.exerciseId);
      const conflicts = store.findBackfillConflicts(payload.date, exerciseIds);
      if (conflicts.length > 0) {
        uiState.modal = {
          type: 'backfill-conflict',
          payload,
          conflicts,
          clearBackfillDraft: Boolean(clearBackfillDraft)
        };
        render();
        return;
      }
      const res = store.saveBackfillWorkout({ ...payload, conflictMode: 'replace' });
      if (clearBackfillDraft) {
        uiState.backfillDraft = null;
      }
      if (res) {
        uiState.modal = { type: 'workout-summary', result: res };
        render();
      }
    }

    function showToast(msg) {
      const el = document.createElement('div');
      el.className = 'toast';
      el.textContent = msg;
      toastRoot.appendChild(el);
      setTimeout(() => {
        el.remove();
      }, 2600);
    }

    let wakeLockState = { supported: false, desired: false, active: false };
    const wakeLock = WakeLock.createWakeLockController((nextWl) => {
      wakeLockState = nextWl;
      updateWakeLockPill();
    });
    wakeLockState = wakeLock.getState();

    const timer = TimerAudio.createRestTimerController({
      getSettings: () => store.getState().settings,
      onTick: (tState) => renderTimerBar(tState),
      onComplete: () => {
        showToast('組間休息結束，準備下一組！');
      }
    });

    function formatClock(seconds) {
      const s = Math.max(0, Number(seconds) || 0);
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    function renderTimerBar(tState) {
      if (!tState || !tState.visible) {
        timerBarRoot.innerHTML = '';
        return;
      }
      timerBarRoot.innerHTML = `
        <div class="timer-bar ${tState.finished ? 'is-done' : ''}">
          <div class="timer-left">
            <span class="timer-label">${tState.finished ? '休息完成！請開始下一組' : `組間休息倒數 · ${escapeHtml(tState.label)}`}</span>
            <span class="timer-clock tabular">${tState.finished ? '00:00' : formatClock(tState.remainingSeconds)}</span>
          </div>
          <div class="timer-controls">
            <button type="button" class="btn btn-secondary btn-sm" data-action="timer-adjust" data-delta="-15">-15s</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="timer-adjust" data-delta="15">+15s</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="timer-dismiss">${tState.finished ? '關閉' : '略過'}</button>
          </div>
        </div>
      `;
    }

    function updateWakeLockPill() {
      const btn = document.getElementById('wakelock-btn');
      if (!btn) return;
      btn.className = `wakelock-pill ${wakeLockState.active ? 'is-active' : ''} ${!wakeLockState.supported ? 'is-unsupported' : ''}`;
      const textEl = btn.querySelector('[data-wl-label]');
      if (textEl) {
        textEl.textContent = !wakeLockState.supported
          ? '不支援恆亮'
          : wakeLockState.active
            ? '恆亮 ON'
            : '恆亮 OFF';
      }
    }

    function syncAutoWakeLock() {
      const state = store.getState();
      const vm = CycleEngine.getTodayViewModel(state.cycle, CycleEngine.formatDateLocal());
      const shouldLock =
        state.settings.autoWakeLockDuringWorkout &&
        uiState.activeTab === 'today' &&
        vm.status === 'workout';
      if (shouldLock && wakeLockState.supported && !wakeLockState.desired) {
        wakeLock.request();
      }
    }

    function render() {
      let bodyHtml = '';
      if (uiState.activeTab === 'today') {
        bodyHtml = renderTodayView(store, uiState);
      } else if (uiState.activeTab === 'programs') {
        bodyHtml = renderProgramsView(store, uiState);
      } else if (uiState.activeTab === 'analytics') {
        bodyHtml = renderAnalyticsView(store, uiState);
      } else {
        bodyHtml = renderSettingsView(store, wakeLockState);
      }

      const wlLabel = !wakeLockState.supported
        ? '不支援恆亮'
        : wakeLockState.active
          ? '恆亮 ON'
          : '恆亮 OFF';

      appEl.innerHTML = `
        <header class="top-header">
          <div class="brand-wrap">
            <div class="brand-logo">${SVG.dumbbell}</div>
            <div>
              <div class="brand-title">鐵紀律</div>
              <div class="brand-sub">做 2 休 1 成長型健身紀錄</div>
            </div>
          </div>
          <button type="button" id="wakelock-btn"
            class="wakelock-pill ${wakeLockState.active ? 'is-active' : ''} ${!wakeLockState.supported ? 'is-unsupported' : ''}"
            data-action="toggle-wakelock"
            aria-label="切換螢幕恆亮">
            ${SVG.sun}
            <span data-wl-label>${wlLabel}</span>
          </button>
        </header>

        <main class="main-content">${bodyHtml}</main>

        <nav class="bottom-nav" aria-label="主導覽列">
          <div class="bottom-nav-inner">
            <button type="button" class="nav-item ${uiState.activeTab === 'today' ? 'is-active' : ''}" data-action="goto-tab" data-tab="today">
              ${SVG.dumbbell}<span>今日課表</span>
            </button>
            <button type="button" class="nav-item ${uiState.activeTab === 'programs' ? 'is-active' : ''}" data-action="goto-tab" data-tab="programs">
              ${SVG.calendar}<span>課表總覽</span>
            </button>
            <button type="button" class="nav-item ${uiState.activeTab === 'analytics' ? 'is-active' : ''}" data-action="goto-tab" data-tab="analytics">
              ${SVG.chart}<span>成長數據</span>
            </button>
            <button type="button" class="nav-item ${uiState.activeTab === 'settings' ? 'is-active' : ''}" data-action="goto-tab" data-tab="settings">
              ${SVG.settings}<span>設定</span>
            </button>
          </div>
        </nav>
      `;

      modalRoot.innerHTML = renderModal(uiState.modal, store);
      renderTimerBar(timer.getState());
      syncAutoWakeLock();
    }

    function updateDraftLiveDisplay(exerciseId, weightForPlate) {
      const state = store.getState();
      const { draft } = getCurrentEditableDraft();
      if (!draft) return;
      const entry = draft.exercises.find((e) => e.exerciseId === exerciseId);
      if (entry) {
        const plateContainer = appEl.querySelector(`[data-plate-container="${CSS.escape(exerciseId)}"]`);
        if (plateContainer && weightForPlate !== undefined) {
          plateContainer.innerHTML = renderPlateBadge(entry.venue, weightForPlate);
        }
        const evalRes = AnalyticsEngine.evaluatePR(state.logs, exerciseId, entry.sets);
        const completedCount = entry.sets.filter((s) => s.completed).length;
        const summaryEl = appEl.querySelector(`[data-exercise-summary="${CSS.escape(exerciseId)}"]`);
        if (summaryEl) {
          summaryEl.innerHTML = `已完成 <strong style="color:var(--text)">${completedCount}/${entry.sets.length}</strong> 組 · 容量 <strong style="color:var(--volt)">${evalRes.metrics.volume}</strong> kg`;
        }
      }

      let totalSets = 0;
      let completedSets = 0;
      let totalVolume = 0;
      for (const e of draft.exercises) {
        totalSets += e.sets.length;
        completedSets += e.sets.filter((s) => s.completed).length;
        totalVolume += AnalyticsEngine.computeExerciseMetrics(e.sets).volume;
      }
      const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;
      const setsEl = appEl.querySelector('[data-session-sets]');
      const volEl = appEl.querySelector('[data-session-volume]');
      const progEl = appEl.querySelector('[data-session-progress]');
      if (setsEl) setsEl.textContent = `${completedSets}/${totalSets}`;
      if (volEl) volEl.textContent = String(Math.round(totalVolume * 10) / 10);
      if (progEl) progEl.style.width = `${pct}%`;
    }

    // Event delegation across document
    document.addEventListener('click', async (event) => {
      const target = event.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;

      if (action === 'close-modal-backdrop') {
        if (event.target === target) {
          uiState.modal = null;
          render();
        }
        return;
      }

      if (action === 'close-modal') {
        uiState.modal = null;
        render();
        return;
      }

      if (action === 'toggle-wakelock') {
        if (!wakeLockState.supported) {
          showToast('目前瀏覽器不支援螢幕恆亮 (Wake Lock API)');
          return;
        }
        const on = await wakeLock.toggle();
        showToast(on ? '已開啟螢幕恆亮' : '已關閉螢幕恆亮');
        return;
      }

      if (action === 'goto-tab') {
        uiState.activeTab = target.dataset.tab;
        render();
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      if (action === 'shift-view-date') {
        const today = CycleEngine.formatDateLocal();
        const delta = Number(target.dataset.delta) || 0;
        const nextDate = CycleEngine.addDays(uiState.selectedDate || today, delta);
        uiState.selectedDate = nextDate > today ? today : nextDate;
        uiState.backfillDraft = null;
        render();
        return;
      }

      if (action === 'reset-view-date') {
        uiState.selectedDate = CycleEngine.formatDateLocal();
        uiState.backfillDraft = null;
        render();
        return;
      }

      if (action === 'goto-date-view') {
        const date = target.dataset.date;
        if (date) {
          uiState.selectedDate = date;
          uiState.activeTab = 'today';
          uiState.backfillDraft = null;
          render();
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
        return;
      }

      if (action === 'load-backfill-template') {
        const date = target.dataset.date || uiState.selectedDate;
        const dayId = target.dataset.dayId || 'day1';
        uiState.backfillDraft = store.createBackfillDraftForDay(date, dayId);
        render();
        return;
      }

      if (action === 'cancel-backfill-draft') {
        uiState.backfillDraft = null;
        render();
        return;
      }

      if (action === 'open-backfill-modal') {
        const today = CycleEngine.formatDateLocal();
        uiState.modal = {
          type: 'backfill-form',
          mode: target.dataset.mode || 'single',
          date: target.dataset.date || CycleEngine.addDays(today, -1)
        };
        render();
        return;
      }

      if (action === 'switch-backfill-mode') {
        if (uiState.modal && uiState.modal.type === 'backfill-form') {
          uiState.modal.mode = target.dataset.mode === 'template' ? 'template' : 'single';
          render();
        }
        return;
      }

      if (action === 'finish-backfill') {
        const draft = uiState.backfillDraft;
        if (!draft) return;
        const completedExercises = draft.exercises.filter((e) => e.sets.some((s) => s.completed));
        if (completedExercises.length === 0) {
          showToast('請至少打勾完成 1 組後再儲存！');
          return;
        }
        commitBackfillPayload(
          {
            date: draft.date,
            dayId: draft.dayId,
            exercises: completedExercises
          },
          true
        );
        return;
      }

      if (action === 'resolve-backfill-conflict') {
        if (uiState.modal?.type === 'backfill-conflict') {
          const { payload, clearBackfillDraft } = uiState.modal;
          const conflictMode = target.dataset.conflictMode === 'append' ? 'append' : 'replace';
          const res = store.saveBackfillWorkout({ ...payload, conflictMode });
          if (clearBackfillDraft) {
            uiState.backfillDraft = null;
          }
          if (res) {
            uiState.modal = { type: 'workout-summary', result: res };
            render();
          } else {
            uiState.modal = null;
            render();
          }
        }
        return;
      }

      if (action === 'delete-log') {
        if (window.confirm('確定要刪除此筆訓練紀錄嗎？刪除後將自動重算 PR 與成長圖表。')) {
          if (store.deleteLog(target.dataset.logId)) {
            showToast('已刪除訓練紀錄並重算統計');
          }
        }
        return;
      }

      if (action === 'select-program-day') {
        uiState.programDayFilter = target.dataset.dayId;
        render();
        return;
      }

      if (action === 'switch-venue') {
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill && draft) {
          const exId = target.dataset.exerciseId;
          const newVenue = target.dataset.venue;
          const entry = draft.exercises.find((e) => e.exerciseId === exId);
          const ex = store.getState().exercises.find((e) => e.id === exId);
          if (entry && ex) {
            entry.venue = newVenue;
            const anyCompleted = entry.sets.some((s) => s.completed);
            if (!anyCompleted) {
              entry.sets = AnalyticsEngine.getLastExerciseTemplate(store.getState().logs, ex, newVenue);
            }
            render();
          }
          return;
        }
        store.switchExerciseVenue(target.dataset.exerciseId, target.dataset.venue);
        return;
      }

      if (action === 'apply-progression') {
        if (store.applyProgressionExercise(target.dataset.exerciseId)) {
          showToast('已升級為進階動作！');
        }
        return;
      }

      if (action === 'step-field') {
        const exId = target.dataset.exerciseId;
        const setIdx = Number(target.dataset.setIndex);
        const field = target.dataset.field;
        const delta = Number(target.dataset.delta);
        const { isBackfill, draft } = getCurrentEditableDraft();
        const entry = draft?.exercises.find((e) => e.exerciseId === exId);
        const curVal = Number(entry?.sets[setIdx]?.[field]) || 0;
        const nextVal = Math.max(0, Math.round((curVal + delta) * 10) / 10);
        if (isBackfill) {
          if (entry && entry.sets[setIdx]) {
            entry.sets[setIdx][field] = nextVal;
          }
        } else {
          store.updateSetField(exId, setIdx, field, nextVal, true);
        }

        const inputGroup = target.closest('.input-group');
        const card = target.closest('.exercise-card');
        const input =
          inputGroup?.querySelector(`input[data-input-field="${field}"]`) ||
          card?.querySelector(`input[data-input-field="${field}"][data-set-index="${setIdx}"]`);
        if (input) {
          input.value = String(nextVal);
        }
        updateDraftLiveDisplay(exId, field === 'weight' ? nextVal : undefined);
        return;
      }

      if (action === 'toggle-set') {
        const exId = target.dataset.exerciseId;
        const setIdx = Number(target.dataset.setIndex);
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === exId);
          if (entry && entry.sets[setIdx]) {
            entry.sets[setIdx].completed = !entry.sets[setIdx].completed;
            render();
          }
          return;
        }
        timer.unlockAudio();
        const checked = store.toggleSetCompleted(exId, setIdx);
        if (checked) {
          const state = store.getState();
          const ex = state.exercises.find((e) => e.id === exId);
          const restSecs =
            ex && Number.isFinite(Number(ex.restSeconds)) && Number(ex.restSeconds) > 0
              ? Number(ex.restSeconds)
              : state.settings.defaultRestSeconds || 60;
          timer.start(restSecs, ex ? ex.name : '組間休息');
        }
        return;
      }

      if (action === 'set-rpe') {
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === target.dataset.exerciseId);
          const setIdx = Number(target.dataset.setIndex);
          if (entry && entry.sets[setIdx]) {
            entry.sets[setIdx].rpe = target.dataset.rpe;
            render();
          }
          return;
        }
        store.updateSetField(
          target.dataset.exerciseId,
          Number(target.dataset.setIndex),
          'rpe',
          target.dataset.rpe,
          false
        );
        return;
      }

      if (action === 'add-set') {
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === target.dataset.exerciseId);
          if (entry) {
            const last = entry.sets[entry.sets.length - 1] || { weight: 10, reps: 10, rpe: 'just_right' };
            entry.sets.push({
              weight: Number(last.weight) || 0,
              reps: Number(last.reps) || 10,
              rpe: last.rpe || 'just_right',
              completed: false
            });
            render();
          }
          return;
        }
        store.addSetToDraft(target.dataset.exerciseId);
        return;
      }

      if (action === 'remove-set') {
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === target.dataset.exerciseId);
          const setIdx = Number(target.dataset.setIndex);
          if (entry && entry.sets.length > 1) {
            entry.sets.splice(setIdx, 1);
            render();
          }
          return;
        }
        store.removeSetFromDraft(target.dataset.exerciseId, Number(target.dataset.setIndex));
        return;
      }

      if (action === 'timer-adjust') {
        timer.adjust(Number(target.dataset.delta));
        return;
      }

      if (action === 'timer-dismiss') {
        timer.dismiss();
        return;
      }

      if (action === 'postpone-today') {
        store.postponeToday();
        showToast('今日已改為休息日，課表進度順延');
        return;
      }

      if (action === 'undo-postpone') {
        store.undoPostpone();
        showToast('已恢復今日訓練排程');
        return;
      }

      if (action === 'train-next-early') {
        store.trainNextEarly();
        showToast('已切換至下一課表，開練！');
        return;
      }

      if (action === 'finish-workout') {
        const draft = store.getState().activeDraft;
        const anyDone = draft?.exercises.some((e) => e.sets.some((s) => s.completed));
        if (!anyDone) {
          showToast('請至少打勾完成 1 組後再存檔！');
          return;
        }
        const res = store.completeActiveWorkout();
        timer.dismiss();
        if (res) {
          uiState.modal = { type: 'workout-summary', result: res };
          render();
        }
        return;
      }

      if (action === 'open-tutorial') {
        uiState.modal = { type: 'tutorial', exerciseId: target.dataset.exerciseId };
        render();
        return;
      }

      if (action === 'open-add-exercise') {
        uiState.modal = { type: 'exercise-form', dayId: target.dataset.dayId || 'day1' };
        render();
        return;
      }

      if (action === 'open-edit-exercise') {
        uiState.modal = { type: 'exercise-form', exerciseId: target.dataset.exerciseId };
        render();
        return;
      }

      if (action === 'sync-exercise-draft') {
        const res = store.syncExerciseInDraft(target.dataset.exerciseId);
        if (res && res.synced) {
          showToast('✅ 已同步最新課表設定');
        }
        return;
      }

      if (action === 'sync-all-draft') {
        if (window.confirm('確定要將今日所有動作「尚未打勾」的組數與預設值同步為最新設定嗎？（已完成組數會保留）')) {
          const res = store.syncAllExercisesInDraft();
          if (res && res.syncedCount > 0) {
            showToast(`✅ 已同步全部 ${res.syncedCount} 個動作的最新課表設定`);
          } else {
            showToast('目前沒有可同步的課表動作');
          }
        }
        return;
      }

      if (action === 'delete-exercise') {
        if (window.confirm('確定要刪除此自訂動作嗎？（既有歷史紀錄仍會保留）')) {
          store.deleteExercise(target.dataset.exerciseId);
          showToast('已刪除自訂動作');
        }
        return;
      }

      if (action === 'set-chart-metric') {
        uiState.chartMetric = target.dataset.metric;
        render();
        return;
      }

      if (action === 'select-chart-point') {
        uiState.chartPointIndex = Number(target.dataset.index);
        render();
        return;
      }

      if (action === 'quick-rest-seconds') {
        store.updateSettings({ defaultRestSeconds: Number(target.dataset.seconds) });
        showToast(`預設組間休息已設為 ${target.dataset.seconds} 秒`);
        return;
      }

      if (action === 'test-timer-alert') {
        timer.unlockAudio();
        timer.testAlert();
        const s = store.getState().settings;
        const pct = Math.round((Number(s.soundVolume) || 0.9) * 100);
        showToast(
          s.soundEnabled !== false
            ? `已播放休息提示音（音量 ${pct}%）`
            : `已試聽提示音（音量 ${pct}%，提醒：音效開關目前關閉）`
        );
        return;
      }

      if (action === 'request-notification-permission') {
        const perm = await TimerAudio.requestNotificationPermission();
        if (perm === 'granted') {
          store.updateSettings({ notificationsEnabled: true });
          await timer.showSystemNotification('⏱️ 休息結束！', '準備開始下一組訓練（通知測試成功）');
          showToast('✅ 已開啟系統通知，背景倒數結束將彈出提醒');
        } else if (perm === 'denied') {
          showToast('通知權限已被封鎖，請至瀏覽器網站設定開啟');
          render();
        } else {
          showToast('目前瀏覽器不支援系統通知（iOS 請先加入主畫面後開啟）');
        }
        return;
      }

      if (action === 'export-json') {
        const json = Storage.exportBackupJson(store.getState());
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `iron-cycle-backup-${CycleEngine.formatDateLocal()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('已下載 JSON 備份檔');
        return;
      }

      if (action === 'confirm-import') {
        if (uiState.modal?.type === 'import-preview') {
          store.replaceState(uiState.modal.parsed.state);
          uiState.modal = null;
          render();
          showToast('資料還原成功！');
        }
        return;
      }

      if (action === 'reset-all-data') {
        if (window.confirm('確定要清除所有訓練紀錄與自訂動作，恢復初始設定嗎？')) {
          store.resetAllData();
          timer.dismiss();
          showToast('已重置為初始課表與狀態');
        }
      }
    });

    // Live numeric input without full re-render (preserves mobile keyboard focus)
    document.addEventListener('input', (event) => {
      const target = event.target;
      if (target.dataset.inputField) {
        const exId = target.dataset.exerciseId;
        const setIdx = Number(target.dataset.setIndex);
        const field = target.dataset.inputField;
        const val = Math.max(0, Number(target.value) || 0);
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === exId);
          if (entry && entry.sets[setIdx]) {
            entry.sets[setIdx][field] = val;
          }
        } else {
          store.updateSetField(exId, setIdx, field, val, true);
        }
        updateDraftLiveDisplay(exId, field === 'weight' ? val : undefined);
        return;
      }
      if (target.dataset.settingRange === 'soundVolume') {
        const pct = Math.min(100, Math.max(10, Number(target.value) || 90));
        const vol = Math.round(pct) / 100;
        const labelEl = appEl.querySelector('[data-volume-label]');
        if (labelEl) labelEl.textContent = `${pct}%`;
        store.updateSettings({ soundVolume: vol }, true);
      }
    });

    document.addEventListener('change', (event) => {
      const target = event.target;

      if (target.dataset.inputField) {
        const exId = target.dataset.exerciseId;
        const setIdx = Number(target.dataset.setIndex);
        const field = target.dataset.inputField;
        const val = Math.max(0, Number(target.value) || 0);
        target.value = String(val);
        const { isBackfill, draft } = getCurrentEditableDraft();
        if (isBackfill) {
          const entry = draft?.exercises.find((e) => e.exerciseId === exId);
          if (entry && entry.sets[setIdx]) {
            entry.sets[setIdx][field] = val;
          }
        } else {
          store.updateSetField(exId, setIdx, field, val, true);
        }
        updateDraftLiveDisplay(exId, field === 'weight' ? val : undefined);
        return;
      }

      if (target.dataset.action === 'select-view-date') {
        const today = CycleEngine.formatDateLocal();
        const chosen = target.value || today;
        uiState.selectedDate = chosen > today ? today : chosen;
        uiState.backfillDraft = null;
        render();
        return;
      }

      if (target.dataset.action === 'backfill-select-exercise') {
        if (uiState.modal && uiState.modal.type === 'backfill-form') {
          const form = target.closest('form');
          const dateInput = form?.querySelector('input[name="date"]');
          if (dateInput && dateInput.value) {
            uiState.modal.date = dateInput.value;
          }
          uiState.modal.exerciseId = target.value;
          render();
        }
        return;
      }

      if (target.dataset.action === 'toggle-metric-unit') {
        const form = target.closest('form');
        const labelEl = form?.querySelector('[data-reps-label]');
        if (labelEl) {
          labelEl.textContent = target.value === 'seconds' ? '預設秒數（秒）' : '預設次數（下）';
        }
        return;
      }

      if (target.dataset.action === 'select-chart-exercise') {
        uiState.chartExerciseId = target.value;
        uiState.chartPointIndex = null;
        render();
        return;
      }

      if (target.dataset.settingToggle) {
        store.updateSettings({ [target.dataset.settingToggle]: target.checked });
        return;
      }

      if (target.dataset.settingRange === 'soundVolume') {
        const pct = Math.min(100, Math.max(10, Number(target.value) || 90));
        const vol = Math.round(pct) / 100;
        store.updateSettings({ soundVolume: vol });
        return;
      }

      if (target.dataset.settingInput === 'defaultRestSeconds') {
        const val = Math.min(600, Math.max(10, Number(target.value) || 60));
        store.updateSettings({ defaultRestSeconds: val });
        return;
      }

      if (target.dataset.action === 'import-json-file') {
        const file = target.files && target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const parsed = Storage.parseAndValidateBackup(
            String(reader.result || ''),
            CycleEngine.formatDateLocal()
          );
          if (!parsed.ok) {
            showToast(parsed.error);
            return;
          }
          uiState.modal = { type: 'import-preview', parsed };
          render();
        };
        reader.readAsText(file);
        target.value = '';
      }
    });

    document.addEventListener('submit', (event) => {
      const form = event.target;
      if (!form.dataset.form) return;
      event.preventDefault();
      const fd = new FormData(form);

      if (form.dataset.form === 'save-single-backfill') {
        const today = CycleEngine.formatDateLocal();
        const date = String(fd.get('date') || '').trim();
        if (!date || date > today) {
          showToast('補登日期不可晚於今天');
          return;
        }
        const exerciseId = String(fd.get('exerciseId') || '');
        const ex = store.getState().exercises.find((e) => e.id === exerciseId);
        if (!ex) {
          showToast('找不到指定的動作');
          return;
        }
        const venue = String(fd.get('venue') || ex.venue || '啞鈴');
        const setsCount = Math.min(20, Math.max(1, Math.round(Number(fd.get('setsCount')) || 1)));
        const weight = Math.max(0, Number(fd.get('weight')) || 0);
        const reps = Math.max(1, Math.round(Number(fd.get('reps')) || 1));
        const rpe = String(fd.get('rpe') || 'just_right');

        const sets = Array.from({ length: setsCount }, () => ({
          weight,
          reps,
          rpe,
          completed: true
        }));

        uiState.modal = null;
        commitBackfillPayload(
          {
            date,
            dayId: ex.dayId,
            exercises: [{ exerciseId, venue, sets }]
          },
          false
        );
        return;
      }

      if (form.dataset.form === 'apply-template-backfill') {
        const today = CycleEngine.formatDateLocal();
        const date = String(fd.get('date') || '').trim();
        const dayId = String(fd.get('dayId') || 'day1');
        if (!date || date > today) {
          showToast('補登日期不可晚於今天');
          return;
        }
        uiState.modal = null;
        uiState.selectedDate = date;
        uiState.activeTab = 'today';
        uiState.backfillDraft = store.createBackfillDraftForDay(date, dayId);
        render();
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      if (form.dataset.form === 'save-tutorial') {
        const exId = form.dataset.exerciseId;
        const youtubeUrl = String(fd.get('youtubeUrl') || '').trim();
        const imageUrl = String(fd.get('imageUrl') || '').trim();
        const cues = String(fd.get('cues') || '').trim();

        if (youtubeUrl && !AnalyticsEngine.parseYouTubeId(youtubeUrl)) {
          showToast('無法辨識此 YouTube 連結，請貼上完整網址');
          return;
        }
        if (imageUrl && !AnalyticsEngine.isValidHttpUrl(imageUrl)) {
          showToast('圖片網址必須為有效的 http:// 或 https:// 連結');
          return;
        }

        store.updateExercise(exId, { youtubeUrl, imageUrl, cues });
        uiState.modal = null;
        render();
        showToast('動作教學已儲存');
        return;
      }

      if (form.dataset.form === 'save-exercise') {
        const exId = form.dataset.exerciseId;
        const rawRest = Number(fd.get('restSeconds'));
        const restSeconds = Number.isFinite(rawRest) && rawRest > 0
          ? Math.min(600, Math.max(5, Math.round(rawRest)))
          : 60;
        const metricUnit = fd.get('metricUnit') === 'seconds' ? 'seconds' : 'reps';
        const payload = {
          dayId: String(fd.get('dayId') || 'day1'),
          name: String(fd.get('name') || '').trim(),
          venue: String(fd.get('venue') || '啞鈴'),
          equipmentLabel: String(fd.get('equipmentLabel') || '').trim() || String(fd.get('venue') || '啞鈴'),
          defaultWeight: Math.max(0, Number(fd.get('defaultWeight')) || 0),
          defaultSets: Math.max(1, Number(fd.get('defaultSets')) || 4),
          defaultReps: Math.max(1, Number(fd.get('defaultReps')) || 10),
          restSeconds,
          metricUnit,
          youtubeUrl: String(fd.get('youtubeUrl') || '').trim(),
          cues: String(fd.get('cues') || '').trim()
        };
        if (!payload.name) {
          showToast('請輸入動作名稱');
          return;
        }
        uiState.modal = null;
        if (exId) {
          delete payload.dayId;
          const syncRes = store.updateExercise(exId, payload);
          showToast(syncRes && syncRes.draftSynced ? '✅ 已同步最新課表設定' : '✅ 已更新動作設定');
        } else {
          store.addCustomExercise(payload);
          showToast('✅ 已新增自訂動作');
        }
        render();
      }
    });

    store.subscribe(() => render());
    render();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})(typeof window !== 'undefined' ? window : globalThis);
