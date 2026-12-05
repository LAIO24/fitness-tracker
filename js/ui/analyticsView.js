(function (root) {
  'use strict';

  const Constants = root.IronCycle.Constants;
  const AnalyticsEngine = root.IronCycle.AnalyticsEngine;
  const { escapeHtml, SVG } = root.IronCycle.UI.Icons;
  const { renderLineChartSvg } = root.IronCycle.UI.ChartSvg;

  function renderAnalyticsView(store, uiState) {
    const state = store.getState();
    const logs = state.logs || [];
    const totalWorkouts = logs.length;
    const totalVolumeAll = Math.round(logs.reduce((acc, l) => acc + (Number(l.totalVolume) || 0), 0));
    const totalPRs = logs.reduce(
      (acc, l) =>
        acc +
        (l.exercises || []).filter((e) => e.isWeightPR || e.isVolumePR).length,
      0
    );

    const selectedExerciseId =
      uiState.chartExerciseId && state.exercises.some((e) => e.id === uiState.chartExerciseId)
        ? uiState.chartExerciseId
        : state.exercises[0]?.id;
    const metricKey = uiState.chartMetric === 'volume' ? 'volume' : 'maxWeight';
    const selectedExercise = state.exercises.find((e) => e.id === selectedExerciseId);
    const history = selectedExercise ? AnalyticsEngine.getExerciseHistory(logs, selectedExercise.id) : [];
    const best = selectedExercise ? AnalyticsEngine.getHistoricalBest(logs, selectedExercise.id) : { bestWeight: 0, bestVolume: 0 };
    const overload = selectedExercise ? AnalyticsEngine.shouldSuggestOverload(logs, selectedExercise.id) : false;

    const pointIdx =
      Number.isInteger(uiState.chartPointIndex) &&
      uiState.chartPointIndex >= 0 &&
      uiState.chartPointIndex < history.length
        ? uiState.chartPointIndex
        : history.length - 1;
    const inspected = history[pointIdx] || null;

    const recentLogs = [...logs].reverse().slice(0, 12);

    return `
      <section class="stats-grid">
        <div class="stat-tile">
          <div class="stat-value tabular">${totalWorkouts}</div>
          <div class="stat-label">累積完訓次數</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value tabular">${totalVolumeAll.toLocaleString()} <span class="small">kg</span></div>
          <div class="stat-label">總累積訓練容量</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value tabular" style="color:var(--orange)">${totalPRs}</div>
          <div class="stat-label">突破 PR 次數</div>
        </div>
        <div class="stat-tile">
          <div class="stat-value tabular" style="color:var(--cyan)">第 ${state.cycle.cycleNumber} 輪</div>
          <div class="stat-label">做 2 休 1 循環進度</div>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:10px;">
        <div class="section-header" style="margin-bottom:0;">
          <h2 class="section-title">動作成長趨勢圖</h2>
          <div class="segmented">
            <button type="button" class="segmented-btn ${metricKey === 'maxWeight' ? 'is-active' : ''}"
              data-action="set-chart-metric" data-metric="maxWeight">重量 (kg)</button>
            <button type="button" class="segmented-btn ${metricKey === 'volume' ? 'is-active' : ''}"
              data-action="set-chart-metric" data-metric="volume">總容量 (kg)</button>
          </div>
        </div>

        <label class="field">
          <span class="field-label">選擇檢視動作</span>
          <select class="select-input" data-action="select-chart-exercise">
            ${state.exercises
              .map(
                (ex) =>
                  `<option value="${escapeHtml(ex.id)}" ${ex.id === selectedExerciseId ? 'selected' : ''}>${escapeHtml(ex.code)} ${escapeHtml(ex.name)} (${escapeHtml(ex.venue)})</option>`
              )
              .join('')}
          </select>
        </label>

        ${
          overload
            ? `<div class="callout callout-overload">${SVG.spark} 此動作連續 2 次標記「輕鬆」，建議下次加重或增加次數！</div>`
            : ''
        }

        <div class="chart-wrap">
          ${renderLineChartSvg(history, metricKey, pointIdx)}
        </div>

        ${
          inspected
            ? `<div class="row-between small" style="background:var(--surface-2);padding:8px 10px;border-radius:10px;">
                <span>日期：<strong class="tabular">${escapeHtml(inspected.date)}</strong> (${escapeHtml(inspected.venue)})</span>
                <span class="tabular">最高 <strong>${inspected.maxWeight}kg</strong> · 容量 <strong style="color:var(--cyan)">${inspected.volume}kg</strong></span>
              </div>`
            : ''
        }

        <div class="row-between small muted tabular">
          <span>歷史最高重量：<strong style="color:var(--volt)">${best.bestWeight} kg</strong></span>
          <span>歷史最高容量：<strong style="color:var(--cyan)">${best.bestVolume} kg</strong></span>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:10px;">
        <h2 class="section-title">最近訓練紀錄</h2>
        ${
          recentLogs.length === 0
            ? `<p class="muted small" style="margin:0;">尚未有完訓紀錄，回到「今日課表」完成你的第一場訓練吧！</p>`
            : recentLogs
                .map((log) => {
                  const dayMeta = Constants.WORKOUT_DAYS.find((d) => d.id === log.dayId);
                  const prCount = (log.exercises || []).filter((e) => e.isWeightPR || e.isVolumePR).length;
                  return `
                  <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
                    <div class="row-between">
                      <strong>${escapeHtml(dayMeta ? dayMeta.title : log.dayId)}</strong>
                      <div style="display:flex;gap:6px;align-items:center;">
                        ${prCount > 0 ? `<span class="badge badge-orange">${SVG.trophy} ${prCount} PR</span>` : ''}
                        <span class="muted small tabular">${escapeHtml(log.date)}</span>
                      </div>
                    </div>
                    <div class="small muted tabular">
                      總容量 <strong style="color:var(--volt)">${log.totalVolume} kg</strong> · 動作數 ${(log.exercises || []).length}
                    </div>
                  </div>
                `;
                })
                .join('')
        }
      </section>
    `;
  }

  root.IronCycle.UI.AnalyticsView = { renderAnalyticsView };
})(typeof window !== 'undefined' ? window : globalThis);
