(function (root) {
  'use strict';

  function createWakeLockController(onChange) {
    let sentinel = null;
    let desired = false;
    const supported =
      typeof navigator !== 'undefined' &&
      'wakeLock' in navigator &&
      typeof navigator.wakeLock.request === 'function';

    function notify() {
      if (typeof onChange === 'function') {
        onChange(getState());
      }
    }

    function getState() {
      return {
        supported,
        desired,
        active: Boolean(sentinel && !sentinel.released)
      };
    }

    async function request() {
      desired = true;
      if (!supported) {
        notify();
        return false;
      }
      if (sentinel && !sentinel.released) {
        notify();
        return true;
      }
      try {
        sentinel = await navigator.wakeLock.request('screen');
        sentinel.addEventListener('release', () => {
          sentinel = null;
          notify();
        });
        notify();
        return true;
      } catch {
        sentinel = null;
        notify();
        return false;
      }
    }

    async function release() {
      desired = false;
      if (sentinel) {
        try {
          await sentinel.release();
        } catch {
          // Ignore release errors
        }
        sentinel = null;
      }
      notify();
    }

    async function toggle() {
      if (desired && sentinel && !sentinel.released) {
        await release();
        return false;
      }
      return request();
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && desired) {
          request();
        }
      });
    }

    return {
      getState,
      request,
      release,
      toggle
    };
  }

  const WakeLock = { createWakeLockController };

  root.IronCycle = root.IronCycle || {};
  root.IronCycle.WakeLock = WakeLock;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WakeLock;
  }
})(typeof window !== 'undefined' ? window : globalThis);
