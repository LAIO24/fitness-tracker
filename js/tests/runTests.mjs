import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const Constants = require('../constants.js');
const PlateEngine = require('../plateEngine.js');
const CycleEngine = require('../cycleEngine.js');
const AnalyticsEngine = require('../analyticsEngine.js');
const Storage = require('../storage.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. Preloaded Exercises Checks
test('Constants has exactly 16 preloaded exercises matching 4 days with 3 venue variants & progressions', () => {
  assert.equal(Constants.INITIAL_EXERCISES.length, 16);
  const byDay = {};
  for (const ex of Constants.INITIAL_EXERCISES) {
    byDay[ex.dayId] = (byDay[ex.dayId] || 0) + 1;
    assert.ok(ex.variants && ex.variants['啞鈴'] && ex.variants['健身房'] && ex.variants['徒手'], `${ex.code} missing 3 venue variants`);
    const names = new Set([ex.variants['啞鈴'].name, ex.variants['健身房'].name, ex.variants['徒手'].name]);
    assert.equal(names.size, 3, `${ex.code} should have 3 distinct venue movement names`);
    for (const v of ['啞鈴', '健身房', '徒手']) {
      assert.ok(ex.variants[v].progression && ex.variants[v].progression.name, `${ex.code} ${v} missing progression`);
    }
  }
  assert.deepEqual(byDay, { day1: 4, day2: 4, day3: 4, day4: 4 });
});

// 2. Plate Engine Checks
test('PlateEngine calculates 14kg as 單邊 5kg×1 + 1kg×1', () => {
  const res = PlateEngine.calculateDumbbellPlates(14);
  assert.equal(res.ok, true);
  assert.equal(res.label, '單邊 5kg×1 + 1kg×1');
  assert.equal(res.totalPlatesPerSide, 2);
});

test('PlateEngine handles 2kg empty bar, 5kg, 6kg, and 29kg max', () => {
  assert.equal(PlateEngine.calculateDumbbellPlates(2).label, '空桿（免裝片）');
  assert.equal(PlateEngine.calculateDumbbellPlates(5).label, '單邊 1kg×1 + 0.5kg×1');
  assert.equal(PlateEngine.calculateDumbbellPlates(6).label, '單邊 2kg×1');
  assert.equal(PlateEngine.calculateDumbbellPlates(29).label, '單邊 5kg×1 + 2kg×3 + 1kg×2 + 0.5kg×1');
});

test('PlateEngine solves every integer 2kg..29kg accurately with minimum plates', () => {
  for (let w = 2; w <= 29; w++) {
    const res = PlateEngine.calculateDumbbellPlates(w);
    assert.equal(res.ok, true, `Weight ${w}kg should be achievable`);
    const perSideSum = res.platesPerSide.reduce((acc, p) => acc + p.weight * p.count, 0);
    assert.equal(2 + perSideSum * 2, w, `Weight ${w}kg sum mismatch`);
  }
});

test('PlateEngine rejects out-of-range and non-achievable weights', () => {
  assert.equal(PlateEngine.calculateDumbbellPlates(1).ok, false);
  assert.equal(PlateEngine.calculateDumbbellPlates(30).ok, false);
  assert.equal(PlateEngine.calculateDumbbellPlates(14.5).ok, false);
});

// 3. Cycle Engine Checks
test('CycleEngine completes full 6-slot "做 2 休 1" loop and increments cycleNumber', () => {
  let cycle = CycleEngine.createInitialCycle('2026-12-01');
  assert.equal(cycle.currentSlotIndex, 0);
  assert.equal(cycle.cycleNumber, 1);

  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-01', 'l1'); // D1 -> D2
  assert.equal(cycle.currentSlotIndex, 1);
  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-02', 'l2'); // D2 -> rest1
  assert.equal(cycle.currentSlotIndex, 2);
  cycle = CycleEngine.syncCycleForDate(cycle, '2026-12-04'); // rest1 (12-03) elapsed -> D3
  assert.equal(cycle.currentSlotIndex, 3);
  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-04', 'l3'); // D3 -> D4
  assert.equal(cycle.currentSlotIndex, 4);
  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-05', 'l4'); // D4 -> rest2
  assert.equal(cycle.currentSlotIndex, 5);
  cycle = CycleEngine.syncCycleForDate(cycle, '2026-12-07'); // rest2 (12-06) elapsed -> D1 cycle 2
  assert.equal(cycle.currentSlotIndex, 0);
  assert.equal(cycle.cycleNumber, 2);
});

test('CycleEngine postponeTodayToRest keeps currentSlotIndex and sets postponed_rest', () => {
  let cycle = CycleEngine.createInitialCycle('2026-12-05');
  cycle = CycleEngine.postponeTodayToRest(cycle, '2026-12-05');
  const vm = CycleEngine.getTodayViewModel(cycle, '2026-12-05');
  assert.equal(vm.status, 'postponed_rest');
  assert.equal(vm.currentSlot.dayId, 'day1');

  // Next day clears postpone automatically and keeps Day 1 active
  const nextDayVm = CycleEngine.getTodayViewModel(cycle, '2026-12-06');
  assert.equal(nextDayVm.status, 'workout');
  assert.equal(nextDayVm.currentSlot.dayId, 'day1');
});

test('CycleEngine trainNextEarly skips rest or advances to next workout slot', () => {
  let cycle = CycleEngine.createInitialCycle('2026-12-05');
  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-05', 'l1'); // now at D2 scheduled for 12-06
  cycle = CycleEngine.trainNextEarly(cycle, '2026-12-05');
  const vm1 = CycleEngine.getTodayViewModel(cycle, '2026-12-05');
  assert.equal(vm1.status, 'workout');
  assert.equal(vm1.currentSlot.dayId, 'day2');

  // Complete D2 -> now at rest1; trainNextEarly should jump over rest1 to D3
  cycle = CycleEngine.completeWorkoutSlot(cycle, '2026-12-05', 'l2');
  cycle = CycleEngine.trainNextEarly(cycle, '2026-12-05');
  const vm2 = CycleEngine.getTodayViewModel(cycle, '2026-12-05');
  assert.equal(vm2.status, 'workout');
  assert.equal(vm2.currentSlot.dayId, 'day3');
});

// 4. Analytics Engine Checks
test('AnalyticsEngine computes volume, PR detection, and 2x easy overload prompt', () => {
  const logs = [
    {
      id: 'l1',
      date: '2026-12-01',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [
            { weight: 14, reps: 10, rpe: 'easy', completed: true },
            { weight: 14, reps: 10, rpe: 'easy', completed: true }
          ]
        }
      ]
    },
    {
      id: 'l2',
      date: '2026-12-04',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [
            { weight: 14, reps: 10, rpe: 'easy', completed: true },
            { weight: 14, reps: 10, rpe: 'easy', completed: true }
          ]
        }
      ]
    }
  ];

  assert.equal(AnalyticsEngine.shouldSuggestOverload(logs, 'ex-1-1'), true);

  const prRes = AnalyticsEngine.evaluatePR(logs, 'ex-1-1', [
    { weight: 16, reps: 10, rpe: 'just_right', completed: true },
    { weight: 16, reps: 10, rpe: 'just_right', completed: true }
  ]);
  assert.equal(prRes.metrics.volume, 320);
  assert.equal(prRes.isWeightPR, true);
  assert.equal(prRes.isVolumePR, true);
});

test('AnalyticsEngine parses various YouTube URL formats safely', () => {
  assert.equal(AnalyticsEngine.parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(AnalyticsEngine.parseYouTubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(AnalyticsEngine.parseYouTubeId('https://youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(AnalyticsEngine.parseYouTubeId('javascript:alert(1)'), null);
});

// 5. Storage Export/Import Checks
test('Storage export and import validation round-trips cleanly and rejects invalid JSON', () => {
  const initial = Storage.createDefaultState('2026-12-05');
  const json = Storage.exportBackupJson(initial);
  const parsed = Storage.parseAndValidateBackup(json, '2026-12-05');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.summary.exercisesCount, 16);

  const bad = Storage.parseAndValidateBackup('{"invalid":true}', '2026-12-05');
  assert.equal(bad.ok, false);
});

// 6. Per-exercise restSeconds & metricUnit Checks
test('Constants and Storage handle default and custom restSeconds & metricUnit', () => {
  for (const ex of Constants.INITIAL_EXERCISES) {
    assert.equal(ex.restSeconds, 60, `${ex.code} should default restSeconds to 60`);
    assert.equal(ex.metricUnit, 'reps', `${ex.code} should default metricUnit to reps`);
  }

  // Legacy data missing restSeconds/metricUnit should backfill to 60 and 'reps'
  const legacyRaw = {
    exercises: [
      { id: 'legacy-1', dayId: 'day1', name: 'Legacy Curl', venue: '啞鈴' },
      { id: 'custom-plank', dayId: 'day2', name: '棒式支撐', venue: '徒手', restSeconds: 90, metricUnit: 'seconds' },
      { id: 'clamped-low', dayId: 'day3', name: 'Clamp Low', venue: '徒手', restSeconds: 1, metricUnit: 'invalid' },
      { id: 'clamped-high', dayId: 'day4', name: 'Clamp High', venue: '徒手', restSeconds: 999 }
    ],
    logs: [],
    cycle: { currentSlotIndex: 0, cycleNumber: 1, slotScheduledDate: '2026-12-05' }
  };

  const normalized = Storage.normalizeState(legacyRaw, '2026-12-05');
  const legacy = normalized.exercises.find((e) => e.id === 'legacy-1');
  const plank = normalized.exercises.find((e) => e.id === 'custom-plank');
  const low = normalized.exercises.find((e) => e.id === 'clamped-low');
  const high = normalized.exercises.find((e) => e.id === 'clamped-high');

  assert.equal(legacy.restSeconds, 60);
  assert.equal(legacy.metricUnit, 'reps');
  assert.equal(plank.restSeconds, 90);
  assert.equal(plank.metricUnit, 'seconds');
  assert.equal(low.restSeconds, 5);
  assert.equal(low.metricUnit, 'reps');
  assert.equal(high.restSeconds, 600);

  // Export/import round-trip preserves custom restSeconds and metricUnit
  const json = Storage.exportBackupJson(normalized);
  const reimported = Storage.parseAndValidateBackup(json, '2026-12-05');
  assert.equal(reimported.ok, true);
  const rePlank = reimported.state.exercises.find((e) => e.id === 'custom-plank');
  assert.equal(rePlank.restSeconds, 90);
  assert.equal(rePlank.metricUnit, 'seconds');
});

console.log(`\nAll ${passed} test suites passed.`);
