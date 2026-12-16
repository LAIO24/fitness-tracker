(function (root) {
  'use strict';

  const Constants = root.IronCycle.Constants;
  const PlateEngine = root.IronCycle.PlateEngine;
  const CycleEngine = root.IronCycle.CycleEngine;
  const AnalyticsEngine = root.IronCycle.AnalyticsEngine;
  const { escapeHtml, SVG } = root.IronCycle.UI.Icons;

  function renderCycleStrip(currentSlotIndex) {
    return `
      <div class="cycle-strip" aria-label="做2休1課表循環進度">
        ${CycleEngine.SLOTS.map((slot) => {
          const isCurrent = slot.index === currentSlotIndex;
          const isRest = slot.type === 'rest';
          return `
            <div class="cycle-node ${isCurrent ? 'is-current' : ''} ${isRest ? 'is-rest' : ''}">
              <span class="cycle-node-code">${escapeHtml(slot.shortCode)}</span>
              <span class="cycle-node-name">${isRest ? '休息' : escapeHtml(slot.title.replace(/^Day \d+\s*/, ''))}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderPlateBadge(venue, weight) {
    if (venue !== '啞鈴') return '';
    const w = Number(weight) || 0;
    if (w <= 0) return '';
    const res = PlateEngine.calculateDumbbellPlates(w);
    return `
      <div class="plate-box ${res.ok ? '' : 'is-warn'}" data-plate-badge>
        <span>配片公式 (${w}kg)</span>
        <span class="plate-label tabular">${escapeHtml(res.label)}</span>
      </div>
    `;
  }

  function renderExerciseCard(ex, entry, logs) {
    const sets = entry.sets || [];
    const evalRes = AnalyticsEngine.evaluatePR(logs, ex.id, sets);
    const best = AnalyticsEngine.getHistoricalBest(logs, ex.id);
    const overload = AnalyticsEngine.shouldSuggestOverload(logs, ex.id);
    const completedCount = sets.filter((s) => s.completed).length;
    const allDone = sets.length > 0 && completedCount === sets.length;
    const isSeconds = ex.metricUnit === 'seconds';
    const unitShort = isSeconds ? '秒' : '下';
    const unitLabel = isSeconds ? '秒數' : '次數';
    const restSeconds = Number(ex.restSeconds) > 0 ? Number(ex.restSeconds) : 60;

    // Representative weight for live plate formula display: latest modified/first uncompleted or first set
    const activeSet = sets.find((s) => !s.completed) || sets[0] || { weight: ex.defaultWeight };
    const plateHtml = renderPlateBadge(entry.venue, activeSet.weight);

    const lastHint = best.hasHistory
      ? `${ex.targetMuscle ? `${ex.targetMuscle} · ` : ''}歷史最佳 ${best.bestWeight}kg · 最高容量 ${best.bestVolume}kg`
      : `${ex.targetMuscle ? `${ex.targetMuscle} · ` : ''}${ex.equipmentLabel || ex.venue} · ${ex.defaultSets}×${ex.defaultReps}${unitShort}`;

    return `
      <article class="exercise-card ${allDone ? 'is-all-done' : ''}" data-exercise-id="${escapeHtml(ex.id)}">
        <div class="exercise-head">
          <div style="min-width:0;">
            <div class="exercise-name">
              <span class="exercise-code">${escapeHtml(ex.code)}</span>
              <span>${escapeHtml(ex.name)}</span>
              ${evalRes.isWeightPR ? `<span class="badge badge-orange">${SVG.trophy} 重量 PR</span>` : ''}
              ${evalRes.isVolumePR ? `<span class="badge badge-orange">${SVG.trophy} 容量 PR</span>` : ''}
            </div>
            <div class="muted small" style="margin-top:4px;">${escapeHtml(lastHint)}</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-action="open-tutorial" data-exercise-id="${escapeHtml(ex.id)}">
            ${SVG.play} 動作教學
          </button>
        </div>

        <div class="exercise-subrow">
          <div class="segmented" role="group" aria-label="場地模式切換">
            ${Constants.VENUES.map(
              (v) => `
              <button type="button" class="segmented-btn ${entry.venue === v ? 'is-active' : ''}"
                data-action="switch-venue" data-exercise-id="${escapeHtml(ex.id)}" data-venue="${escapeHtml(v)}">
                ${escapeHtml(v)}
              </button>
            `
            ).join('')}
          </div>
          <div class="small tabular muted" data-exercise-summary="${escapeHtml(ex.id)}">
            已完成 <strong style="color:var(--text)">${completedCount}/${sets.length}</strong> 組 · 容量 <strong style="color:var(--volt)">${evalRes.metrics.volume}</strong> kg
          </div>
        </div>

        ${
          overload
            ? `<div class="callout callout-overload" style="flex-direction:column;align-items:flex-start;gap:6px;">
                <div>${SVG.spark} 連續 2 次訓練皆為「輕鬆」，建議微調加重或增加${unitLabel}！</div>
                ${
                  ex.progression
                    ? `<div class="row-between" style="width:100%;gap:8px;flex-wrap:wrap;">
                        <span class="small">進階動作建議：<strong style="color:var(--volt)">${escapeHtml(ex.progression.name)}</strong>（${escapeHtml(ex.progression.reason)}）</span>
                        <button type="button" class="btn btn-primary btn-sm" data-action="apply-progression" data-exercise-id="${escapeHtml(ex.id)}">改練此進階動作</button>
                      </div>`
                    : ''
                }
              </div>`
            : ''
        }

        <div data-plate-container="${escapeHtml(ex.id)}">${plateHtml}</div>

        <div class="sets-list">
          ${sets
            .map((set, idx) => {
              const rpe = set.rpe || 'just_right';
              return `
              <div class="set-row ${set.completed ? 'is-completed' : ''}" data-set-row="${idx}">
                <div class="set-main">
                  <div class="set-index tabular">S${idx + 1}</div>
                  <div class="input-group input-group-weight">
                    <button type="button" class="step-btn" aria-label="減少重量" data-action="step-field" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${idx}" data-field="weight" data-delta="-1">−</button>
                    <input type="number" step="0.5" min="0" inputmode="decimal" class="num-input num-input-weight tabular"
                      aria-label="重量公斤"
                      value="${Number(set.weight)}"
                      data-input-field="weight"
                      data-exercise-id="${escapeHtml(ex.id)}"
                      data-set-index="${idx}" />
                    <span class="num-unit">kg</span>
                    <button type="button" class="step-btn" aria-label="增加重量" data-action="step-field" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${idx}" data-field="weight" data-delta="1">+</button>
                  </div>
                  <div class="input-group input-group-reps">
                    <button type="button" class="step-btn" aria-label="減少${unitLabel}" data-action="step-field" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${idx}" data-field="reps" data-delta="-1">−</button>
                    <input type="number" step="1" min="0" inputmode="numeric" class="num-input num-input-reps tabular"
                      aria-label="${unitLabel}"
                      value="${Number(set.reps)}"
                      data-input-field="reps"
                      data-exercise-id="${escapeHtml(ex.id)}"
                      data-set-index="${idx}" />
                    <span class="num-unit">${unitShort}</span>
                    <button type="button" class="step-btn" aria-label="增加${unitLabel}" data-action="step-field" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${idx}" data-field="reps" data-delta="1">+</button>
                  </div>
                  <button type="button" class="check-btn ${set.completed ? 'is-checked' : ''}"
                    aria-label="打勾完成第 ${idx + 1} 組"
                    data-action="toggle-set"
                    data-exercise-id="${escapeHtml(ex.id)}"
                    data-set-index="${idx}">
                    ${SVG.check}
                  </button>
                </div>

                <div class="set-footer">
                  <div class="rpe-group" role="group" aria-label="體感標記">
                    ${Constants.RPE_OPTIONS.map(
                      (opt) => `
                      <button type="button" class="rpe-btn ${opt.cssClass} ${rpe === opt.id ? 'is-active' : ''}"
                        data-action="set-rpe"
                        data-exercise-id="${escapeHtml(ex.id)}"
                        data-set-index="${idx}"
                        data-rpe="${opt.id}">
                        ${escapeHtml(opt.label)}
                      </button>
                    `
                    ).join('')}
                  </div>
                  ${
                    sets.length > 1
                      ? `<button type="button" class="btn btn-ghost btn-sm" data-action="remove-set" data-exercise-id="${escapeHtml(ex.id)}" data-set-index="${idx}">刪組</button>`
                      : ''
                  }
                </div>
              </div>
            `;
            })
            .join('')}
        </div>

        <div class="set-actions-row">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-ghost btn-sm" data-action="add-set" data-exercise-id="${escapeHtml(ex.id)}">
              ${SVG.plus} 新增一組
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="open-edit-exercise" data-exercise-id="${escapeHtml(ex.id)}">
              編輯設定
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="sync-exercise-draft" data-exercise-id="${escapeHtml(ex.id)}">
              🔄 套用設定
            </button>
          </div>
          <span class="small muted">目標 ${ex.defaultSets} 組 × ${ex.defaultReps} ${unitShort} · 休 ${restSeconds} 秒</span>
        </div>
      </article>
    `;
  }

  function renderTodayView(store) {
    store.ensureTodaySync();
    const state = store.getState();
    const today = CycleEngine.formatDateLocal();
    const vm = CycleEngine.getTodayViewModel(state.cycle, today);

    if (vm.status === 'completed_today') {
      const doneSlot = vm.completedDaySlot;
      return `
        <section class="card card-elevated">
          <div class="hero-top">
            <span class="badge badge-emerald">今日已完成訓練</span>
            <span class="badge badge-muted tabular">第 ${vm.cycle.cycleNumber} 輪循環</span>
          </div>
          <h1 class="hero-title">${escapeHtml(doneSlot ? doneSlot.title : '今日課表')} 打卡成功！</h1>
          <p class="muted" style="margin:4px 0 0;">
            明日排定：<strong style="color:var(--text)">${escapeHtml(vm.currentSlot.title)}</strong>（${escapeHtml(vm.currentSlot.subtitle)}）
          </p>
          ${renderCycleStrip(vm.cycle.currentSlotIndex)}
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" data-action="train-next-early">
              提早練下一課表 (${escapeHtml(vm.nextWorkoutSlot.shortCode)})
            </button>
            <button type="button" class="btn btn-secondary" data-action="goto-tab" data-tab="analytics">
              查看成長數據
            </button>
          </div>
        </section>
      `;
    }

    if (vm.status === 'scheduled_rest' || vm.status === 'postponed_rest') {
      const isPostponed = vm.status === 'postponed_rest';
      return `
        <section class="card card-elevated">
          <div class="hero-top">
            <span class="badge ${isPostponed ? 'badge-orange' : 'badge-cyan'}">
              ${isPostponed ? '今日已改為休息（進度順延）' : '今日排定：做 2 休 1 休息日'}
            </span>
            <span class="badge badge-muted tabular">第 ${vm.cycle.cycleNumber} 輪循環</span>
          </div>
          <h1 class="hero-title">好好恢復，讓肌肉超補償成長</h1>
          <p class="muted" style="margin:4px 0 0;">
            順延待練課表：<strong style="color:var(--text)">${escapeHtml(vm.nextWorkoutSlot.title)}</strong>（${escapeHtml(vm.nextWorkoutSlot.subtitle)}）
          </p>
          ${renderCycleStrip(vm.cycle.currentSlotIndex)}
          <div class="hero-actions">
            <button type="button" class="btn btn-primary" data-action="train-next-early">
              提早練下一課表 (${escapeHtml(vm.nextWorkoutSlot.shortCode)})
            </button>
            ${
              isPostponed
                ? `<button type="button" class="btn btn-secondary" data-action="undo-postpone">恢復今日訓練</button>`
                : `<button type="button" class="btn btn-secondary" data-action="goto-tab" data-tab="programs">檢視課表動作</button>`
            }
          </div>
        </section>
      `;
    }

    // Active workout day
    const daySlot = vm.currentSlot;
    const draft = store.getOrCreateDraftForDay(daySlot.dayId);

    let totalSets = 0;
    let completedSets = 0;
    let totalVolume = 0;
    for (const entry of draft.exercises) {
      totalSets += entry.sets.length;
      completedSets += entry.sets.filter((s) => s.completed).length;
      totalVolume += AnalyticsEngine.computeExerciseMetrics(entry.sets).volume;
    }
    const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

    return `
      <section class="card card-elevated">
        <div class="hero-top">
          <span class="badge badge-volt">今日排定課表</span>
          <span class="badge badge-muted tabular">第 ${vm.cycle.cycleNumber} 輪 · ${escapeHtml(today)}</span>
        </div>
        <div class="row-between" style="align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;">
          <h1 class="hero-title" style="margin:0;">${escapeHtml(daySlot.title)}</h1>
          <button type="button" class="btn btn-secondary btn-sm" data-action="sync-all-draft">
            🔄 同步全部設定
          </button>
        </div>
        <p class="muted" style="margin:4px 0 0;">${escapeHtml(daySlot.subtitle)} · 下一步：${escapeHtml(vm.nextSlot.title)}</p>
        ${renderCycleStrip(vm.cycle.currentSlotIndex)}
        <div class="progress-wrap">
          <div class="progress-meta tabular">
            <span>訓練進度 <strong style="color:var(--text)" data-session-sets>${completedSets}/${totalSets}</strong> 組 (${pct}%)</span>
            <span>即時容量 <strong style="color:var(--volt)" data-session-volume>${Math.round(totalVolume * 10) / 10}</strong> kg</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" data-session-progress style="width:${pct}%"></div>
          </div>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="train-next-early">
            提早練下一課表 (${escapeHtml(vm.nextWorkoutSlot.shortCode)})
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="postpone-today">
            今日改為休息（進度順延）
          </button>
        </div>
      </section>

      ${draft.exercises
        .map((entry) => {
          const ex = state.exercises.find((e) => e.id === entry.exerciseId);
          return ex ? renderExerciseCard(ex, entry, state.logs) : '';
        })
        .join('')}

      <div class="card">
        <div class="grid-2">
          <button type="button" class="btn btn-secondary" data-action="open-add-exercise" data-day-id="${escapeHtml(daySlot.dayId)}">
            ${SVG.plus} 新增此日動作
          </button>
          <button type="button" class="btn btn-primary" data-action="finish-workout">
            完成今日訓練並存檔
          </button>
        </div>
      </div>
    `;
  }

  root.IronCycle.UI.TodayView = {
    renderTodayView,
    renderPlateBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
