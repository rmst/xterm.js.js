/**
 * Copyright (c) 2022 The xterm.js authors. All rights reserved.
 * @license MIT
 */
class TwoKeyMap {
  constructor() {
    this._data = {};
  }
  set(first, second, value) {
    if (!this._data[first]) {
      this._data[first] = {};
    }
    this._data[first][second] = value;
  }
  get(first, second) {
    return this._data[first] ? this._data[first][second] : void 0;
  }
  clear() {
    this._data = {};
  }
}
class FourKeyMap {
  constructor() {
    this._data = new TwoKeyMap();
  }
  set(first, second, third, fourth, value) {
    if (!this._data.get(first, second)) {
      this._data.set(first, second, new TwoKeyMap());
    }
    this._data.get(first, second).set(third, fourth, value);
  }
  get(first, second, third, fourth) {
    return this._data.get(first, second)?.get(third, fourth);
  }
  clear() {
    this._data.clear();
  }
}
export {
  FourKeyMap,
  TwoKeyMap
};
