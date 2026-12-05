(function (root) {
  'use strict';

  const { escapeHtml } = root.IronCycle.UI.Icons;

  function renderSettingsView(store, wakeLockState) {
    const state = store.getState();
    const s = state.settings;
    const wlText = !wakeLockState.supported
      ? '此瀏覽器不支援 Wake Lock API'
      : wakeLockState.active
        ? '目前恆亮中（螢幕不會自動休眠）'
        : '目前待機（點擊頂部「恆亮」按鈕可手動開啟）';

    return `
      <section class="card" style="display:flex;flex-direction:column;gap:12px;">
        <h2 class="section-title">訓練計時與體驗設定</h2>

        <label class="field">
          <span class="field-label">組間休息倒數預設秒數</span>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="number" min="10" max="600" step="5" class="text-input tabular"
              value="${Number(s.defaultRestSeconds) || 60}"
              data-setting-input="defaultRestSeconds" />
            <span class="muted small">秒</span>
          </div>
          <div class="chip-row" style="margin-top:4px;">
            ${[45, 60, 90, 120]
              .map(
                (sec) => `
              <button type="button" class="chip ${Number(s.defaultRestSeconds) === sec ? 'is-active' : ''}"
                data-action="quick-rest-seconds" data-seconds="${sec}">${sec} 秒</button>
            `
              )
              .join('')}
          </div>
        </label>

        <div class="divider"></div>

        <label class="row-between" style="cursor:pointer;">
          <div>
            <div style="font-weight:700;">倒數結束音效提醒</div>
            <div class="small muted">組間休息歸零時播放三聲提示音</div>
          </div>
          <input type="checkbox" ${s.soundEnabled ? 'checked' : ''} data-setting-toggle="soundEnabled" style="width:22px;height:22px;accent-color:var(--volt);" />
        </label>

        <label class="row-between" style="cursor:pointer;">
          <div>
            <div style="font-weight:700;">倒數結束震動提醒</div>
            <div class="small muted">支援震動的行動裝置會同步震動</div>
          </div>
          <input type="checkbox" ${s.vibrateEnabled ? 'checked' : ''} data-setting-toggle="vibrateEnabled" style="width:22px;height:22px;accent-color:var(--volt);" />
        </label>

        <label class="row-between" style="cursor:pointer;">
          <div>
            <div style="font-weight:700;">進入今日課表自動啟用螢幕恆亮</div>
            <div class="small muted">${escapeHtml(wlText)}</div>
          </div>
          <input type="checkbox" ${s.autoWakeLockDuringWorkout ? 'checked' : ''} data-setting-toggle="autoWakeLockDuringWorkout" style="width:22px;height:22px;accent-color:var(--volt);" />
        </label>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:8px;">
        <h2 class="section-title">我的組合式啞鈴庫存規格</h2>
        <p class="muted small" style="margin:0;">
          自動配片計算機依以下庫存以「片數最少、雙手對稱」為原則運算（單支上限 29 kg）：
        </p>
        <div class="stats-grid" style="margin-top:4px;">
          <div class="stat-tile"><div class="stat-value tabular">2 kg × 2</div><div class="stat-label">啞鈴空桿</div></div>
          <div class="stat-tile"><div class="stat-value tabular">5 kg × 4</div><div class="stat-label">大重量槓片（單邊上限 1 片）</div></div>
          <div class="stat-tile"><div class="stat-value tabular">2 kg × 12</div><div class="stat-label">中重量槓片（單邊上限 3 片）</div></div>
          <div class="stat-tile"><div class="stat-value tabular">1kg×8 / 0.5kg×4</div><div class="stat-label">微調槓片</div></div>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:10px;">
        <h2 class="section-title">資料備份與還原（LocalStorage）</h2>
        <p class="muted small" style="margin:0;">
          所有訓練紀錄、動作庫、教學連結與排程循環均安全儲存於本機瀏覽器。建議定期匯出 JSON 備份。
        </p>
        <div class="grid-2">
          <button type="button" class="btn btn-primary" data-action="export-json">匯出 JSON 備份</button>
          <label class="btn btn-secondary" style="margin:0;cursor:pointer;">
            匯入還原 JSON
            <input type="file" accept=".json,application/json" data-action="import-json-file" style="display:none;" />
          </label>
        </div>
        <div class="divider"></div>
        <button type="button" class="btn btn-danger btn-block" data-action="reset-all-data">重置所有資料（恢復初始課表）</button>
      </section>
    `;
  }

  root.IronCycle.UI.SettingsView = { renderSettingsView };
})(typeof window !== 'undefined' ? window : globalThis);
