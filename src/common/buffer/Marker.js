/**
 * Copyright (c) 2018 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { Emitter } from "../Event.js";
import { dispose } from "../Lifecycle.js";
const _Marker = class _Marker {
  constructor(line) {
    this.line = line;
    this.isDisposed = false;
    this._disposables = [];
    this._id = _Marker._nextId++;
    this._onDispose = this.register(new Emitter());
    this.onDispose = this._onDispose.event;
  }
  get id() {
    return this._id;
  }
  dispose() {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.line = -1;
    this._onDispose.fire();
    dispose(this._disposables);
    this._disposables.length = 0;
  }
  register(disposable) {
    this._disposables.push(disposable);
    return disposable;
  }
};
_Marker._nextId = 1;
let Marker = _Marker;
export {
  Marker
};
