(function (root) {
  'use strict';

  const BAR_WEIGHT = 2;
  const MIN_WEIGHT = 2;
  const MAX_WEIGHT = 29;
  const PER_SIDE_LIMIT = { 5: 1, 2: 3, 1: 2, 0.5: 1 };

  /**
   * Calculate optimal per-side plate breakdown for a symmetric pair of modular dumbbells.
   * Inventory: 2kg bar x2, 5kg x4, 2kg x12, 1kg x8, 0.5kg x4.
   * Per-side max counts (symmetric): 5kg<=1, 2kg<=3, 1kg<=2, 0.5kg<=1.
   * Priority: minimum total plates per side, tie-break preferring heavier plates.
   */
  function calculateDumbbellPlates(targetWeight) {
    const w = Number(targetWeight);
    if (!Number.isFinite(w)) {
      return { ok: false, reason: 'invalid', label: '請輸入有效重量' };
    }
    if (w < MIN_WEIGHT) {
      return { ok: false, reason: 'below_min', label: '低於空桿重 (2kg)' };
    }
    if (w > MAX_WEIGHT) {
      return { ok: false, reason: 'above_max', label: '超出雙手對稱上限 (29kg)' };
    }
    if (Math.abs(w - BAR_WEIGHT) < 1e-6) {
      return {
        ok: true,
        targetWeight: BAR_WEIGHT,
        perSideWeight: 0,
        platesPerSide: [],
        totalPlatesPerSide: 0,
        label: '空桿（免裝片）'
      };
    }

    const perSide = (w - BAR_WEIGHT) / 2;
    const targetHalfUnits = Math.round(perSide * 2);
    if (Math.abs(perSide * 2 - targetHalfUnits) > 1e-6) {
      return {
        ok: false,
        reason: 'not_achievable',
        label: '無法對稱配片（最小刻度 1kg）'
      };
    }

    let best = null;
    for (let c5 = PER_SIDE_LIMIT[5]; c5 >= 0; c5--) {
      for (let c2 = PER_SIDE_LIMIT[2]; c2 >= 0; c2--) {
        for (let c1 = PER_SIDE_LIMIT[1]; c1 >= 0; c1--) {
          for (let c05 = PER_SIDE_LIMIT[0.5]; c05 >= 0; c05--) {
            const halfUnits = c5 * 10 + c2 * 4 + c1 * 2 + c05 * 1;
            if (halfUnits !== targetHalfUnits) continue;
            const count = c5 + c2 + c1 + c05;
            const score = c5 * 1000 + c2 * 100 + c1 * 10 + c05;
            if (
              !best ||
              count < best.totalPlatesPerSide ||
              (count === best.totalPlatesPerSide && score > best.score)
            ) {
              best = { c5, c2, c1, c05, totalPlatesPerSide: count, score };
            }
          }
        }
      }
    }

    if (!best) {
      return {
        ok: false,
        reason: 'not_achievable',
        label: '庫存槓片無法對稱組合此重量'
      };
    }

    const platesPerSide = [];
    if (best.c5 > 0) platesPerSide.push({ weight: 5, count: best.c5 });
    if (best.c2 > 0) platesPerSide.push({ weight: 2, count: best.c2 });
    if (best.c1 > 0) platesPerSide.push({ weight: 1, count: best.c1 });
    if (best.c05 > 0) platesPerSide.push({ weight: 0.5, count: best.c05 });

    const parts = platesPerSide.map((p) => `${p.weight}kg×${p.count}`);
    return {
      ok: true,
      targetWeight: w,
      perSideWeight: perSide,
      platesPerSide,
      totalPlatesPerSide: best.totalPlatesPerSide,
      label: `單邊 ${parts.join(' + ')}`
    };
  }

  const PlateEngine = {
    BAR_WEIGHT,
    MIN_WEIGHT,
    MAX_WEIGHT,
    PER_SIDE_LIMIT,
    calculateDumbbellPlates
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.PlateEngine = PlateEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlateEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
