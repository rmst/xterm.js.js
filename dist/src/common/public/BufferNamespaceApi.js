/**
 * Copyright (c) 2021 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { BufferApiView } from "./BufferApiView.js";
import { Disposable } from "../Lifecycle.js";
import { Emitter } from "../Event.js";
class BufferNamespaceApi extends Disposable {
  constructor(_core) {
    super();
    this._core = _core;
    this._onBufferChange = this._register(new Emitter());
    this.onBufferChange = this._onBufferChange.event;
    this._normal = new BufferApiView(this._core.buffers.normal, "normal");
    this._alternate = new BufferApiView(this._core.buffers.alt, "alternate");
    this._core.buffers.onBufferActivate(() => this._onBufferChange.fire(this.active));
  }
  get active() {
    if (this._core.buffers.active === this._core.buffers.normal) {
      return this.normal;
    }
    if (this._core.buffers.active === this._core.buffers.alt) {
      return this.alternate;
    }
    throw new Error("Active buffer is neither normal nor alternate");
  }
  get normal() {
    return this._normal.init(this._core.buffers.normal);
  }
  get alternate() {
    return this._alternate.init(this._core.buffers.alt);
  }
}
export {
  BufferNamespaceApi
};
