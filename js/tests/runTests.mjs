import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const Constants = require('../constants.js');
const PlateEngine = require('../plateEngine.js');
const CycleEngine = require('../cycleEngine.js');
const AnalyticsEngine = require('../analyticsEngine.js');
const Storage = require('../storage.js');
const TimerAudio = require('../timerAudio.js');
const Store = require('../store.js');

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

// 7. TimerAudio & Sound Settings Checks
test('Constants and Storage normalize soundVolume and countdownBeepEnabled cleanly', () => {
  assert.equal(Constants.DEFAULT_SETTINGS.soundVolume, 0.9);
  assert.equal(Constants.DEFAULT_SETTINGS.countdownBeepEnabled, true);

  const legacy = Storage.normalizeState(
    {
      settings: { defaultRestSeconds: 75, soundEnabled: true },
      exercises: [],
      logs: [],
      cycle: { currentSlotIndex: 0, cycleNumber: 1, slotScheduledDate: '2026-12-16' }
    },
    '2026-12-16'
  );
  assert.equal(legacy.settings.soundVolume, 0.9);
  assert.equal(legacy.settings.countdownBeepEnabled, true);

  const custom = Storage.normalizeState(
    {
      settings: { soundVolume: 1.5, countdownBeepEnabled: false },
      exercises: [],
      logs: [],
      cycle: { currentSlotIndex: 0, cycleNumber: 1, slotScheduledDate: '2026-12-16' }
    },
    '2026-12-16'
  );
  assert.equal(custom.settings.soundVolume, 1);
  assert.equal(custom.settings.countdownBeepEnabled, false);

  const roundTrip = Storage.parseAndValidateBackup(Storage.exportBackupJson(custom), '2026-12-16');
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.state.settings.soundVolume, 1);
  assert.equal(roundTrip.state.settings.countdownBeepEnabled, false);
});

test('TimerAudio exports alert constants and testAlert drives Web Audio + multi-pulse vibrate', () => {
  assert.deepEqual(TimerAudio.FINISH_VIBRATE_PATTERN, [300, 120, 300, 120, 500]);
  assert.equal(TimerAudio.FINISH_NOTES.length, 3);
  assert.deepEqual(
    TimerAudio.FINISH_NOTES.map((n) => [n.freq, n.duration]),
    [
      [880, 0.18],
      [880, 0.18],
      [1175, 0.45]
    ]
  );
  assert.deepEqual(TimerAudio.WARNING_NOTE, { freq: 660, duration: 0.1 });

  const prevWindow = globalThis.window;
  const origVibrate = navigator.vibrate;
  const createdOscs = [];
  const createdFilters = [];
  const createdGains = [];
  const vibrateCalls = [];
  let resumed = false;

  class MockAudioContext {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 10;
      this.destination = { id: 'dest' };
    }
    resume() {
      resumed = true;
      this.state = 'running';
      return Promise.resolve();
    }
    createBuffer() {
      return {};
    }
    createBufferSource() {
      return { buffer: null, connect() {}, start() {} };
    }
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: { setValueAtTime(v) { osc.freq = v; } },
        connect() {},
        start() {},
        stop() {}
      };
      createdOscs.push(osc);
      return osc;
    }
    createBiquadFilter() {
      const filter = {
        type: 'lowpass',
        frequency: { setValueAtTime(v) { filter.freq = v; } },
        Q: { setValueAtTime(v) { filter.q = v; } },
        connect() {}
      };
      createdFilters.push(filter);
      return filter;
    }
    createGain() {
      const ramps = [];
      const g = {
        ramps,
        gain: {
          setValueAtTime(v) { ramps.push(v); },
          linearRampToValueAtTime(v) { ramps.push(v); },
          exponentialRampToValueAtTime(v) { ramps.push(v); }
        },
        connect() {}
      };
      createdGains.push(g);
      return g;
    }
  }

  try {
    globalThis.window = { AudioContext: MockAudioContext };
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern) => {
        vibrateCalls.push(pattern);
        return true;
      }
    });

    const timer = TimerAudio.createRestTimerController({
      getSettings: () => ({ soundEnabled: true, soundVolume: 0.9, countdownBeepEnabled: true, vibrateEnabled: true })
    });

    timer.testAlert();
    assert.equal(resumed, true);
    assert.equal(createdOscs.length, 3);
    assert.equal(createdFilters.length, 3);
    assert.ok(createdOscs.every((o) => o.type === 'square'));
    assert.deepEqual(createdOscs.map((o) => o.freq), [880, 880, 1175]);
    assert.ok(createdGains.every((g) => Math.max(...g.ramps) >= 0.85));
    assert.deepEqual(vibrateCalls, [[300, 120, 300, 120, 500]]);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (origVibrate === undefined) delete navigator.vibrate;
    else Object.defineProperty(navigator, 'vibrate', { configurable: true, value: origVibrate });
  }
});

// 8. Smart Draft Sync & Manual Sync Checks
test('Store.syncDraftEntryWithExercise updates uncompleted sets, adjusts length, and protects completed sets', () => {
  // Growing sets with completed sets preserved
  const entryGrow = {
    exerciseId: 'ex-1-1',
    venue: '啞鈴',
    sets: [
      { weight: 14, reps: 10, rpe: 'easy', completed: true },
      { weight: 14, reps: 10, rpe: 'just_right', completed: false }
    ]
  };
  const statsGrow = Store.syncDraftEntryWithExercise(entryGrow, {
    venue: '健身房',
    defaultWeight: 42.5,
    defaultSets: 4,
    defaultReps: 8
  });
  assert.equal(entryGrow.venue, '健身房');
  assert.equal(entryGrow.sets.length, 4);
  assert.deepEqual(entryGrow.sets[0], { weight: 14, reps: 10, rpe: 'easy', completed: true });
  assert.deepEqual(entryGrow.sets[1], { weight: 42.5, reps: 8, rpe: 'just_right', completed: false });
  assert.deepEqual(entryGrow.sets[2], { weight: 42.5, reps: 8, rpe: 'just_right', completed: false });
  assert.deepEqual(entryGrow.sets[3], { weight: 42.5, reps: 8, rpe: 'just_right', completed: false });
  assert.equal(statsGrow.preservedCompleted, 1);
  assert.equal(statsGrow.added, 2);

  // Shrinking sets removes tail uncompleted sets but never deletes completed sets
  const entryShrink = {
    exerciseId: 'ex-1-1',
    venue: '啞鈴',
    sets: [
      { weight: 12, reps: 10, rpe: 'just_right', completed: true },
      { weight: 12, reps: 10, rpe: 'just_right', completed: false },
      { weight: 12, reps: 10, rpe: 'failure', completed: true },
      { weight: 12, reps: 10, rpe: 'just_right', completed: false }
    ]
  };
  const statsShrink = Store.syncDraftEntryWithExercise(entryShrink, {
    venue: '啞鈴',
    defaultWeight: 16,
    defaultSets: 2,
    defaultReps: 12
  });
  assert.equal(entryShrink.sets.length, 2);
  assert.equal(entryShrink.sets[0].completed, true);
  assert.equal(entryShrink.sets[0].weight, 12);
  assert.equal(entryShrink.sets[1].completed, true);
  assert.equal(entryShrink.sets[1].weight, 12);
  assert.equal(statsShrink.removed, 2);
  assert.equal(statsShrink.preservedCompleted, 2);
});

test('Store.updateExercise, syncExerciseInDraft, and syncAllExercisesInDraft persist synced draft to localStorage', () => {
  const prevLS = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };

  try {
    const store = Store.createStore();
    const draft = store.getOrCreateDraftForDay('day1');
    assert.ok(draft.exercises.length >= 2);

    const exId1 = draft.exercises[0].exerciseId;
    const exId2 = draft.exercises[1].exerciseId;

    // Complete set 0 on exId1 and tweak set 1 manually
    store.toggleSetCompleted(exId1, 0);
    store.updateSetField(exId1, 0, 'weight', 20, true);
    store.updateSetField(exId1, 1, 'weight', 99, true);

    // Tutorial-only update should NOT touch manually edited draft sets
    const tutRes = store.updateExercise(exId1, { youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', cues: 'New cue' });
    assert.equal(tutRes.draftSynced, false);
    assert.equal(store.getState().activeDraft.exercises[0].sets[1].weight, 99);

    // Template update auto-syncs uncompleted sets + length while preserving completed set 0
    const editRes = store.updateExercise(exId1, {
      defaultWeight: 18,
      defaultSets: 5,
      defaultReps: 12,
      metricUnit: 'seconds'
    });
    assert.equal(editRes.updated, true);
    assert.equal(editRes.draftSynced, true);

    const syncedEntry1 = store.getState().activeDraft.exercises[0];
    assert.equal(syncedEntry1.sets.length, 5);
    assert.equal(syncedEntry1.sets[0].completed, true);
    assert.equal(syncedEntry1.sets[0].weight, 20);
    assert.equal(syncedEntry1.sets[1].weight, 18);
    assert.equal(syncedEntry1.sets[1].reps, 12);
    assert.equal(syncedEntry1.sets[4].weight, 18);

    // Verify persisted in localStorage
    const saved = JSON.parse(globalThis.localStorage.getItem(Constants.STORAGE_KEY));
    assert.equal(saved.activeDraft.exercises[0].sets.length, 5);
    assert.equal(saved.activeDraft.exercises[0].sets[1].weight, 18);

    // Manual drift on exId1 and exId2, then test single sync & full-day sync
    store.updateSetField(exId1, 2, 'reps', 99, true);
    store.updateSetField(exId2, 0, 'weight', 77, true);

    const singleSync = store.syncExerciseInDraft(exId1);
    assert.equal(singleSync.synced, true);
    assert.equal(store.getState().activeDraft.exercises[0].sets[2].reps, 12);
    assert.equal(store.getState().activeDraft.exercises[1].sets[0].weight, 77);

    const allSync = store.syncAllExercisesInDraft();
    assert.equal(allSync.syncedCount, draft.exercises.length);
    const ex2 = store.getState().exercises.find((e) => e.id === exId2);
    assert.equal(store.getState().activeDraft.exercises[1].sets[0].weight, ex2.defaultWeight);
    // Completed set 0 on exId1 still preserved after syncAllExercisesInDraft
    assert.equal(store.getState().activeDraft.exercises[0].sets[0].weight, 20);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

// 9. Background Keep-Alive, Absolute Timestamp & Notification Checks
test('Constants and Storage preserve notificationsEnabled setting', () => {
  assert.equal(Constants.DEFAULT_SETTINGS.notificationsEnabled, true);

  const normalizedOff = Storage.normalizeState(
    {
      settings: { notificationsEnabled: false },
      exercises: [],
      logs: [],
      cycle: { currentSlotIndex: 0, cycleNumber: 1, slotScheduledDate: '2026-12-16' }
    },
    '2026-12-16'
  );
  assert.equal(normalizedOff.settings.notificationsEnabled, false);

  const roundTrip = Storage.parseAndValidateBackup(Storage.exportBackupJson(normalizedOff), '2026-12-16');
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.state.settings.notificationsEnabled, false);
});

test('TimerAudio.SILENT_WAV_DATA_URI is a valid 8kHz mono 8-bit silent WAV', () => {
  assert.ok(TimerAudio.SILENT_WAV_DATA_URI.startsWith('data:audio/wav;base64,'));
  const b64 = TimerAudio.SILENT_WAV_DATA_URI.slice('data:audio/wav;base64,'.length);
  const buf = Buffer.from(b64, 'base64');
  assert.equal(buf.length, 2044);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.readUInt32LE(4), 2036);
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  assert.equal(buf.toString('ascii', 12, 16), 'fmt ');
  assert.equal(buf.readUInt16LE(20), 1); // PCM
  assert.equal(buf.readUInt16LE(22), 1); // mono
  assert.equal(buf.readUInt32LE(24), 8000); // 8000Hz
  assert.equal(buf.readUInt16LE(34), 8); // 8-bit
  assert.equal(buf.toString('ascii', 36, 40), 'data');
  assert.equal(buf.readUInt32LE(40), 2000);
  for (let i = 44; i < buf.length; i += 1) {
    assert.equal(buf[i], 0x80);
  }
});

test('TimerAudio uses absolute endTimeMs, silent WAV loop keep-alive, and background notifications', () => {
  const prevAudio = globalThis.Audio;
  const prevNotification = globalThis.Notification;
  const prevDocument = globalThis.document;
  const prevDateNow = Date.now;

  let nowMs = 1_700_000_000_000;
  Date.now = () => nowMs;

  let playCalls = 0;
  let pauseCalls = 0;
  let lastAudioEl = null;
  const sentNotifs = [];

  class MockAudio {
    constructor() {
      this.src = '';
      this.loop = false;
      this.volume = 1;
      this.currentTime = 0;
      lastAudioEl = this;
    }
    play() {
      playCalls += 1;
      return Promise.resolve();
    }
    pause() {
      pauseCalls += 1;
    }
  }

  class MockNotification {
    constructor(title, opts) {
      sentNotifs.push({ title, opts });
    }
  }
  MockNotification.permission = 'granted';

  try {
    globalThis.Audio = MockAudio;
    globalThis.Notification = MockNotification;
    globalThis.document = {
      hidden: false,
      visibilityState: 'visible',
      addEventListener() {}
    };

    const timer = TimerAudio.createRestTimerController({
      getSettings: () => ({
        soundEnabled: false,
        vibrateEnabled: false,
        notificationsEnabled: true
      })
    });

    // 1) Start sets absolute endTimeMs and starts silent keep-alive loop
    timer.start(30, '平胸啞鈴臥推');
    assert.equal(playCalls, 1);
    assert.equal(lastAudioEl.loop, true);
    assert.equal(lastAudioEl.src, TimerAudio.SILENT_WAV_DATA_URI);
    assert.equal(timer.getState().endTimeMs, nowMs + 30_000);

    // 2) Simulated freeze for 20s -> real remaining seconds reflects wall-clock elapsed time
    nowMs += 20_000;
    assert.equal(timer.getState().remainingSeconds, 10);

    // 3) Dismiss immediately stops silent keep-alive
    timer.dismiss();
    assert.equal(pauseCalls, 1);
    assert.equal(timer.getState().keepAliveActive, false);

    // 4) Background finish (document.hidden = true) pauses keep-alive & sends system notification
    timer.start(10, '深蹲');
    assert.equal(playCalls, 2);
    globalThis.document.hidden = true;
    nowMs += 10_000;
    timer.tick();
    assert.equal(pauseCalls, 2);
    assert.equal(sentNotifs.length, 1);
    assert.equal(sentNotifs[0].title, '⏱️ 休息結束！');
    assert.ok(sentNotifs[0].opts.body.includes('準備開始下一組訓練'));

    // 5) Foreground finish (document.hidden = false) should NOT send redundant notification
    globalThis.document.hidden = false;
    timer.start(10, '深蹲');
    nowMs += 10_000;
    timer.tick();
    assert.equal(sentNotifs.length, 1);
  } finally {
    Date.now = prevDateNow;
    if (prevAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = prevAudio;
    if (prevNotification === undefined) delete globalThis.Notification;
    else globalThis.Notification = prevNotification;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
});

// 10. Backfill / Retroactive Logging Tests
test('Store.saveBackfillWorkout sets isBackfilled, preserves cycle progress and activeDraft, and persists', () => {
  const prevLS = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
  try {
    const store = Store.createStore();
    const todayDraft = store.getOrCreateDraftForDay('day1');
    store.toggleSetCompleted(todayDraft.exercises[0].exerciseId, 0);
    const cycleBefore = JSON.parse(JSON.stringify(store.getState().cycle));
    const draftBefore = JSON.parse(JSON.stringify(store.getState().activeDraft));

    const pastDate = CycleEngine.addDays(CycleEngine.formatDateLocal(), -2);
    const res = store.saveBackfillWorkout({
      date: pastDate,
      dayId: 'day2',
      exercises: [
        {
          exerciseId: 'ex-2-1',
          venue: '啞鈴',
          sets: [
            { weight: 16, reps: 10, rpe: 'just_right', completed: true },
            { weight: 16, reps: 10, rpe: 'just_right', completed: true }
          ]
        }
      ]
    });

    assert.ok(res);
    assert.equal(res.logRecord.date, pastDate);
    assert.equal(res.logRecord.isBackfilled, true);
    assert.equal(res.logRecord.totalVolume, 320);

    // Cycle pointer and today's activeDraft MUST remain untouched
    assert.deepEqual(store.getState().cycle, cycleBefore);
    assert.deepEqual(store.getState().activeDraft, draftBefore);

    // Persisted in localStorage & round-trips through Storage export/import
    const exported = Storage.exportBackupJson(store.getState());
    const imported = Storage.parseAndValidateBackup(exported, CycleEngine.formatDateLocal());
    assert.equal(imported.ok, true);
    assert.equal(imported.state.logs.length, 1);
    assert.equal(imported.state.logs[0].isBackfilled, true);
    assert.equal(imported.state.logs[0].date, pastDate);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test('Store.findBackfillConflicts supports replace (merge/overwrite) and append modes', () => {
  const prevLS = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
  try {
    const store = Store.createStore();
    const targetDate = '2026-12-28';

    store.saveBackfillWorkout({
      date: targetDate,
      dayId: 'day1',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 14, reps: 10, rpe: 'just_right', completed: true }]
        }
      ]
    });

    const conflicts = store.findBackfillConflicts(targetDate, ['ex-1-1', 'ex-1-2']);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].exerciseId, 'ex-1-1');

    // Replace/merge mode: overwrites ex-1-1 and merges ex-1-2 into the same day without duplicate logs
    store.saveBackfillWorkout({
      date: targetDate,
      dayId: 'day1',
      conflictMode: 'replace',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 18, reps: 10, rpe: 'just_right', completed: true }]
        },
        {
          exerciseId: 'ex-1-2',
          venue: '啞鈴',
          sets: [{ weight: 12, reps: 10, rpe: 'just_right', completed: true }]
        }
      ]
    });

    const logsAfterReplace = store.getLogsByDate(targetDate);
    assert.equal(logsAfterReplace.length, 1);
    assert.equal(logsAfterReplace[0].exercises.length, 2);
    assert.equal(logsAfterReplace[0].totalVolume, 300);

    // Append mode: creates a separate second log record on the same date
    store.saveBackfillWorkout({
      date: targetDate,
      dayId: 'day1',
      conflictMode: 'append',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 20, reps: 5, rpe: 'failure', completed: true }]
        }
      ]
    });

    const logsAfterAppend = store.getLogsByDate(targetDate);
    assert.equal(logsAfterAppend.length, 2);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

test('AnalyticsEngine sorts chronologically by date and recalculates PRs after backfill and deleteLog', () => {
  const prevLS = globalThis.localStorage;
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
  try {
    const store = Store.createStore();

    // First log on 2026-12-25 with 16kg
    store.saveBackfillWorkout({
      date: '2026-12-25',
      dayId: 'day1',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 16, reps: 10, rpe: 'just_right', completed: true }]
        }
      ]
    });

    // Later backfill an OLDER date 2026-12-20 with 18kg (higher than 2026-12-25!)
    const olderRes = store.saveBackfillWorkout({
      date: '2026-12-20',
      dayId: 'day1',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 18, reps: 10, rpe: 'just_right', completed: true }]
        }
      ]
    });

    const history = AnalyticsEngine.getExerciseHistory(store.getState().logs, 'ex-1-1');
    assert.equal(history.length, 2);
    // Chronological order: 2026-12-20 must come BEFORE 2026-12-25
    assert.equal(history[0].date, '2026-12-20');
    assert.equal(history[1].date, '2026-12-25');
    // Neither is PR because 2026-12-20 is first (18kg), and 2026-12-25 (16kg) is lower
    assert.equal(history[0].isWeightPR, false);
    assert.equal(history[1].isWeightPR, false);

    // Add 2026-12-28 with 20kg -> should be WeightPR & VolumePR
    store.saveBackfillWorkout({
      date: '2026-12-28',
      dayId: 'day1',
      exercises: [
        {
          exerciseId: 'ex-1-1',
          venue: '啞鈴',
          sets: [{ weight: 20, reps: 10, rpe: 'just_right', completed: true }]
        }
      ]
    });
    const history3 = AnalyticsEngine.getExerciseHistory(store.getState().logs, 'ex-1-1');
    assert.equal(history3[2].isWeightPR, true);

    // Delete 2026-12-20 -> now 2026-12-25 (16kg) becomes the first baseline, 2026-12-28 remains PR
    assert.equal(store.deleteLog(olderRes.logRecord.id), true);
    const historyAfterDel = AnalyticsEngine.getExerciseHistory(store.getState().logs, 'ex-1-1');
    assert.equal(historyAfterDel.length, 2);
    assert.equal(historyAfterDel[0].date, '2026-12-25');
    assert.equal(historyAfterDel[1].isWeightPR, true);
  } finally {
    if (prevLS === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevLS;
  }
});

console.log(`\nAll ${passed} test suites passed.`);
