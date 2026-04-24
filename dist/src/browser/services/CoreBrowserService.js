/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { Emitter, EventUtils } from "../../common/Event.js";
import { addDisposableListener } from "../Dom.js";
import { Disposable, MutableDisposable, toDisposable } from "../../common/Lifecycle.js";
class CoreBrowserService extends Disposable {
  constructor(_textarea, _window, mainDocument) {
    super();
    this._textarea = _textarea;
    this._window = _window;
    this.mainDocument = mainDocument;
    this._isFocused = false;
    this._cachedIsFocused = void 0;
    this._onDprChange = this._register(new Emitter());
    this.onDprChange = this._onDprChange.event;
    this._onWindowChange = this._register(new Emitter());
    this.onWindowChange = this._onWindowChange.event;
    this._screenDprMonitor = this._register(new ScreenDprMonitor(this._window));
    this._register(this.onWindowChange((w) => this._screenDprMonitor.setWindow(w)));
    this._register(EventUtils.forward(this._screenDprMonitor.onDprChange, this._onDprChange));
    this._register(addDisposableListener(this._textarea, "focus", () => this._isFocused = true));
    this._register(addDisposableListener(this._textarea, "blur", () => this._isFocused = false));
  }
  get window() {
    return this._window;
  }
  set window(value) {
    if (this._window !== value) {
      this._window = value;
      this._onWindowChange.fire(this._window);
    }
  }
  get dpr() {
    return this.window.devicePixelRatio;
  }
  get isFocused() {
    if (this._cachedIsFocused === void 0) {
      this._cachedIsFocused = this._isFocused && this._textarea.ownerDocument.hasFocus();
      queueMicrotask(() => this._cachedIsFocused = void 0);
    }
    return this._cachedIsFocused;
  }
}
class ScreenDprMonitor extends Disposable {
  constructor(_parentWindow) {
    super();
    this._parentWindow = _parentWindow;
    this._windowResizeListener = this._register(new MutableDisposable());
    this._onDprChange = this._register(new Emitter());
    this.onDprChange = this._onDprChange.event;
    this._outerListener = () => this._setDprAndFireIfDiffers();
    this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio;
    this._updateDpr();
    this._setWindowResizeListener();
    this._register(toDisposable(() => this.clearListener()));
  }
  setWindow(parentWindow) {
    this._parentWindow = parentWindow;
    this._setWindowResizeListener();
    this._setDprAndFireIfDiffers();
  }
  _setWindowResizeListener() {
    this._windowResizeListener.value = addDisposableListener(this._parentWindow, "resize", () => this._setDprAndFireIfDiffers());
  }
  _setDprAndFireIfDiffers() {
    if (this._parentWindow.devicePixelRatio !== this._currentDevicePixelRatio) {
      this._onDprChange.fire(this._parentWindow.devicePixelRatio);
    }
    this._updateDpr();
  }
  _updateDpr() {
    if (!this._outerListener) {
      return;
    }
    this._resolutionMediaMatchList?.removeListener(this._outerListener);
    this._currentDevicePixelRatio = this._parentWindow.devicePixelRatio;
    this._resolutionMediaMatchList = this._parentWindow.matchMedia(`screen and (resolution: ${this._parentWindow.devicePixelRatio}dppx)`);
    this._resolutionMediaMatchList.addListener(this._outerListener);
  }
  clearListener() {
    if (!this._resolutionMediaMatchList || !this._outerListener) {
      return;
    }
    this._resolutionMediaMatchList.removeListener(this._outerListener);
    this._resolutionMediaMatchList = void 0;
    this._outerListener = void 0;
  }
}
export {
  CoreBrowserService
};
