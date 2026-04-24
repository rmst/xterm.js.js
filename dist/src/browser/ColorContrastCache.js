/**
 * Copyright (c) 2017 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { TwoKeyMap } from "../common/MultiKeyMap.js";
class ColorContrastCache {
  constructor() {
    this._color = new TwoKeyMap();
    this._css = new TwoKeyMap();
  }
  setCss(bg, fg, value) {
    this._css.set(bg, fg, value);
  }
  getCss(bg, fg) {
    return this._css.get(bg, fg);
  }
  setColor(bg, fg, value) {
    this._color.set(bg, fg, value);
  }
  getColor(bg, fg) {
    return this._color.get(bg, fg);
  }
  clear() {
    this._color.clear();
    this._css.clear();
  }
}
export {
  ColorContrastCache
};
