/**
 * Copyright (c) 2014-2020 The xterm.js authors. All rights reserved.
 * Copyright (c) 2012-2013, Christopher Jeffrey (MIT License)
 * @license MIT
 *
 * Originally forked from (with the author's permission):
 *   Fabrice Bellard's javascript vt100 for jslinux:
 *   http://bellard.org/jslinux/
 *   Copyright (c) 2011 Fabrice Bellard
 *   The original design remains. The terminal itself
 *   has been extended to include xterm CSI codes, among
 *   other features.
 *
 * Terminal Emulation References:
 *   http://vt100.net/
 *   http://invisible-island.net/xterm/ctlseqs/ctlseqs.txt
 *   http://invisible-island.net/xterm/ctlseqs/ctlseqs.html
 *   http://invisible-island.net/vttest/
 *   http://www.inwap.com/pdp10/ansicode.txt
 *   http://linux.die.net/man/4/console_codes
 *   http://linux.die.net/man/7/urxvt
 */
import { IOptionsService, IBufferService, ILogService, ICharsetService, ICoreService, ICoreMouseService, IUnicodeService, LogLevelEnum, IOscLinkService } from "./services/Services.js";
import { InstantiationService } from "./services/InstantiationService.js";
import { LogService } from "./services/LogService.js";
import { BufferService, MINIMUM_COLS, MINIMUM_ROWS } from "./services/BufferService.js";
import { OptionsService } from "./services/OptionsService.js";
import { CoreService } from "./services/CoreService.js";
import { CoreMouseService } from "./services/CoreMouseService.js";
import { UnicodeService } from "./services/UnicodeService.js";
import { CharsetService } from "./services/CharsetService.js";
import { updateWindowsModeWrappedState } from "./WindowsMode.js";
import { InputHandler } from "./InputHandler.js";
import { WriteBuffer } from "./input/WriteBuffer.js";
import { OscLinkService } from "./services/OscLinkService.js";
import { Emitter, EventUtils } from "./Event.js";
import { Disposable, MutableDisposable, toDisposable } from "./Lifecycle.js";
let hasWriteSyncWarnHappened = false;
class CoreTerminal extends Disposable {
  constructor(options) {
    super();
    this._windowsWrappingHeuristics = this._register(new MutableDisposable());
    this._onBinary = this._register(new Emitter());
    this.onBinary = this._onBinary.event;
    this._onData = this._register(new Emitter());
    this.onData = this._onData.event;
    this._onLineFeed = this._register(new Emitter());
    this.onLineFeed = this._onLineFeed.event;
    this._onRender = this._register(new Emitter());
    this.onRender = this._onRender.event;
    this._onResize = this._register(new Emitter());
    this.onResize = this._onResize.event;
    this._onWriteParsed = this._register(new Emitter());
    this.onWriteParsed = this._onWriteParsed.event;
    this._onScroll = this._register(new Emitter());
    this._instantiationService = new InstantiationService();
    this.optionsService = this._register(new OptionsService(options));
    this._instantiationService.setService(IOptionsService, this.optionsService);
    this._logService = this._register(this._instantiationService.createInstance(LogService));
    this._instantiationService.setService(ILogService, this._logService);
    this._bufferService = this._register(this._instantiationService.createInstance(BufferService));
    this._instantiationService.setService(IBufferService, this._bufferService);
    this.coreService = this._register(this._instantiationService.createInstance(CoreService));
    this._instantiationService.setService(ICoreService, this.coreService);
    this.coreMouseService = this._register(this._instantiationService.createInstance(CoreMouseService));
    this._instantiationService.setService(ICoreMouseService, this.coreMouseService);
    this.unicodeService = this._register(this._instantiationService.createInstance(UnicodeService));
    this._instantiationService.setService(IUnicodeService, this.unicodeService);
    this._charsetService = this._instantiationService.createInstance(CharsetService);
    this._instantiationService.setService(ICharsetService, this._charsetService);
    this._oscLinkService = this._instantiationService.createInstance(OscLinkService);
    this._instantiationService.setService(IOscLinkService, this._oscLinkService);
    this._inputHandler = this._register(new InputHandler(this._bufferService, this._charsetService, this.coreService, this._logService, this.optionsService, this._oscLinkService, this.coreMouseService, this.unicodeService));
    this._register(EventUtils.forward(this._inputHandler.onLineFeed, this._onLineFeed));
    this._register(EventUtils.forward(this._bufferService.onResize, this._onResize));
    this._register(EventUtils.forward(this.coreService.onData, this._onData));
    this._register(EventUtils.forward(this.coreService.onBinary, this._onBinary));
    this._register(this.coreService.onRequestScrollToBottom(() => this.scrollToBottom(true)));
    this._register(this.coreService.onUserInput(() => this._writeBuffer.handleUserInput()));
    this._register(this.optionsService.onMultipleOptionChange(["windowsPty"], () => this._handleWindowsPtyOptionChange()));
    this._register(this._bufferService.onScroll(() => {
      this._onScroll.fire({ position: this._bufferService.buffer.ydisp });
      this._inputHandler.markRangeDirty(this._bufferService.buffer.scrollTop, this._bufferService.buffer.scrollBottom);
    }));
    this._writeBuffer = this._register(new WriteBuffer((data, promiseResult) => this._inputHandler.parse(data, promiseResult)));
    this._register(EventUtils.forward(this._writeBuffer.onWriteParsed, this._onWriteParsed));
  }
  get onScroll() {
    if (!this._onScrollApi) {
      this._onScrollApi = this._register(new Emitter());
      this._onScroll.event((ev) => {
        this._onScrollApi?.fire(ev.position);
      });
    }
    return this._onScrollApi.event;
  }
  get cols() {
    return this._bufferService.cols;
  }
  get rows() {
    return this._bufferService.rows;
  }
  get buffers() {
    return this._bufferService.buffers;
  }
  get options() {
    return this.optionsService.options;
  }
  set options(options) {
    for (const key in options) {
      this.optionsService.options[key] = options[key];
    }
  }
  write(data, callback) {
    this._writeBuffer.write(data, callback);
  }
  /**
   * Write data to terminal synchonously.
   *
   * This method is unreliable with async parser handlers, thus should not
   * be used anymore. If you need blocking semantics on data input consider
   * `write` with a callback instead.
   *
   * @deprecated Unreliable, will be removed soon.
   */
  writeSync(data, maxSubsequentCalls) {
    if (this._logService.logLevel <= LogLevelEnum.WARN && !hasWriteSyncWarnHappened) {
      this._logService.warn("writeSync is unreliable and will be removed soon.");
      hasWriteSyncWarnHappened = true;
    }
    this._writeBuffer.writeSync(data, maxSubsequentCalls);
  }
  input(data, wasUserInput = true) {
    this.coreService.triggerDataEvent(data, wasUserInput);
  }
  resize(x, y) {
    if (isNaN(x) || isNaN(y)) {
      return;
    }
    x = Math.max(x, MINIMUM_COLS);
    y = Math.max(y, MINIMUM_ROWS);
    this._writeBuffer.flushSync();
    this._bufferService.resize(x, y);
  }
  /**
   * Scroll the terminal down 1 row, creating a blank line.
   * @param eraseAttr The attribute data to use the for blank line.
   * @param isWrapped Whether the new line is wrapped from the previous line.
   */
  scroll(eraseAttr, isWrapped = false) {
    this._bufferService.scroll(eraseAttr, isWrapped);
  }
  /**
   * Scroll the display of the terminal
   * @param disp The number of lines to scroll down (negative scroll up).
   * @param suppressScrollEvent Don't emit the scroll event as scrollLines. This is used to avoid
   * unwanted events being handled by the viewport when the event was triggered from the viewport
   * originally.
   */
  scrollLines(disp, suppressScrollEvent) {
    this._bufferService.scrollLines(disp, suppressScrollEvent);
  }
  scrollPages(pageCount) {
    this.scrollLines(pageCount * (this.rows - 1));
  }
  scrollToTop() {
    this.scrollLines(-this._bufferService.buffer.ydisp);
  }
  scrollToBottom(disableSmoothScroll) {
    this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
  }
  scrollToLine(line) {
    const scrollAmount = line - this._bufferService.buffer.ydisp;
    if (scrollAmount !== 0) {
      this.scrollLines(scrollAmount);
    }
  }
  /** Add handler for ESC escape sequence. See xterm.d.ts for details. */
  registerEscHandler(id, callback) {
    return this._inputHandler.registerEscHandler(id, callback);
  }
  /** Add handler for DCS escape sequence. See xterm.d.ts for details. */
  registerDcsHandler(id, callback) {
    return this._inputHandler.registerDcsHandler(id, callback);
  }
  /** Add handler for CSI escape sequence. See xterm.d.ts for details. */
  registerCsiHandler(id, callback) {
    return this._inputHandler.registerCsiHandler(id, callback);
  }
  /** Add handler for OSC escape sequence. See xterm.d.ts for details. */
  registerOscHandler(ident, callback) {
    return this._inputHandler.registerOscHandler(ident, callback);
  }
  /** Add handler for APC escape sequence. See xterm.d.ts for details. */
  registerApcHandler(ident, callback) {
    return this._inputHandler.registerApcHandler(ident, callback);
  }
  _setup() {
    this._handleWindowsPtyOptionChange();
  }
  reset() {
    this._inputHandler.reset();
    this._bufferService.reset();
    this._charsetService.reset();
    this.coreService.reset();
    this.coreMouseService.reset();
  }
  _handleWindowsPtyOptionChange() {
    let value = false;
    const windowsPty = this.optionsService.rawOptions.windowsPty;
    if (windowsPty && windowsPty.buildNumber !== void 0 && windowsPty.buildNumber !== void 0) {
      value = !!(windowsPty.backend === "conpty" && windowsPty.buildNumber < 21376);
    }
    if (value) {
      this._enableWindowsWrappingHeuristics();
    } else {
      this._windowsWrappingHeuristics.clear();
    }
  }
  _enableWindowsWrappingHeuristics() {
    if (!this._windowsWrappingHeuristics.value) {
      const disposables = [];
      disposables.push(this.onLineFeed(updateWindowsModeWrappedState.bind(null, this._bufferService)));
      disposables.push(this.registerCsiHandler({ final: "H" }, () => {
        updateWindowsModeWrappedState(this._bufferService);
        return false;
      }));
      this._windowsWrappingHeuristics.value = toDisposable(() => {
        for (const d of disposables) {
          d.dispose();
        }
      });
    }
  }
}
export {
  CoreTerminal
};
