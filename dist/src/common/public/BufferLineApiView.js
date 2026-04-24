/**
 * Copyright (c) 2021 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { CellData } from "../buffer/CellData.js";
class BufferLineApiView {
  constructor(_line) {
    this._line = _line;
  }
  get isWrapped() {
    return this._line.isWrapped;
  }
  get length() {
    return this._line.length;
  }
  getCell(x, cell) {
    if (x < 0 || x >= this._line.length) {
      return void 0;
    }
    if (cell) {
      this._line.loadCell(x, cell);
      return cell;
    }
    return this._line.loadCell(x, new CellData());
  }
  translateToString(trimRight, startColumn, endColumn) {
    return this._line.translateToString(trimRight, startColumn, endColumn);
  }
}
export {
  BufferLineApiView
};
