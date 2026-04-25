/**
 * Copyright (c) 2026 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Minimal async helpers for xterm.js core.
 */
import { toDisposable } from "./Lifecycle.js";
function timeout(millis) {
  return new Promise((resolve) => setTimeout(resolve, millis));
}
function disposableTimeout(handler, timeout2 = 0, store) {
  const timer = setTimeout(() => {
    handler();
    if (store) {
      disposable.dispose();
    }
  }, timeout2);
  const disposable = toDisposable(() => {
    clearTimeout(timer);
  });
  store?.add(disposable);
  return disposable;
}
class TimeoutTimer {
  constructor() {
    this._token = -1;
    this._isDisposed = false;
  }
  dispose() {
    this.cancel();
    this._isDisposed = true;
  }
  cancel() {
    if (this._token !== -1) {
      clearTimeout(this._token);
      this._token = -1;
    }
  }
  cancelAndSet(runner, timeout2) {
    if (this._isDisposed) {
      throw new Error("Calling cancelAndSet on a disposed TimeoutTimer");
    }
    this.cancel();
    this._token = setTimeout(() => {
      this._token = -1;
      runner();
    }, timeout2);
  }
  setIfNotSet(runner, timeout2) {
    if (this._isDisposed) {
      throw new Error("Calling setIfNotSet on a disposed TimeoutTimer");
    }
    if (this._token !== -1) {
      return;
    }
    this._token = setTimeout(() => {
      this._token = -1;
      runner();
    }, timeout2);
  }
}
class IntervalTimer {
  constructor() {
    this._isDisposed = false;
  }
  cancel() {
    this._disposable?.dispose();
    this._disposable = void 0;
  }
  cancelAndSet(runner, interval, context = globalThis) {
    if (this._isDisposed) {
      throw new Error("Calling cancelAndSet on a disposed IntervalTimer");
    }
    this.cancel();
    const handle = context.setInterval(() => {
      runner();
    }, interval);
    this._disposable = {
      dispose: () => {
        context.clearInterval(handle);
        this._disposable = void 0;
      }
    };
  }
  dispose() {
    this.cancel();
    this._isDisposed = true;
  }
}
export {
  IntervalTimer,
  TimeoutTimer,
  disposableTimeout,
  timeout
};
