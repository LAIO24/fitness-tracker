(function (root) {
  'use strict';

  const FINISH_NOTES = [
    { freq: 880, offset: 0, duration: 0.18 },
    { freq: 880, offset: 0.28, duration: 0.18 },
    { freq: 1175, offset: 0.56, duration: 0.45 }
  ];

  const WARNING_NOTE = { freq: 660, duration: 0.1 };

  const FINISH_VIBRATE_PATTERN = [300, 120, 300, 120, 500];

  function clampVolume(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return 0.9;
    return Math.min(1, Math.max(0.1, num));
  }

  function createRestTimerController(options) {
    const opts = options || {};
    let audioCtx = null;
    let audioUnlocked = false;
    let intervalId = null;
    let totalSeconds = 60;
    let remainingSeconds = 0;
    let endTimeMs = 0;
    let running = false;
    let finished = false;
    let label = '';
    let lastWarningSecond = null;

    function getAudioCtx() {
      if (audioCtx) return audioCtx;
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      return audioCtx;
    }

    function unlockAudio() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        if (typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
      }
      if (!audioUnlocked && typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
        try {
          const buffer = ctx.createBuffer(1, 1, 22050);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(0);
          audioUnlocked = true;
        } catch {
          // Ignore unlock errors on restricted contexts
        }
      }
    }

    function withRunningContext(fn) {
      const ctx = getAudioCtx();
      if (!ctx) return;
      if ((ctx.state === 'suspended' || ctx.state === 'interrupted') && typeof ctx.resume === 'function') {
        ctx.resume().then(() => fn(ctx)).catch(() => {});
      } else {
        fn(ctx);
      }
    }

    function scheduleTone(ctx, { freq, startTime, duration, volume, type, filterFreq }) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, startTime);

      const peak = clampVolume(volume);
      const attack = Math.min(0.012, duration * 0.2);
      const release = Math.min(0.03, duration * 0.3);
      const holdEnd = Math.max(startTime + attack, startTime + duration - release);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + attack);
      gain.gain.setValueAtTime(peak, holdEnd);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      if (typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq || 2800, startTime);
        if (filter.Q && typeof filter.Q.setValueAtTime === 'function') {
          filter.Q.setValueAtTime(0.7, startTime);
        }
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }

    function playFinishAlert(volumeOverride) {
      const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
      const vol = clampVolume(volumeOverride !== undefined ? volumeOverride : cfg.soundVolume);
      withRunningContext((ctx) => {
        const now = (Number(ctx.currentTime) || 0) + 0.01;
        FINISH_NOTES.forEach((n) => {
          scheduleTone(ctx, {
            freq: n.freq,
            startTime: now + n.offset,
            duration: n.duration,
            volume: vol,
            type: 'square',
            filterFreq: 2800
          });
        });
      });
    }

    function playCountdownTick(volumeOverride) {
      const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
      const vol = Math.max(0.1, clampVolume(volumeOverride !== undefined ? volumeOverride : cfg.soundVolume) * 0.78);
      withRunningContext((ctx) => {
        const now = (Number(ctx.currentTime) || 0) + 0.005;
        scheduleTone(ctx, {
          freq: WARNING_NOTE.freq,
          startTime: now,
          duration: WARNING_NOTE.duration,
          volume: vol,
          type: 'triangle',
          filterFreq: 3200
        });
      });
    }

    function vibrate(pattern) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(pattern || FINISH_VIBRATE_PATTERN);
        } catch {
          // Ignore vibration permission errors
        }
      }
    }

    function emit() {
      if (typeof opts.onTick === 'function') {
        opts.onTick(getState());
      }
    }

    function stopInterval() {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    }

    function tick() {
      if (!running) return;
      const msLeft = endTimeMs - Date.now();
      const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
      if (secLeft !== remainingSeconds) {
        remainingSeconds = secLeft;
        if (msLeft > 0 && secLeft >= 1 && secLeft <= 3 && lastWarningSecond !== secLeft) {
          lastWarningSecond = secLeft;
          const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
          if (cfg.soundEnabled !== false && cfg.countdownBeepEnabled !== false) {
            playCountdownTick(cfg.soundVolume);
          }
        }
        emit();
      }
      if (msLeft <= 0) {
        running = false;
        finished = true;
        remainingSeconds = 0;
        lastWarningSecond = null;
        stopInterval();
        const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
        if (cfg.soundEnabled !== false) playFinishAlert(cfg.soundVolume);
        if (cfg.vibrateEnabled !== false) vibrate(FINISH_VIBRATE_PATTERN);
        if (typeof opts.onComplete === 'function') opts.onComplete(getState());
        emit();
      }
    }

    function start(seconds, exerciseLabel) {
      unlockAudio();
      const secs = Math.max(5, Math.round(Number(seconds) || 60));
      totalSeconds = secs;
      remainingSeconds = secs;
      endTimeMs = Date.now() + secs * 1000;
      running = true;
      finished = false;
      label = exerciseLabel || '';
      lastWarningSecond = null;
      stopInterval();
      intervalId = setInterval(tick, 150);
      emit();
    }

    function adjust(deltaSeconds) {
      if (!running && !finished) return;
      unlockAudio();
      if (finished) {
        if (deltaSeconds > 0) {
          start(deltaSeconds, label);
        }
        return;
      }
      endTimeMs = Math.max(Date.now() + 1000, endTimeMs + deltaSeconds * 1000);
      totalSeconds = Math.max(5, totalSeconds + deltaSeconds);
      if (Math.ceil((endTimeMs - Date.now()) / 1000) > 3) {
        lastWarningSecond = null;
      }
      tick();
      emit();
    }

    function dismiss() {
      running = false;
      finished = false;
      remainingSeconds = 0;
      lastWarningSecond = null;
      stopInterval();
      emit();
    }

    function testAlert() {
      unlockAudio();
      const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
      playFinishAlert(cfg.soundVolume);
      if (cfg.vibrateEnabled !== false) {
        vibrate(FINISH_VIBRATE_PATTERN);
      }
    }

    function getState() {
      return {
        visible: running || finished,
        running,
        finished,
        totalSeconds,
        remainingSeconds,
        label
      };
    }

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && running) {
          unlockAudio();
          tick();
        }
      });
    }

    return {
      start,
      adjust,
      dismiss,
      unlockAudio,
      testAlert,
      getState
    };
  }

  const TimerAudio = {
    createRestTimerController,
    FINISH_NOTES,
    WARNING_NOTE,
    FINISH_VIBRATE_PATTERN
  };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.TimerAudio = TimerAudio;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TimerAudio;
  }
})(typeof window !== 'undefined' ? window : globalThis);
