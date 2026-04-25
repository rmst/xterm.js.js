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
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { clone } from "../Clone.js";
import { Disposable } from "../Lifecycle.js";
import { IBufferService, ILogService, IOptionsService } from "./Services.js";
import { Emitter } from "../Event.js";
const DEFAULT_MODES = Object.freeze({
  insertMode: false
});
const DEFAULT_DEC_PRIVATE_MODES = Object.freeze({
  applicationCursorKeys: false,
  applicationKeypad: false,
  bracketedPasteMode: false,
  colorSchemeUpdates: false,
  cursorBlink: void 0,
  cursorStyle: void 0,
  origin: false,
  reverseWraparound: false,
  sendFocus: false,
  synchronizedOutput: false,
  win32InputMode: false,
  wraparound: true
  // defaults: xterm - true, vt100 - false
});
const DEFAULT_KITTY_KEYBOARD_STATE = () => ({
  flags: 0,
  mainFlags: 0,
  altFlags: 0,
  mainStack: [],
  altStack: []
});
let CoreService = class extends Disposable {
  constructor(_bufferService, _logService, _optionsService) {
    super();
    this._bufferService = _bufferService;
    this._logService = _logService;
    this._optionsService = _optionsService;
    this.isCursorHidden = false;
    this._onData = this._register(new Emitter());
    this.onData = this._onData.event;
    this._onUserInput = this._register(new Emitter());
    this.onUserInput = this._onUserInput.event;
    this._onBinary = this._register(new Emitter());
    this.onBinary = this._onBinary.event;
    this._onRequestScrollToBottom = this._register(new Emitter());
    this.onRequestScrollToBottom = this._onRequestScrollToBottom.event;
    this.isCursorInitialized = _optionsService.rawOptions.showCursorImmediately ?? false;
    this.modes = clone(DEFAULT_MODES);
    this.decPrivateModes = clone(DEFAULT_DEC_PRIVATE_MODES);
    this.kittyKeyboard = DEFAULT_KITTY_KEYBOARD_STATE();
  }
  reset() {
    this.modes = clone(DEFAULT_MODES);
    this.decPrivateModes = clone(DEFAULT_DEC_PRIVATE_MODES);
    this.kittyKeyboard = DEFAULT_KITTY_KEYBOARD_STATE();
  }
  triggerDataEvent(data, wasUserInput = false) {
    if (this._optionsService.rawOptions.disableStdin) {
      return;
    }
    const buffer = this._bufferService.buffer;
    if (wasUserInput && this._optionsService.rawOptions.scrollOnUserInput && buffer.ybase !== buffer.ydisp) {
      this._onRequestScrollToBottom.fire();
    }
    if (wasUserInput) {
      this._onUserInput.fire();
    }
    this._logService.debug(`sending data "${data}"`);
    this._logService.trace(`sending data (codes)`, () => data.split("").map((e) => e.charCodeAt(0)));
    this._onData.fire(data);
  }
  triggerBinaryEvent(data) {
    if (this._optionsService.rawOptions.disableStdin) {
      return;
    }
    this._logService.debug(`sending binary "${data}"`);
    this._logService.trace(`sending binary (codes)`, () => data.split("").map((e) => e.charCodeAt(0)));
    this._onBinary.fire(data);
  }
};
CoreService = __decorateClass([
  __decorateParam(0, IBufferService),
  __decorateParam(1, ILogService),
  __decorateParam(2, IOptionsService)
], CoreService);
export {
  CoreService
};
