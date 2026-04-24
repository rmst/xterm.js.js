/**
 * Copyright (c) 2021 The xterm.js authors. All rights reserved.
 * @license MIT
 */
class UnicodeApi {
  constructor(_core) {
    this._core = _core;
  }
  register(provider) {
    this._core.unicodeService.register(provider);
  }
  get versions() {
    return this._core.unicodeService.versions;
  }
  get activeVersion() {
    return this._core.unicodeService.activeVersion;
  }
  set activeVersion(version) {
    this._core.unicodeService.activeVersion = version;
  }
}
export {
  UnicodeApi
};
