var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __decorateClass = (decorators, target, key, kind) => {
  var result = kind > 1 ? void 0 : kind ? __getOwnPropDesc(target, key) : target;
  for (var i = decorators.length - 1, decorator; i >= 0; i--)
    if (decorator = decorators[i])
      result = (kind ? decorator(target, key, result) : decorator(result)) || result;
  if (kind && result) __defProp(target, key, result);
  return result;
};
var __decorateParam = (index, decorator) => (target, key) => decorator(target, key, index);
/**
 * Copyright (c) 2022 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { css } from "../Color.js";
import { Disposable, DisposableStore, toDisposable } from "../Lifecycle.js";
import { ILogService } from "./Services.js";
import { SortedList } from "../SortedList.js";
import { Emitter } from "../Event.js";
let $xmin = 0;
let $xmax = 0;
let $ymin = 0;
let $ymax = 0;
let DecorationService = class extends Disposable {
  constructor(_logService) {
    super();
    this._logService = _logService;
    this._onDecorationRegistered = this._register(new Emitter());
    this.onDecorationRegistered = this._onDecorationRegistered.event;
    this._onDecorationRemoved = this._register(new Emitter());
    this.onDecorationRemoved = this._onDecorationRemoved.event;
    this._decorations = new SortedList((e) => e?.marker.line, this._logService);
    this._register(toDisposable(() => this.reset()));
  }
  get decorations() {
    return this._decorations.values();
  }
  registerDecoration(options) {
    if (options.marker.isDisposed) {
      return void 0;
    }
    const decoration = new Decoration(options);
    if (decoration) {
      const markerDispose = decoration.marker.onDispose(() => decoration.dispose());
      const listener = decoration.onDispose(() => {
        listener.dispose();
        if (decoration) {
          if (this._decorations.delete(decoration)) {
            this._onDecorationRemoved.fire(decoration);
          }
          markerDispose.dispose();
        }
      });
      this._decorations.insert(decoration);
      this._onDecorationRegistered.fire(decoration);
    }
    return decoration;
  }
  reset() {
    for (const d of this._decorations.values()) {
      d.dispose();
    }
    this._decorations.clear();
  }
  *getDecorationsAtCell(x, line, layer) {
    let xmin = 0;
    let xmax = 0;
    let ymin = 0;
    let ymax = 0;
    for (const d of this._decorations.values()) {
      ymin = d.marker.line;
      ymax = ymin + (d.options.height ?? 1);
      if (line < ymin || line >= ymax) {
        continue;
      }
      xmin = d.options.x ?? 0;
      xmax = xmin + (d.options.width ?? 1);
      if (x >= xmin && x < xmax && (!layer || (d.options.layer ?? "bottom") === layer)) {
        yield d;
      }
    }
  }
  forEachDecorationAtCell(x, line, layer, callback) {
    for (const d of this._decorations.values()) {
      $ymin = d.marker.line;
      $ymax = $ymin + (d.options.height ?? 1);
      if (line < $ymin || line >= $ymax) {
        continue;
      }
      $xmin = d.options.x ?? 0;
      $xmax = $xmin + (d.options.width ?? 1);
      if (x >= $xmin && x < $xmax && (!layer || (d.options.layer ?? "bottom") === layer)) {
        callback(d);
      }
    }
  }
};
DecorationService = __decorateClass([
  __decorateParam(0, ILogService)
], DecorationService);
class Decoration extends DisposableStore {
  constructor(options) {
    super();
    this.options = options;
    this.onRenderEmitter = this.add(new Emitter());
    this.onRender = this.onRenderEmitter.event;
    this._onDispose = this.add(new Emitter());
    this.onDispose = this._onDispose.event;
    this._cachedBg = null;
    this._cachedFg = null;
    this.marker = options.marker;
    if (this.options.overviewRulerOptions && !this.options.overviewRulerOptions.position) {
      this.options.overviewRulerOptions.position = "full";
    }
  }
  get backgroundColorRGB() {
    if (this._cachedBg === null) {
      if (this.options.backgroundColor) {
        this._cachedBg = css.toColor(this.options.backgroundColor);
      } else {
        this._cachedBg = void 0;
      }
    }
    return this._cachedBg;
  }
  get foregroundColorRGB() {
    if (this._cachedFg === null) {
      if (this.options.foregroundColor) {
        this._cachedFg = css.toColor(this.options.foregroundColor);
      } else {
        this._cachedFg = void 0;
      }
    }
    return this._cachedFg;
  }
  dispose() {
    this._onDispose.fire();
    super.dispose();
  }
}
export {
  DecorationService
};
