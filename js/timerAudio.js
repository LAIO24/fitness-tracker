(function (root) {
  'use strict';

  function createRestTimerController(options) {
    const opts = options || {};
    let audioCtx = null;
    let intervalId = null;
    let totalSeconds = 60;
    let remainingSeconds = 0;
    let endTimeMs = 0;
    let running = false;
    let finished = false;
    let label = '';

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
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    }

    function playBeep() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const notes = [880, 1046.5, 1318.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);
        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.24, now + idx * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.15);
      });
    }

    function vibrate() {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([180, 80, 180, 80, 260]);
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
        emit();
      }
      if (msLeft <= 0) {
        running = false;
        finished = true;
        remainingSeconds = 0;
        stopInterval();
        const cfg = typeof opts.getSettings === 'function' ? opts.getSettings() : {};
        if (cfg.soundEnabled !== false) playBeep();
        if (cfg.vibrateEnabled !== false) vibrate();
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
      stopInterval();
      intervalId = setInterval(tick, 250);
      emit();
    }

    function adjust(deltaSeconds) {
      if (!running && !finished) return;
      if (finished) {
        if (deltaSeconds > 0) {
          start(deltaSeconds, label);
        }
        return;
      }
      endTimeMs = Math.max(Date.now() + 1000, endTimeMs + deltaSeconds * 1000);
      totalSeconds = Math.max(5, totalSeconds + deltaSeconds);
      tick();
      emit();
    }

    function dismiss() {
      running = false;
      finished = false;
      remainingSeconds = 0;
      stopInterval();
      emit();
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

    return {
      start,
      adjust,
      dismiss,
      unlockAudio,
      getState
    };
  }

  const TimerAudio = { createRestTimerController };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.TimerAudio = TimerAudio;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TimerAudio;
  }
})(typeof window !== 'undefined' ? window : globalThis);
