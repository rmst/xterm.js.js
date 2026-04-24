/**
 * Copyright (c) 2024-2026 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * Minimal event utilities for xterm.js core.
 * Simplified from VS Code's event.ts - no leak detection/profiling.
 */
import { DisposableStore, toDisposable } from "./Lifecycle.js";
class Emitter {
  constructor() {
    this._listeners = [];
    this._disposed = false;
  }
  get event() {
    if (this._event) {
      return this._event;
    }
    this._event = (listener, thisArgs, disposables) => {
      if (this._disposed) {
        return toDisposable(() => {
        });
      }
      const entry = { fn: listener, thisArgs };
      this._listeners.push(entry);
      const result = toDisposable(() => {
        const idx = this._listeners.indexOf(entry);
        if (idx !== -1) {
          this._listeners.splice(idx, 1);
        }
      });
      if (disposables) {
        if (Array.isArray(disposables)) {
          disposables.push(result);
        } else {
          disposables.add(result);
        }
      }
      return result;
    };
    return this._event;
  }
  fire(event) {
    if (this._disposed) {
      return;
    }
    switch (this._listeners.length) {
      case 0:
        return;
      case 1: {
        const { fn, thisArgs } = this._listeners[0];
        fn.call(thisArgs, event);
        return;
      }
      default: {
        const listeners = this._listeners.slice();
        for (const { fn, thisArgs } of listeners) {
          fn.call(thisArgs, event);
        }
      }
    }
  }
  dispose() {
    if (this._disposed) {
      return;
    }
    this._disposed = true;
    this._listeners.length = 0;
  }
}
var EventUtils;
((EventUtils2) => {
  function forward(from, to) {
    return from((e) => to.fire(e));
  }
  EventUtils2.forward = forward;
  function map(event, map2) {
    return (listener, thisArgs, disposables) => {
      return event((i) => listener.call(thisArgs, map2(i)), void 0, disposables);
    };
  }
  EventUtils2.map = map;
  function any(...events) {
    return (listener, thisArgs, disposables) => {
      const store = new DisposableStore();
      for (const event of events) {
        store.add(event((e) => listener.call(thisArgs, e)));
      }
      if (disposables) {
        if (Array.isArray(disposables)) {
          disposables.push(store);
        } else {
          disposables.add(store);
        }
      }
      return store;
    };
  }
  EventUtils2.any = any;
  function runAndSubscribe(event, handler, initial) {
    handler(initial);
    return event((e) => handler(e));
  }
  EventUtils2.runAndSubscribe = runAndSubscribe;
})(EventUtils || (EventUtils = {}));
export {
  Emitter,
  EventUtils
};
