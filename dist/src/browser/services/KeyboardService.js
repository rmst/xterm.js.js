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
 * Copyright (c) 2025 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { evaluateKeyboardEvent } from "../../common/input/Keyboard.js";
import { KittyKeyboard, KittyKeyboardEventType, KittyKeyboardFlags } from "../../common/input/KittyKeyboard.js";
import { Win32InputMode } from "../../common/input/Win32InputMode.js";
import { isMac } from "../../common/Platform.js";
import { ICoreService, IOptionsService } from "../../common/services/Services.js";
let KeyboardService = class {
  constructor(_coreService, _optionsService) {
    this._coreService = _coreService;
    this._optionsService = _optionsService;
  }
  _getWin32InputMode() {
    this._win32InputMode ??= new Win32InputMode();
    return this._win32InputMode;
  }
  _getKittyKeyboard() {
    this._kittyKeyboard ??= new KittyKeyboard();
    return this._kittyKeyboard;
  }
  evaluateKeyDown(event) {
    if (this.useWin32InputMode) {
      return this._getWin32InputMode().evaluateKeyboardEvent(event, true);
    }
    const kittyFlags = this._coreService.kittyKeyboard.flags;
    return this.useKitty ? this._getKittyKeyboard().evaluate(event, kittyFlags, event.repeat ? KittyKeyboardEventType.REPEAT : KittyKeyboardEventType.PRESS) : evaluateKeyboardEvent(event, this._coreService.decPrivateModes.applicationCursorKeys, isMac, this._optionsService.rawOptions.macOptionIsMeta);
  }
  evaluateKeyUp(event) {
    if (this.useWin32InputMode) {
      return this._getWin32InputMode().evaluateKeyboardEvent(event, false);
    }
    const kittyFlags = this._coreService.kittyKeyboard.flags;
    if (this.useKitty && kittyFlags & KittyKeyboardFlags.REPORT_EVENT_TYPES) {
      return this._getKittyKeyboard().evaluate(event, kittyFlags, KittyKeyboardEventType.RELEASE);
    }
    return void 0;
  }
  get useKitty() {
    const kittyFlags = this._coreService.kittyKeyboard.flags;
    return !!(this._optionsService.rawOptions.vtExtensions?.kittyKeyboard && KittyKeyboard.shouldUseProtocol(kittyFlags));
  }
  get useWin32InputMode() {
    return !!(this._optionsService.rawOptions.vtExtensions?.win32InputMode && this._coreService.decPrivateModes.win32InputMode);
  }
};
KeyboardService = __decorateClass([
  __decorateParam(0, ICoreService),
  __decorateParam(1, IOptionsService)
], KeyboardService);
export {
  KeyboardService
};
