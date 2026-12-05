(function (root) {
  'use strict';

  const { escapeHtml } = root.IronCycle.UI.Icons;

  function renderLineChartSvg(points, metricKey, selectedIndex) {
    if (!points || points.length === 0) {
      return `<div class="muted small" style="padding:28px 10px;text-align:center;">尚無此動作的完訓紀錄，完成一次訓練後將顯示成長曲線</div>`;
    }

    const width = 460;
    const height = 210;
    const padL = 44;
    const padR = 16;
    const padT = 20;
    const padB = 34;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const values = points.map((p) => Number(p[metricKey]) || 0);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal;
    const yMin = span === 0 ? Math.max(0, minVal - 5) : Math.max(0, minVal - span * 0.15);
    const yMax = span === 0 ? maxVal + 5 : maxVal + span * 0.15;
    const ySpan = Math.max(1, yMax - yMin);

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padL + innerW / 2
          : padL + (idx / (points.length - 1)) * innerW;
      const val = Number(p[metricKey]) || 0;
      const y = padT + innerH - ((val - yMin) / ySpan) * innerH;
      return { x, y, val, p, idx };
    });

    const lineColor = metricKey === 'maxWeight' ? '#b6ff2e' : '#38bdf8';
    const areaColor = metricKey === 'maxWeight' ? 'rgba(182,255,46,0.14)' : 'rgba(56,189,248,0.14)';

    const gridTicks = [0, 0.5, 1].map((t) => {
      const y = padT + innerH * (1 - t);
      const val = Math.round((yMin + ySpan * t) * 10) / 10;
      return { y, val };
    });

    const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPath =
      coords.length > 1
        ? `M ${coords[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ` +
          coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') +
          ` L ${coords[coords.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
        : '';

    const activeIdx =
      Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex < coords.length
        ? selectedIndex
        : coords.length - 1;

    return `
      <svg class="chart-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="訓練成長折線圖">
        ${gridTicks
          .map(
            (t) => `
          <line x1="${padL}" y1="${t.y.toFixed(1)}" x2="${width - padR}" y2="${t.y.toFixed(1)}" stroke="#263248" stroke-dasharray="4 4" stroke-width="1"/>
          <text x="${padL - 6}" y="${(t.y + 4).toFixed(1)}" fill="#64748b" font-size="11" text-anchor="end">${t.val}</text>
        `
          )
          .join('')}
        ${areaPath ? `<path d="${areaPath}" fill="${areaColor}" />` : ''}
        ${
          coords.length > 1
            ? `<polyline fill="none" stroke="${lineColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />`
            : ''
        }
        ${coords
          .map((c) => {
            const isPR =
              (metricKey === 'maxWeight' && c.p.isWeightPR) ||
              (metricKey === 'volume' && c.p.isVolumePR);
            const isActive = c.idx === activeIdx;
            const dateLabel = String(c.p.date || '').slice(5);
            const showLabel =
              coords.length <= 6 ||
              c.idx === 0 ||
              c.idx === coords.length - 1 ||
              isActive;
            return `
              <g data-action="select-chart-point" data-index="${c.idx}" style="cursor:pointer;">
                <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="14" fill="transparent" />
                ${
                  isActive
                    ? `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="8" fill="none" stroke="${lineColor}" stroke-width="2" opacity="0.6" />`
                    : ''
                }
                <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isPR ? 5.5 : 4.5}" fill="${isPR ? '#ff6b2b' : lineColor}" stroke="#090d16" stroke-width="2" />
                ${
                  showLabel
                    ? `<text x="${c.x.toFixed(1)}" y="${height - 10}" fill="${isActive ? '#f8fafc' : '#64748b'}" font-size="10.5" text-anchor="middle">${escapeHtml(dateLabel)}</text>`
                    : ''
                }
              </g>
            `;
          })
          .join('')}
      </svg>
    `;
  }

  root.IronCycle.UI.ChartSvg = { renderLineChartSvg };
})(typeof window !== 'undefined' ? window : globalThis);
