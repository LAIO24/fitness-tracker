(function (root) {
  'use strict';

  const Constants = root.IronCycle.Constants;
  const AnalyticsEngine = root.IronCycle.AnalyticsEngine;
  const { escapeHtml, SVG } = root.IronCycle.UI.Icons;
  const { renderExerciseDiagram } = root.IronCycle.UI.ExerciseDiagrams;

  function renderModal(modalState, store) {
    if (!modalState) return '';
    const state = store.getState();

    if (modalState.type === 'tutorial') {
      const ex = state.exercises.find((e) => e.id === modalState.exerciseId);
      if (!ex) return '';
      const ytId = AnalyticsEngine.parseYouTubeId(ex.youtubeUrl);
      const hasValidImg = AnalyticsEngine.isValidHttpUrl(ex.imageUrl);
      const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} 教學`)}`;

      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="動作教學">
            <div class="modal-header">
              <div>
                <h3 class="modal-title">${escapeHtml(ex.code)} ${escapeHtml(ex.name)}</h3>
                <div class="small muted">${escapeHtml(ex.venue)} · ${escapeHtml(ex.equipmentLabel || ex.venue)}${ex.targetMuscle ? ` · ${escapeHtml(ex.targetMuscle)}` : ''}</div>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>

            ${
              ytId
                ? `<div class="media-box">
                    <iframe class="media-iframe"
                      src="https://www.youtube-nocookie.com/embed/${escapeHtml(ytId)}?rel=0"
                      title="${escapeHtml(ex.name)} 教學影片"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowfullscreen></iframe>
                  </div>`
                : `<a href="${escapeHtml(ytSearchUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-block" style="text-decoration:none;">
                    ${SVG.play} 在 YouTube 搜尋「${escapeHtml(ex.name)} 教學」
                  </a>`
            }

            ${
              hasValidImg
                ? `<div class="media-box">
                    <img class="media-img" src="${escapeHtml(ex.imageUrl)}" alt="${escapeHtml(ex.name)} 示範圖" />
                  </div>`
                : renderExerciseDiagram(ex.diagramType, ex.name, ex.targetMuscle)
            }

            ${
              ex.progression && ex.name !== ex.progression.name
                ? `<div class="callout callout-overload" style="flex-direction:column;align-items:flex-start;gap:6px;">
                    <div>${SVG.spark} 進階動作建議：<strong>${escapeHtml(ex.progression.name)}</strong></div>
                    <div class="small muted">${escapeHtml(ex.progression.reason)}</div>
                    <button type="button" class="btn btn-primary btn-sm" data-action="apply-progression" data-exercise-id="${escapeHtml(ex.id)}">改練此進階動作</button>
                  </div>`
                : ''
            }

            <form data-form="save-tutorial" data-exercise-id="${escapeHtml(ex.id)}" style="display:flex;flex-direction:column;gap:10px;">
              <label class="field">
                <span class="field-label">YouTube 教學影片連結（支援一般網址、youtu.be、Shorts）</span>
                <input type="url" name="youtubeUrl" class="text-input" placeholder="https://www.youtube.com/watch?v=..." value="${escapeHtml(ex.youtubeUrl || '')}" />
              </label>

              <label class="field">
                <span class="field-label">示範圖片網址（PNG / JPG / GIF）</span>
                <input type="url" name="imageUrl" class="text-input" placeholder="https://..." value="${escapeHtml(ex.imageUrl || '')}" />
              </label>

              <label class="field">
                <span class="field-label">動作要領備註</span>
                <textarea name="cues" class="textarea-input" placeholder="寫下發力重心、呼吸節奏或注意事項...">${escapeHtml(ex.cues || '')}</textarea>
              </label>

              <div class="grid-2">
                <button type="button" class="btn btn-secondary" data-action="close-modal">關閉</button>
                <button type="submit" class="btn btn-primary">儲存教學設定</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (modalState.type === 'exercise-form') {
      const editing = modalState.exerciseId
        ? state.exercises.find((e) => e.id === modalState.exerciseId)
        : null;
      const defaultDayId = editing ? editing.dayId : modalState.dayId || 'day1';
      const currentUnit = editing && editing.metricUnit === 'seconds' ? 'seconds' : 'reps';
      const currentRestSeconds = editing && Number(editing.restSeconds) > 0 ? Number(editing.restSeconds) : 60;

      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${editing ? '編輯動作' : '新增自訂動作'}">
            <div class="modal-header">
              <h3 class="modal-title">${editing ? '編輯動作設定' : '新增自訂動作'}</h3>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>

            <form data-form="save-exercise" data-exercise-id="${editing ? escapeHtml(editing.id) : ''}" style="display:flex;flex-direction:column;gap:10px;">
              <label class="field">
                <span class="field-label">所屬課表日</span>
                <select name="dayId" class="select-input" ${editing ? 'disabled' : ''}>
                  ${Constants.WORKOUT_DAYS.map(
                    (d) => `<option value="${escapeHtml(d.id)}" ${d.id === defaultDayId ? 'selected' : ''}>${escapeHtml(d.title)}</option>`
                  ).join('')}
                </select>
              </label>

              <label class="field">
                <span class="field-label">動作名稱</span>
                <input type="text" name="name" required class="text-input" placeholder="例如：啞鈴保加利亞蹲" value="${editing ? escapeHtml(editing.name) : ''}" />
              </label>

              <div class="grid-2">
                <label class="field">
                  <span class="field-label">預設場地標籤</span>
                  <select name="venue" class="select-input">
                    ${Constants.VENUES.map(
                      (v) => `<option value="${escapeHtml(v)}" ${(editing ? editing.venue : '啞鈴') === v ? 'selected' : ''}>${escapeHtml(v)}</option>`
                    ).join('')}
                  </select>
                </label>
                <label class="field">
                  <span class="field-label">器材名稱</span>
                  <input type="text" name="equipmentLabel" class="text-input" placeholder="啞鈴 / 彈力帶 / 器械" value="${editing ? escapeHtml(editing.equipmentLabel || '') : '啞鈴'}" />
                </label>
              </div>

              <div class="field">
                <span class="field-label">計量單位</span>
                <div class="unit-toggle" role="radiogroup" aria-label="計量單位">
                  <label class="unit-option">
                    <input type="radio" name="metricUnit" value="reps" data-action="toggle-metric-unit" ${currentUnit === 'reps' ? 'checked' : ''} />
                    <span>次數（下）</span>
                  </label>
                  <label class="unit-option">
                    <input type="radio" name="metricUnit" value="seconds" data-action="toggle-metric-unit" ${currentUnit === 'seconds' ? 'checked' : ''} />
                    <span>秒數（秒）</span>
                  </label>
                </div>
              </div>

              <div class="grid-2">
                <label class="field">
                  <span class="field-label">預設重量(kg)</span>
                  <input type="number" step="0.5" min="0" name="defaultWeight" class="text-input tabular" value="${editing ? Number(editing.defaultWeight) : 10}" />
                </label>
                <label class="field">
                  <span class="field-label">組間休息秒數（秒）</span>
                  <input type="number" min="5" max="600" step="5" name="restSeconds" class="text-input tabular" value="${currentRestSeconds}" />
                </label>
              </div>

              <div class="grid-2">
                <label class="field">
                  <span class="field-label">預設組數</span>
                  <input type="number" min="1" max="12" name="defaultSets" class="text-input tabular" value="${editing ? Number(editing.defaultSets) : 4}" />
                </label>
                <label class="field">
                  <span class="field-label" data-reps-label>${currentUnit === 'seconds' ? '預設秒數（秒）' : '預設次數（下）'}</span>
                  <input type="number" min="1" max="600" name="defaultReps" class="text-input tabular" value="${editing ? Number(editing.defaultReps) : 10}" />
                </label>
              </div>

              <label class="field">
                <span class="field-label">YouTube 教學連結（選填）</span>
                <input type="url" name="youtubeUrl" class="text-input" value="${editing ? escapeHtml(editing.youtubeUrl || '') : ''}" />
              </label>

              <label class="field">
                <span class="field-label">動作要領（選填）</span>
                <textarea name="cues" class="textarea-input">${editing ? escapeHtml(editing.cues || '') : ''}</textarea>
              </label>

              <div class="grid-2">
                <button type="button" class="btn btn-secondary" data-action="close-modal">取消</button>
                <button type="submit" class="btn btn-primary">${editing ? '儲存變更' : '新增動作'}</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (modalState.type === 'workout-summary') {
      const { logRecord, prSummary } = modalState.result;
      const dayMeta = Constants.WORKOUT_DAYS.find((d) => d.id === logRecord.dayId);
      const isBackfilled = Boolean(logRecord.isBackfilled);
      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="完訓摘要">
            <div class="modal-header">
              <h3 class="modal-title">${isBackfilled ? '補登完成！' : '訓練完成！'}</h3>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>
            <div class="stat-tile">
              <div class="stat-label">${escapeHtml(dayMeta ? dayMeta.title : logRecord.dayId)}${isBackfilled ? ` (${escapeHtml(logRecord.date)})` : ''} · 總訓練容量</div>
              <div class="stat-value tabular">${logRecord.totalVolume} kg</div>
            </div>
            ${
              prSummary.length > 0
                ? `<div class="callout callout-pr" style="flex-direction:column;align-items:flex-start;">
                    <div>${SVG.trophy} ${isBackfilled ? '此紀錄達成個人紀錄 (PR)：' : '本次突破個人紀錄 (PR)：'}</div>
                    ${prSummary
                      .map(
                        (p) =>
                          `<div class="small">• ${escapeHtml(p.name)}：${p.isWeightPR ? `重量 ${p.maxWeight}kg ` : ''}${p.isVolumePR ? `容量 ${p.volume}kg` : ''}</div>`
                      )
                      .join('')}
                  </div>`
                : `<p class="muted small" style="margin:0;">${
                    isBackfilled
                      ? '補登紀錄已寫入成長資料庫（不影響今日做 2 休 1 循環進度），並已自動重算 PR 與圖表。'
                      : '本次訓練已寫入成長資料庫，系統已自動推進至下一個循環日程。'
                  }</p>`
            }
            <button type="button" class="btn btn-primary btn-block" data-action="close-modal">太棒了</button>
          </div>
        </div>
      `;
    }

    if (modalState.type === 'backfill-form') {
      const CycleEngine = root.IronCycle.CycleEngine;
      const today = CycleEngine.formatDateLocal();
      const defaultDate = modalState.date || CycleEngine.addDays(today, -1);
      const mode = modalState.mode === 'template' ? 'template' : 'single';
      const selectedEx =
        state.exercises.find((e) => e.id === modalState.exerciseId) || state.exercises[0];
      const unitLabel = selectedEx && selectedEx.metricUnit === 'seconds' ? '秒數（秒）' : '次數（下）';
      const defaultDayId = modalState.dayId || 'day1';

      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="補打／補登過去訓練">
            <div class="modal-header">
              <h3 class="modal-title">補打／補登過去訓練</h3>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>

            <div class="segmented" style="width:100%;justify-content:stretch;">
              <button type="button" class="segmented-btn ${mode === 'single' ? 'is-active' : ''}" style="flex:1;"
                data-action="switch-backfill-mode" data-mode="single">單筆快速補登</button>
              <button type="button" class="segmented-btn ${mode === 'template' ? 'is-active' : ''}" style="flex:1;"
                data-action="switch-backfill-mode" data-mode="template">套用課表範本</button>
            </div>

            ${
              mode === 'single'
                ? `<form data-form="save-single-backfill" style="display:flex;flex-direction:column;gap:10px;">
                    <label class="field">
                      <span class="field-label">補登日期</span>
                      <input type="date" name="date" max="${escapeHtml(today)}" value="${escapeHtml(defaultDate)}" required class="text-input tabular" />
                    </label>

                    <label class="field">
                      <span class="field-label">選擇動作</span>
                      <select name="exerciseId" class="select-input" data-action="backfill-select-exercise">
                        ${state.exercises
                          .map(
                            (ex) =>
                              `<option value="${escapeHtml(ex.id)}" ${selectedEx && ex.id === selectedEx.id ? 'selected' : ''}>${escapeHtml(ex.code)} ${escapeHtml(ex.name)} (${escapeHtml(ex.venue)})</option>`
                          )
                          .join('')}
                      </select>
                    </label>

                    <div class="grid-2">
                      <label class="field">
                        <span class="field-label">場地模式</span>
                        <select name="venue" class="select-input">
                          ${Constants.VENUES.map(
                            (v) => `<option value="${escapeHtml(v)}" ${(selectedEx ? selectedEx.venue : '啞鈴') === v ? 'selected' : ''}>${escapeHtml(v)}</option>`
                          ).join('')}
                        </select>
                      </label>
                      <label class="field">
                        <span class="field-label">組數</span>
                        <input type="number" min="1" max="20" name="setsCount" class="text-input tabular" value="${selectedEx ? Number(selectedEx.defaultSets) : 4}" required />
                      </label>
                    </div>

                    <div class="grid-2">
                      <label class="field">
                        <span class="field-label">重量 (kg)</span>
                        <input type="number" step="0.5" min="0" name="weight" class="text-input tabular" value="${selectedEx ? Number(selectedEx.defaultWeight) : 10}" required />
                      </label>
                      <label class="field">
                        <span class="field-label" data-backfill-reps-label>${unitLabel}</span>
                        <input type="number" min="1" max="600" name="reps" class="text-input tabular" value="${selectedEx ? Number(selectedEx.defaultReps) : 10}" required />
                      </label>
                    </div>

                    <div class="field">
                      <span class="field-label">整體體感</span>
                      <div class="unit-toggle" role="radiogroup" aria-label="體感標記">
                        ${Constants.RPE_OPTIONS.map(
                          (opt) => `
                          <label class="unit-option">
                            <input type="radio" name="rpe" value="${escapeHtml(opt.id)}" ${opt.id === 'just_right' ? 'checked' : ''} />
                            <span>${escapeHtml(opt.label)}</span>
                          </label>
                        `
                        ).join('')}
                      </div>
                    </div>

                    <div class="grid-2">
                      <button type="button" class="btn btn-secondary" data-action="close-modal">取消</button>
                      <button type="submit" class="btn btn-primary">寫入補登紀錄</button>
                    </div>
                  </form>`
                : `<form data-form="apply-template-backfill" style="display:flex;flex-direction:column;gap:10px;">
                    <label class="field">
                      <span class="field-label">補登日期</span>
                      <input type="date" name="date" max="${escapeHtml(today)}" value="${escapeHtml(defaultDate)}" required class="text-input tabular" />
                    </label>
                    <label class="field">
                      <span class="field-label">選擇課表範本</span>
                      <select name="dayId" class="select-input">
                        ${Constants.WORKOUT_DAYS.map(
                          (d) => `<option value="${escapeHtml(d.id)}" ${d.id === defaultDayId ? 'selected' : ''}>${escapeHtml(d.title)}（${escapeHtml(d.subtitle)}）</option>`
                        ).join('')}
                      </select>
                    </label>
                    <p class="muted small" style="margin:0;">將帶入該課表所有動作，可自由修改各組重量、次數／秒數並打勾後儲存，不會影響目前循環進度。</p>
                    <div class="grid-2">
                      <button type="button" class="btn btn-secondary" data-action="close-modal">取消</button>
                      <button type="submit" class="btn btn-primary">帶入課表開始補登</button>
                    </div>
                  </form>`
            }
          </div>
        </div>
      `;
    }

    if (modalState.type === 'backfill-conflict') {
      const { payload, conflicts } = modalState;
      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="同日同動作重複確認">
            <div class="modal-header">
              <h3 class="modal-title">偵測到同日重複動作</h3>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>
            <p class="small" style="margin:0;">
              <strong class="tabular">${escapeHtml(payload.date)}</strong> 已有下列動作的紀錄，請選擇處理方式：
            </p>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${conflicts
                .map(
                  (c) => `
                <div class="small" style="background:var(--surface-2);padding:8px 10px;border-radius:10px;display:flex;justify-content:space-between;gap:8px;">
                  <strong>${escapeHtml(c.exerciseName)}</strong>
                  <span class="muted tabular">原有 ${c.existingSetsCount} 組 · ${c.existingVolume} kg</span>
                </div>
              `
                )
                .join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button type="button" class="btn btn-primary btn-block" data-action="resolve-backfill-conflict" data-conflict-mode="replace">
                合併／覆蓋該日紀錄（推薦，避免重複帳）
              </button>
              <button type="button" class="btn btn-secondary btn-block" data-action="resolve-backfill-conflict" data-conflict-mode="append">
                新增為另一筆紀錄
              </button>
              <button type="button" class="btn btn-ghost btn-block" data-action="close-modal">取消</button>
            </div>
          </div>
        </div>
      `;
    }

    if (modalState.type === 'import-preview') {
      const { summary } = modalState.parsed;
      return `
        <div class="modal-backdrop" data-action="close-modal-backdrop">
          <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="確認匯入還原">
            <div class="modal-header">
              <h3 class="modal-title">確認匯入備份檔</h3>
              <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal" aria-label="關閉">${SVG.close}</button>
            </div>
            <p style="margin:0;">即將覆蓋目前本機資料，備份內容包含：</p>
            <div class="stats-grid">
              <div class="stat-tile"><div class="stat-value tabular">${summary.exercisesCount}</div><div class="stat-label">動作項目</div></div>
              <div class="stat-tile"><div class="stat-value tabular">${summary.logsCount}</div><div class="stat-label">完訓紀錄</div></div>
            </div>
            <div class="grid-2">
              <button type="button" class="btn btn-secondary" data-action="close-modal">取消</button>
              <button type="button" class="btn btn-primary" data-action="confirm-import">確認還原</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  root.IronCycle.UI.Modals = { renderModal };
})(typeof window !== 'undefined' ? window : globalThis);
