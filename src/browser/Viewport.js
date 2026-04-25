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
 * Copyright (c) 2024 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { ICoreBrowserService, IRenderService, IThemeService } from "./services/Services.js";
import { ViewportConstants } from "./shared/Constants.js";
import { Disposable, toDisposable } from "../common/Lifecycle.js";
import { IBufferService, ICoreMouseService, IOptionsService } from "../common/services/Services.js";
import { CoreMouseEventType } from "../common/Types.js";
import { addDisposableListener, scheduleAtNextAnimationFrame } from "./Dom.js";
import { SmoothScrollableElement } from "./scrollable/scrollableElement.js";
import { Emitter, EventUtils } from "../common/Event.js";
import { Scrollable, ScrollbarVisibility } from "./scrollable/scrollable.js";
import { Gesture, EventType as GestureEventType } from "./scrollable/touch.js";
let Viewport = class extends Disposable {
  constructor(element, screenElement, _bufferService, coreBrowserService, coreMouseService, themeService, _optionsService, _renderService) {
    super();
    this._bufferService = _bufferService;
    this._optionsService = _optionsService;
    this._renderService = _renderService;
    this._onRequestScrollLines = this._register(new Emitter());
    this.onRequestScrollLines = this._onRequestScrollLines.event;
    this._isSyncing = false;
    this._isHandlingScroll = false;
    this._suppressOnScrollHandler = false;
    const scrollable = this._register(new Scrollable({
      forceIntegerValues: false,
      smoothScrollDuration: this._optionsService.rawOptions.smoothScrollDuration,
      // This is used over `IRenderService.addRefreshCallback` since it can be canceled
      scheduleAtNextAnimationFrame: (cb) => scheduleAtNextAnimationFrame(coreBrowserService.window, cb)
    }));
    this._register(this._optionsService.onSpecificOptionChange("smoothScrollDuration", () => {
      scrollable.setSmoothScrollDuration(this._optionsService.rawOptions.smoothScrollDuration);
    }));
    this._scrollableElement = this._register(new SmoothScrollableElement(screenElement, {
      vertical: ScrollbarVisibility.AUTO,
      horizontal: ScrollbarVisibility.HIDDEN,
      useShadows: false,
      mouseWheelSmoothScroll: true,
      verticalHasArrows: this._optionsService.rawOptions.scrollbar?.showArrows ?? false,
      ...this._getChangeOptions()
    }, scrollable));
    this._register(this._optionsService.onMultipleOptionChange([
      "scrollSensitivity",
      "fastScrollSensitivity",
      "scrollbar"
    ], () => this._scrollableElement.updateOptions(this._getChangeOptions())));
    this._register(coreMouseService.onProtocolChange((type) => {
      this._scrollableElement.updateOptions({
        handleMouseWheel: !(type & CoreMouseEventType.WHEEL)
      });
    }));
    this._scrollableElement.setScrollDimensions({ height: 0, scrollHeight: 0 });
    this._register(EventUtils.runAndSubscribe(themeService.onChangeColors, () => {
      element.style.backgroundColor = themeService.colors.background.css;
      this._scrollableElement.getDomNode().style.backgroundColor = themeService.colors.background.css;
    }));
    element.appendChild(this._scrollableElement.getDomNode());
    this._register(toDisposable(() => this._scrollableElement.getDomNode().remove()));
    this._styleElement = coreBrowserService.mainDocument.createElement("style");
    screenElement.appendChild(this._styleElement);
    this._register(toDisposable(() => this._styleElement.remove()));
    this._register(EventUtils.runAndSubscribe(themeService.onChangeColors, () => {
      this._styleElement.textContent = [
        `.xterm .xterm-scrollable-element > .xterm-scrollbar > .xterm-slider {`,
        `  background: ${themeService.colors.scrollbarSliderBackground.css};`,
        `}`,
        `.xterm .xterm-scrollable-element > .xterm-scrollbar > .xterm-slider:hover {`,
        `  background: ${themeService.colors.scrollbarSliderHoverBackground.css};`,
        `}`,
        `.xterm .xterm-scrollable-element > .xterm-scrollbar > .xterm-slider.xterm-active {`,
        `  background: ${themeService.colors.scrollbarSliderActiveBackground.css};`,
        `}`
      ].join("\n");
    }));
    this._register(this._bufferService.onResize(() => this.queueSync()));
    this._register(this._bufferService.buffers.onBufferActivate(() => {
      this._latestYDisp = void 0;
      this.queueSync();
    }));
    this._register(this._bufferService.onScroll(() => this._sync()));
    this._register(this._scrollableElement.onScroll((e) => this._handleScroll(e)));
    this._register(Gesture.addTarget(screenElement));
    this._register(addDisposableListener(screenElement, GestureEventType.CHANGE, (e) => this._handleGestureChange(e)));
  }
  scrollLines(disp) {
    const pos = this._scrollableElement.getScrollPosition();
    this._scrollableElement.setScrollPosition({
      reuseAnimation: true,
      scrollTop: pos.scrollTop + disp * this._renderService.dimensions.css.cell.height
    });
  }
  scrollToLine(line, disableSmoothScroll) {
    if (disableSmoothScroll) {
      this._latestYDisp = line;
    }
    this._scrollableElement.setScrollPosition({
      reuseAnimation: !disableSmoothScroll,
      scrollTop: line * this._renderService.dimensions.css.cell.height
    });
  }
  _getChangeOptions() {
    const showScrollbar = this._optionsService.rawOptions.scrollbar?.showScrollbar ?? true;
    const showArrows = this._optionsService.rawOptions.scrollbar?.showArrows ?? false;
    const verticalScrollbarSize = showScrollbar ? this._optionsService.rawOptions.scrollbar?.width ?? ViewportConstants.DEFAULT_SCROLL_BAR_WIDTH : 0;
    return {
      mouseWheelScrollSensitivity: this._optionsService.rawOptions.scrollSensitivity,
      fastScrollSensitivity: this._optionsService.rawOptions.fastScrollSensitivity,
      vertical: showScrollbar ? ScrollbarVisibility.AUTO : ScrollbarVisibility.HIDDEN,
      verticalScrollbarSize,
      verticalHasArrows: showArrows
    };
  }
  queueSync(ydisp) {
    if (ydisp !== void 0) {
      this._latestYDisp = ydisp;
    }
    if (this._queuedAnimationFrame !== void 0) {
      return;
    }
    this._queuedAnimationFrame = this._renderService.addRefreshCallback(() => {
      this._queuedAnimationFrame = void 0;
      this._sync(this._latestYDisp);
    });
  }
  _sync(ydisp = this._bufferService.buffer.ydisp) {
    if (!this._renderService || this._isSyncing) {
      return;
    }
    this._isSyncing = true;
    this._suppressOnScrollHandler = true;
    this._scrollableElement.setScrollDimensions({
      height: this._renderService.dimensions.css.canvas.height,
      scrollHeight: this._renderService.dimensions.css.cell.height * this._bufferService.buffer.lines.length
    });
    this._suppressOnScrollHandler = false;
    if (ydisp !== this._latestYDisp) {
      this._scrollableElement.setScrollPosition({
        scrollTop: ydisp * this._renderService.dimensions.css.cell.height
      });
    }
    this._isSyncing = false;
  }
  _handleScroll(e) {
    if (!this._renderService) {
      return;
    }
    if (this._isHandlingScroll || this._suppressOnScrollHandler) {
      return;
    }
    this._isHandlingScroll = true;
    const newRow = Math.round(e.scrollTop / this._renderService.dimensions.css.cell.height);
    const diff = newRow - this._bufferService.buffer.ydisp;
    if (diff !== 0) {
      this._latestYDisp = newRow;
      this._onRequestScrollLines.fire(diff);
    }
    this._isHandlingScroll = false;
  }
  _handleGestureChange(e) {
    e.preventDefault();
    e.stopPropagation();
    const pos = this._scrollableElement.getScrollPosition();
    this._scrollableElement.setScrollPosition({
      scrollTop: pos.scrollTop - e.translationY
    });
  }
};
Viewport = __decorateClass([
  __decorateParam(2, IBufferService),
  __decorateParam(3, ICoreBrowserService),
  __decorateParam(4, ICoreMouseService),
  __decorateParam(5, IThemeService),
  __decorateParam(6, IOptionsService),
  __decorateParam(7, IRenderService)
], Viewport);
export {
  Viewport
};
