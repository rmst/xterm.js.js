/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
class CharsetService {
  constructor() {
    this.glevel = 0;
    this._charsets = [];
  }
  get charsets() {
    return this._charsets;
  }
  reset() {
    this.charset = void 0;
    this._charsets = [];
    this.glevel = 0;
  }
  setgLevel(g) {
    this.glevel = g;
    this.charset = this._charsets[g];
  }
  setgCharset(g, charset) {
    this._charsets[g] = charset;
    if (this.glevel === g) {
      this.charset = charset;
    }
  }
}
export {
  CharsetService
};
