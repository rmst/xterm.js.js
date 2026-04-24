/**
 * Copyright (c) 2021 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { BufferLineApiView } from "./BufferLineApiView.js";
import { CellData } from "../buffer/CellData.js";
class BufferApiView {
  constructor(_buffer, type) {
    this._buffer = _buffer;
    this.type = type;
  }
  init(buffer) {
    this._buffer = buffer;
    return this;
  }
  get cursorY() {
    return this._buffer.y;
  }
  get cursorX() {
    return this._buffer.x;
  }
  get viewportY() {
    return this._buffer.ydisp;
  }
  get baseY() {
    return this._buffer.ybase;
  }
  get length() {
    return this._buffer.lines.length;
  }
  getLine(y) {
    const line = this._buffer.lines.get(y);
    if (!line) {
      return void 0;
    }
    return new BufferLineApiView(line);
  }
  getNullCell() {
    return new CellData();
  }
}
export {
  BufferApiView
};
