(function (root) {
  'use strict';

  const Constants = root.IronCycle.Constants;
  const PlateEngine = root.IronCycle.PlateEngine;
  const { escapeHtml, SVG } = root.IronCycle.UI.Icons;

  function renderProgramsView(store, uiState) {
    const state = store.getState();
    const selectedDayId = uiState.programDayFilter || 'day1';
    const dayObj = Constants.WORKOUT_DAYS.find((d) => d.id === selectedDayId) || Constants.WORKOUT_DAYS[0];
    const exercises = state.exercises.filter((e) => e.dayId === dayObj.id);

    return `
      <section class="card">
        <div class="section-header">
          <h2 class="section-title">課表與動作庫</h2>
          <button type="button" class="btn btn-primary btn-sm" data-action="open-add-exercise" data-day-id="${escapeHtml(dayObj.id)}">
            ${SVG.plus} 新增自訂動作
          </button>
        </div>
        <div class="chip-row" role="tablist" aria-label="選擇訓練日">
          ${Constants.WORKOUT_DAYS.map(
            (d) => `
            <button type="button" class="chip ${d.id === dayObj.id ? 'is-active' : ''}"
              data-action="select-program-day" data-day-id="${escapeHtml(d.id)}">
              ${escapeHtml(d.title)}
            </button>
          `
          ).join('')}
        </div>
        <div class="muted small" style="margin-top:8px;">
          ${escapeHtml(dayObj.subtitle)} · 共 ${exercises.length} 個動作 · 排程為 Day 1 → Day 2 → 休 → Day 3 → Day 4 → 休
        </div>
      </section>

      ${exercises
        .map((ex) => {
          const plate = ex.venue === '啞鈴' && ex.defaultWeight > 0 ? PlateEngine.calculateDumbbellPlates(ex.defaultWeight) : null;
          const unitShort = ex.metricUnit === 'seconds' ? '秒' : '下';
          const restSeconds = Number(ex.restSeconds) > 0 ? Number(ex.restSeconds) : 60;
          return `
          <article class="card" style="display:flex;flex-direction:column;gap:10px;">
            <div class="row-between">
              <div>
                <div class="exercise-name">
                  <span class="exercise-code">${escapeHtml(ex.code)}</span>
                  <span>${escapeHtml(ex.name)}</span>
                  ${ex.isCustom ? '<span class="badge badge-cyan">自訂</span>' : ''}
                </div>
                <div class="muted small" style="margin-top:4px;">
                  預設器材：${escapeHtml(ex.equipmentLabel || ex.venue)} · 預設 ${ex.defaultWeight > 0 ? `${ex.defaultWeight}kg` : '無負重'} · ${ex.defaultSets} 組 × ${ex.defaultReps} ${unitShort} · 休息 ${restSeconds} 秒
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-action="open-tutorial" data-exercise-id="${escapeHtml(ex.id)}">
                ${SVG.play} 教學
              </button>
            </div>

            ${
              plate
                ? `<div class="plate-box">
                    <span>預設配片 (${ex.defaultWeight}kg)</span>
                    <span class="plate-label tabular">${escapeHtml(plate.label)}</span>
                  </div>`
                : ''
            }

            <div class="row-between" style="flex-wrap:wrap;">
              <div class="segmented" role="group" aria-label="預設場地切換">
                ${Constants.VENUES.map(
                  (v) => `
                  <button type="button" class="segmented-btn ${ex.venue === v ? 'is-active' : ''}"
                    data-action="switch-venue" data-exercise-id="${escapeHtml(ex.id)}" data-venue="${escapeHtml(v)}">
                    ${escapeHtml(v)}
                  </button>
                `
                ).join('')}
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-ghost btn-sm" data-action="open-edit-exercise" data-exercise-id="${escapeHtml(ex.id)}">編輯設定</button>
                ${
                  ex.isCustom
                    ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete-exercise" data-exercise-id="${escapeHtml(ex.id)}">刪除</button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
        })
        .join('')}
    `;
  }

  root.IronCycle.UI.ProgramsView = { renderProgramsView };
})(typeof window !== 'undefined' ? window : globalThis);
