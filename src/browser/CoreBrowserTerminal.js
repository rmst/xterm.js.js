/**
 * Copyright (c) 2014 The xterm.js authors. All rights reserved.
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
import { copyHandler, handlePasteEvent, moveTextAreaUnderMouseCursor, paste, rightClickHandler } from "./Clipboard.js";
import * as Strings from "./LocalizableStrings.js";
import { OscLinkProvider } from "./OscLinkProvider.js";
import { Viewport } from "./Viewport.js";
import { BufferDecorationRenderer } from "./decorations/BufferDecorationRenderer.js";
import { OverviewRulerRenderer } from "./decorations/OverviewRulerRenderer.js";
import { CompositionHelper } from "./input/CompositionHelper.js";
import { DomRenderer } from "./renderer/dom/DomRenderer.js";
import { CharSizeService } from "./services/CharSizeService.js";
import { CharacterJoinerService } from "./services/CharacterJoinerService.js";
import { CoreBrowserService } from "./services/CoreBrowserService.js";
import { LinkProviderService } from "./services/LinkProviderService.js";
import { MouseService } from "./services/MouseService.js";
import { RenderService } from "./services/RenderService.js";
import { SelectionService } from "./services/SelectionService.js";
import { ICharSizeService, ICharacterJoinerService, ICoreBrowserService, IKeyboardService, ILinkProviderService, IMouseService, IRenderService, ISelectionService, IThemeService } from "./services/Services.js";
import { ThemeService } from "./services/ThemeService.js";
import { KeyboardService } from "./services/KeyboardService.js";
import { channels, color, rgb } from "../common/Color.js";
import { CoreTerminal } from "../common/CoreTerminal.js";
import * as Browser from "../common/Platform.js";
import { ColorRequestType, CoreMouseAction, CoreMouseButton, CoreMouseEventType, KeyboardResultType, SpecialColorIndex } from "../common/Types.js";
import { DEFAULT_ATTR_DATA } from "../common/buffer/BufferLine.js";
import { C0, C1ESCAPED } from "../common/data/EscapeSequences.js";
import { toRgbString } from "../common/input/XParseColor.js";
import { DecorationService } from "../common/services/DecorationService.js";
import { IDecorationService } from "../common/services/Services.js";
import { WindowsOptionsReportType } from "../common/InputHandler";
import { AccessibilityManager } from "./AccessibilityManager";
import { Linkifier } from "./Linkifier";
import { Emitter, EventUtils } from "../common/Event.js";
import { addDisposableListener } from "./Dom.js";
import { MutableDisposable, toDisposable } from "../common/Lifecycle.js";
class CoreBrowserTerminal extends CoreTerminal {
  constructor(options = {}) {
    super(options);
    this._linkifier = this._register(new MutableDisposable());
    this.browser = Browser;
    /**
     * Records whether the keydown event has already been handled and triggered a data event, if so
     * the keypress event should not trigger a data event but should still print to the textarea so
     * screen readers will announce it.
     */
    this._keyDownHandled = false;
    /**
     * Records whether a keydown event has occured since the last keyup event, i.e. whether a key
     * is currently "pressed".
     */
    this._keyDownSeen = false;
    /**
     * Records whether the keypress event has already been handled and triggered a data event, if so
     * the input event should not trigger a data event but should still print to the textarea so
     * screen readers will announce it.
     */
    this._keyPressHandled = false;
    /**
     * Records whether there has been a keydown event for a dead key without a corresponding keydown
     * event for the composed/alternative character. If we cancel the keydown event for the dead key,
     * no events will be emitted for the final character.
     */
    this._unprocessedDeadKey = false;
    this._accessibilityManager = this._register(new MutableDisposable());
    this._onCursorMove = this._register(new Emitter());
    this.onCursorMove = this._onCursorMove.event;
    this._onKey = this._register(new Emitter());
    this.onKey = this._onKey.event;
    this._onSelectionChange = this._register(new Emitter());
    this.onSelectionChange = this._onSelectionChange.event;
    this._onTitleChange = this._register(new Emitter());
    this.onTitleChange = this._onTitleChange.event;
    this._onBell = this._register(new Emitter());
    this.onBell = this._onBell.event;
    this._onFocus = this._register(new Emitter());
    this._onBlur = this._register(new Emitter());
    this._onA11yCharEmitter = this._register(new Emitter());
    this._onA11yTabEmitter = this._register(new Emitter());
    this._onWillOpen = this._register(new Emitter());
    this._onDimensionsChange = this._register(new Emitter());
    this.onDimensionsChange = this._onDimensionsChange.event;
    this._setup();
    this._decorationService = this._instantiationService.createInstance(DecorationService);
    this._instantiationService.setService(IDecorationService, this._decorationService);
    this._keyboardService = this._instantiationService.createInstance(KeyboardService);
    this._instantiationService.setService(IKeyboardService, this._keyboardService);
    this._linkProviderService = this._instantiationService.createInstance(LinkProviderService);
    this._instantiationService.setService(ILinkProviderService, this._linkProviderService);
    this._linkProviderService.registerLinkProvider(this._instantiationService.createInstance(OscLinkProvider));
    this._register(this._inputHandler.onRequestBell(() => this._onBell.fire()));
    this._register(this._inputHandler.onRequestRefreshRows((e) => this.refresh(e?.start ?? 0, e?.end ?? this.rows - 1)));
    this._register(this._inputHandler.onRequestSendFocus(() => this._reportFocus()));
    this._register(this._inputHandler.onRequestReset(() => this.reset()));
    this._register(this._inputHandler.onRequestWindowsOptionsReport((type) => this._reportWindowsOptions(type)));
    this._register(this._inputHandler.onColor((event) => this._handleColorEvent(event)));
    this._register(EventUtils.forward(this._inputHandler.onCursorMove, this._onCursorMove));
    this._register(EventUtils.forward(this._inputHandler.onTitleChange, this._onTitleChange));
    this._register(EventUtils.forward(this._inputHandler.onA11yChar, this._onA11yCharEmitter));
    this._register(EventUtils.forward(this._inputHandler.onA11yTab, this._onA11yTabEmitter));
    this._register(this._bufferService.onResize((e) => this._afterResize(e.cols, e.rows)));
    this._register(toDisposable(() => {
      this._customKeyEventHandler = void 0;
      this.element?.parentNode?.removeChild(this.element);
    }));
  }
  get linkifier() {
    return this._linkifier.value;
  }
  get onFocus() {
    return this._onFocus.event;
  }
  get onBlur() {
    return this._onBlur.event;
  }
  get onA11yChar() {
    return this._onA11yCharEmitter.event;
  }
  get onA11yTab() {
    return this._onA11yTabEmitter.event;
  }
  get onWillOpen() {
    return this._onWillOpen.event;
  }
  get dimensions() {
    if (!this._renderService) {
      return void 0;
    }
    const dimensions = this._renderService.dimensions;
    return {
      css: {
        canvas: { ...dimensions.css.canvas },
        cell: { ...dimensions.css.cell }
      },
      device: {
        canvas: { ...dimensions.device.canvas },
        cell: { ...dimensions.device.cell },
        char: { ...dimensions.device.char }
      }
    };
  }
  /**
   * Handle color event from inputhandler for OSC 4|104 | 10|110 | 11|111 | 12|112.
   * An event from OSC 4|104 may contain multiple set or report requests, and multiple
   * or none restore requests (resetting all),
   * while an event from OSC 10|110 | 11|111 | 12|112 always contains a single request.
   */
  _handleColorEvent(event) {
    if (!this._themeService) return;
    for (const req of event) {
      let acc;
      let ident = "";
      switch (req.index) {
        case SpecialColorIndex.FOREGROUND:
          acc = "foreground";
          ident = "10";
          break;
        case SpecialColorIndex.BACKGROUND:
          acc = "background";
          ident = "11";
          break;
        case SpecialColorIndex.CURSOR:
          acc = "cursor";
          ident = "12";
          break;
        default:
          acc = "ansi";
          ident = "4;" + req.index;
      }
      switch (req.type) {
        case ColorRequestType.REPORT:
          const colorRgb = color.toColorRGB(acc === "ansi" ? this._themeService.colors.ansi[req.index] : this._themeService.colors[acc]);
          this.coreService.triggerDataEvent(`${C0.ESC}]${ident};${toRgbString(colorRgb)}${C1ESCAPED.ST}`);
          break;
        case ColorRequestType.SET:
          if (acc === "ansi") {
            this._themeService.modifyColors((colors) => colors.ansi[req.index] = channels.toColor(...req.color));
          } else {
            const narrowedAcc = acc;
            this._themeService.modifyColors((colors) => colors[narrowedAcc] = channels.toColor(...req.color));
          }
          break;
        case ColorRequestType.RESTORE:
          this._themeService.restoreColor(req.index);
          break;
      }
    }
  }
  /**
   * Reports the current color scheme (dark or light) based on the relative luminance
   * of the background and foreground theme colors.
   * Sends CSI ? 997 ; 1 n for dark mode or CSI ? 997 ; 2 n for light mode.
   */
  _reportColorScheme() {
    if (!this._themeService) return;
    const bgLuminance = rgb.relativeLuminance(this._themeService.colors.background.rgba >> 8);
    const fgLuminance = rgb.relativeLuminance(this._themeService.colors.foreground.rgba >> 8);
    const colorSchemeMode = bgLuminance < fgLuminance ? 1 : 2;
    this.coreService.triggerDataEvent(`${C0.ESC}[?997;${colorSchemeMode}n`);
  }
  _setup() {
    super._setup();
    this._customKeyEventHandler = void 0;
  }
  /**
   * Convenience property to active buffer.
   */
  get buffer() {
    return this.buffers.active;
  }
  /**
   * Focus the terminal. Delegates focus handling to the terminal's DOM element.
   */
  focus() {
    if (this.textarea) {
      this.textarea.focus({ preventScroll: true });
    }
  }
  _handleScreenReaderModeOptionChange(value) {
    if (value) {
      if (!this._accessibilityManager.value && this._renderService) {
        this._accessibilityManager.value = this._instantiationService.createInstance(AccessibilityManager, this);
      }
    } else {
      this._accessibilityManager.clear();
    }
  }
  /**
   * Binds the desired focus behavior on a given terminal object.
   */
  _handleTextAreaFocus(ev) {
    if (this.coreService.decPrivateModes.sendFocus) {
      this.coreService.triggerDataEvent(C0.ESC + "[I");
    }
    this.element.classList.add("focus");
    this._showCursor();
    this._onFocus.fire();
  }
  /**
   * Blur the terminal, calling the blur function on the terminal's underlying
   * textarea.
   */
  blur() {
    return this.textarea?.blur();
  }
  /**
   * Binds the desired blur behavior on a given terminal object.
   */
  _handleTextAreaBlur() {
    this.textarea.value = "";
    this.refresh(this.buffer.y, this.buffer.y);
    if (this.coreService.decPrivateModes.sendFocus) {
      this.coreService.triggerDataEvent(C0.ESC + "[O");
    }
    this.element.classList.remove("focus");
    this._onBlur.fire();
  }
  _syncTextArea() {
    if (!this.textarea || !this.buffer.isCursorInViewport || this._compositionHelper.isComposing || !this._renderService) {
      return;
    }
    const cursorY = this.buffer.ybase + this.buffer.y;
    const bufferLine = this.buffer.lines.get(cursorY);
    if (!bufferLine) {
      return;
    }
    const cursorX = Math.min(this.buffer.x, this.cols - 1);
    const cellHeight = this._renderService.dimensions.css.cell.height;
    const width = bufferLine.getWidth(cursorX);
    const cellWidth = this._renderService.dimensions.css.cell.width * width;
    const cursorTop = this.buffer.y * this._renderService.dimensions.css.cell.height;
    const cursorLeft = cursorX * this._renderService.dimensions.css.cell.width;
    this.textarea.style.left = cursorLeft + "px";
    this.textarea.style.top = cursorTop + "px";
    this.textarea.style.width = cellWidth + "px";
    this.textarea.style.height = cellHeight + "px";
    this.textarea.style.lineHeight = cellHeight + "px";
    this.textarea.style.zIndex = "-5";
  }
  /**
   * Initialize default behavior
   */
  _initGlobal() {
    this._bindKeys();
    this._register(addDisposableListener(this.element, "copy", (event) => {
      if (!this.hasSelection()) {
        return;
      }
      copyHandler(event, this._selectionService);
    }));
    const pasteHandlerWrapper = (event) => handlePasteEvent(event, this.textarea, this.coreService, this.optionsService);
    this._register(addDisposableListener(this.textarea, "paste", pasteHandlerWrapper));
    this._register(addDisposableListener(this.element, "paste", pasteHandlerWrapper));
    if (Browser.isFirefox) {
      this._register(addDisposableListener(this.element, "mousedown", (event) => {
        if (event.button === 2) {
          rightClickHandler(event, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
        }
      }));
    } else {
      this._register(addDisposableListener(this.element, "contextmenu", (event) => {
        rightClickHandler(event, this.textarea, this.screenElement, this._selectionService, this.options.rightClickSelectsWord);
      }));
    }
    if (Browser.isLinux) {
      this._register(addDisposableListener(this.element, "auxclick", (event) => {
        if (event.button === 1) {
          moveTextAreaUnderMouseCursor(event, this.textarea, this.screenElement);
        }
      }));
    }
  }
  /**
   * Apply key handling to the terminal
   */
  _bindKeys() {
    this._register(addDisposableListener(this.textarea, "keyup", (ev) => this._keyUp(ev), true));
    this._register(addDisposableListener(this.textarea, "keydown", (ev) => this._keyDown(ev), true));
    this._register(addDisposableListener(this.textarea, "keypress", (ev) => this._keyPress(ev), true));
    this._register(addDisposableListener(this.textarea, "compositionstart", () => this._compositionHelper.compositionstart()));
    this._register(addDisposableListener(this.textarea, "compositionupdate", (e) => this._compositionHelper.compositionupdate(e)));
    this._register(addDisposableListener(this.textarea, "compositionend", () => this._compositionHelper.compositionend()));
    this._register(addDisposableListener(this.textarea, "input", (ev) => this._inputEvent(ev), true));
    this._register(this.onRender(() => this._compositionHelper.updateCompositionElements()));
  }
  /**
   * Opens the terminal within an element.
   *
   * @param parent The element to create the terminal within.
   */
  open(parent) {
    if (!parent) {
      throw new Error("Terminal requires a parent element.");
    }
    if (!parent.isConnected) {
      this._logService.debug("Terminal.open was called on an element that was not attached to the DOM");
    }
    if (this.element?.ownerDocument.defaultView && this._coreBrowserService) {
      if (this.element.ownerDocument.defaultView !== this._coreBrowserService.window) {
        this._coreBrowserService.window = this.element.ownerDocument.defaultView;
      }
      return;
    }
    this._document = parent.ownerDocument;
    if (this.options.documentOverride && this.options.documentOverride instanceof Document) {
      this._document = this.optionsService.rawOptions.documentOverride;
    }
    this.element = this._document.createElement("div");
    this.element.dir = "ltr";
    this.element.classList.add("terminal");
    this.element.classList.add("xterm");
    this.element.classList.toggle("allow-transparency", this.options.allowTransparency);
    this._register(this.optionsService.onSpecificOptionChange("allowTransparency", (value) => this.element.classList.toggle("allow-transparency", value)));
    parent.appendChild(this.element);
    const fragment = this._document.createDocumentFragment();
    this._viewportElement = this._document.createElement("div");
    this._viewportElement.classList.add("xterm-viewport");
    fragment.appendChild(this._viewportElement);
    this.screenElement = this._document.createElement("div");
    this.screenElement.classList.add("xterm-screen");
    this._register(addDisposableListener(this.screenElement, "mousemove", (ev) => this.updateCursorStyle(ev)));
    this._helperContainer = this._document.createElement("div");
    this._helperContainer.classList.add("xterm-helpers");
    this.screenElement.appendChild(this._helperContainer);
    fragment.appendChild(this.screenElement);
    const textarea = this.textarea = this._document.createElement("textarea");
    this.textarea.classList.add("xterm-helper-textarea");
    this.textarea.setAttribute("aria-label", Strings.promptLabel.get());
    if (!Browser.isChromeOS) {
      this.textarea.setAttribute("aria-multiline", "false");
    }
    this.textarea.setAttribute("autocorrect", "off");
    this.textarea.setAttribute("autocapitalize", "off");
    this.textarea.setAttribute("spellcheck", "false");
    this.textarea.tabIndex = 0;
    this._register(this.optionsService.onSpecificOptionChange("disableStdin", () => textarea.readOnly = this.optionsService.rawOptions.disableStdin));
    this.textarea.readOnly = this.optionsService.rawOptions.disableStdin;
    this._coreBrowserService = this._register(this._instantiationService.createInstance(
      CoreBrowserService,
      this.textarea,
      parent.ownerDocument.defaultView ?? window,
      // Force unsafe null in node.js environment for tests
      this._document ?? typeof window !== "undefined" ? window.document : null
    ));
    this._instantiationService.setService(ICoreBrowserService, this._coreBrowserService);
    this._register(addDisposableListener(this.textarea, "focus", (ev) => this._handleTextAreaFocus(ev)));
    this._register(addDisposableListener(this.textarea, "blur", () => this._handleTextAreaBlur()));
    this._helperContainer.appendChild(this.textarea);
    this._charSizeService = this._instantiationService.createInstance(CharSizeService, this._document, this._helperContainer);
    this._instantiationService.setService(ICharSizeService, this._charSizeService);
    this._themeService = this._instantiationService.createInstance(ThemeService);
    this._instantiationService.setService(IThemeService, this._themeService);
    this._register(this._inputHandler.onRequestColorSchemeQuery(() => this._reportColorScheme()));
    this._register(this._themeService.onChangeColors(() => {
      if (this.coreService.decPrivateModes.colorSchemeUpdates) {
        this._reportColorScheme();
      }
    }));
    this._characterJoinerService = this._instantiationService.createInstance(CharacterJoinerService);
    this._instantiationService.setService(ICharacterJoinerService, this._characterJoinerService);
    this._renderService = this._register(this._instantiationService.createInstance(RenderService, this.rows, this.screenElement));
    this._instantiationService.setService(IRenderService, this._renderService);
    this._register(this._renderService.onRenderedViewportChange((e) => this._onRender.fire(e)));
    this._register(this._renderService.onDimensionsChange((e) => this._onDimensionsChange.fire({
      css: {
        canvas: { ...e.css.canvas },
        cell: { ...e.css.cell }
      },
      device: {
        canvas: { ...e.device.canvas },
        cell: { ...e.device.cell },
        char: { ...e.device.char }
      }
    })));
    this.onResize((e) => this._renderService.resize(e.cols, e.rows));
    this._compositionView = this._document.createElement("div");
    this._compositionView.classList.add("composition-view");
    this._compositionHelper = this._instantiationService.createInstance(CompositionHelper, this.textarea, this._compositionView);
    this._helperContainer.appendChild(this._compositionView);
    this._mouseService = this._instantiationService.createInstance(MouseService);
    this._instantiationService.setService(IMouseService, this._mouseService);
    const linkifier = this._linkifier.value = this._register(this._instantiationService.createInstance(Linkifier, this.screenElement));
    this.element.appendChild(fragment);
    try {
      this._onWillOpen.fire(this.element);
    } catch {
    }
    if (!this._renderService.hasRenderer()) {
      this._renderService.setRenderer(this._createRenderer());
    }
    this._register(this.onCursorMove(() => {
      this._renderService.handleCursorMove();
      this._syncTextArea();
    }));
    this._register(this.onResize(() => this._renderService.handleResize(this.cols, this.rows)));
    this._register(this.onBlur(() => this._renderService.handleBlur()));
    this._register(this.onFocus(() => this._renderService.handleFocus()));
    this._viewport = this._register(this._instantiationService.createInstance(Viewport, this.element, this.screenElement));
    this._register(this._viewport.onRequestScrollLines((e) => {
      super.scrollLines(e, false);
      this.refresh(0, this.rows - 1);
    }));
    this._selectionService = this._register(this._instantiationService.createInstance(
      SelectionService,
      this.element,
      this.screenElement,
      linkifier
    ));
    this._instantiationService.setService(ISelectionService, this._selectionService);
    this._register(this._selectionService.onRequestScrollLines((e) => this.scrollLines(e.amount, e.suppressScrollEvent)));
    this._register(this._selectionService.onSelectionChange(() => this._onSelectionChange.fire()));
    this._register(this._selectionService.onRequestRedraw((e) => this._renderService.handleSelectionChanged(e.start, e.end, e.columnSelectMode)));
    this._register(this._selectionService.onLinuxMouseSelection((text) => {
      this.textarea.value = text;
      this.textarea.focus();
      this.textarea.select();
    }));
    this._register(EventUtils.any(
      this._onScroll.event,
      this._inputHandler.onScroll
    )(() => {
      this._selectionService.refresh();
      this._viewport?.queueSync();
    }));
    this._register(this._instantiationService.createInstance(BufferDecorationRenderer, this.screenElement));
    this._register(addDisposableListener(this.element, "mousedown", (e) => this._selectionService.handleMouseDown(e)));
    if (this.coreMouseService.areMouseEventsActive) {
      this._selectionService.disable();
      this.element.classList.add("enable-mouse-events");
    } else {
      this._selectionService.enable();
    }
    if (this.options.screenReaderMode) {
      this._accessibilityManager.value = this._instantiationService.createInstance(AccessibilityManager, this);
    }
    this._register(this.optionsService.onSpecificOptionChange("screenReaderMode", (e) => this._handleScreenReaderModeOptionChange(e)));
    const showScrollbar = this.options.scrollbar?.showScrollbar ?? true;
    const overviewRulerWidth = this.options.scrollbar?.width;
    if (showScrollbar && overviewRulerWidth) {
      this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(OverviewRulerRenderer, this._viewportElement, this.screenElement));
    }
    this.optionsService.onSpecificOptionChange("scrollbar", (value) => {
      const shouldShow = (value?.showScrollbar ?? true) && !!value?.width;
      if (!this._overviewRulerRenderer && shouldShow && this._viewportElement && this.screenElement) {
        this._overviewRulerRenderer = this._register(this._instantiationService.createInstance(OverviewRulerRenderer, this._viewportElement, this.screenElement));
      }
    });
    this._charSizeService.measure();
    this.refresh(0, this.rows - 1);
    this._initGlobal();
    this.bindMouse();
  }
  _createRenderer() {
    return this._instantiationService.createInstance(DomRenderer, this, this._document, this.element, this.screenElement, this._viewportElement, this._helperContainer, this.linkifier);
  }
  /**
   * Bind certain mouse events to the terminal.
   * By default only 3 button + wheel up/down is ativated. For higher buttons
   * no mouse report will be created. Typically the standard actions will be active.
   *
   * There are several reasons not to enable support for higher buttons/wheel:
   * - Button 4 and 5 are typically used for history back and forward navigation,
   *   there is no straight forward way to supress/intercept those standard actions.
   * - Support for higher buttons does not work in some platform/browser combinations.
   * - Left/right wheel was not tested.
   * - Emulators vary in mouse button support, typically only 3 buttons and
   *   wheel up/down work reliable.
   *
   * TODO: Move mouse event code into its own file.
   */
  bindMouse() {
    const self = this;
    const el = this.element;
    function sendEvent(ev) {
      const pos = self._mouseService?.getMouseReportCoords(ev, self.screenElement);
      if (!pos) {
        return false;
      }
      let but;
      let action;
      switch (ev.overrideType || ev.type) {
        case "mousemove":
          action = CoreMouseAction.MOVE;
          if (ev.buttons === void 0) {
            but = CoreMouseButton.NONE;
            if (ev.button !== void 0) {
              but = ev.button < 3 ? ev.button : CoreMouseButton.NONE;
            }
          } else {
            but = ev.buttons & 1 ? CoreMouseButton.LEFT : ev.buttons & 4 ? CoreMouseButton.MIDDLE : ev.buttons & 2 ? CoreMouseButton.RIGHT : CoreMouseButton.NONE;
          }
          break;
        case "mouseup":
          action = CoreMouseAction.UP;
          but = ev.button < 3 ? ev.button : CoreMouseButton.NONE;
          break;
        case "mousedown":
          action = CoreMouseAction.DOWN;
          but = ev.button < 3 ? ev.button : CoreMouseButton.NONE;
          break;
        case "wheel":
          if (self._customWheelEventHandler && self._customWheelEventHandler(ev) === false) {
            return false;
          }
          const deltaY = ev.deltaY;
          if (deltaY === 0) {
            return false;
          }
          const lines = self.coreMouseService.consumeWheelEvent(
            ev,
            self._renderService?.dimensions?.device?.cell?.height,
            self._coreBrowserService?.dpr
          );
          if (lines === 0) {
            return false;
          }
          action = deltaY < 0 ? CoreMouseAction.UP : CoreMouseAction.DOWN;
          but = CoreMouseButton.WHEEL;
          break;
        default:
          return false;
      }
      if (action === void 0 || but === void 0 || but > CoreMouseButton.WHEEL) {
        return false;
      }
      return self.coreMouseService.triggerMouseEvent({
        col: pos.col,
        row: pos.row,
        x: pos.x,
        y: pos.y,
        button: but,
        action,
        ctrl: ev.ctrlKey,
        alt: ev.altKey,
        shift: ev.shiftKey
      });
    }
    const requestedEvents = {
      mouseup: null,
      wheel: null,
      mousedrag: null,
      mousemove: null
    };
    const eventListeners = {
      mouseup: (ev) => {
        sendEvent(ev);
        if (!ev.buttons) {
          this._document.removeEventListener("mouseup", requestedEvents.mouseup);
          if (requestedEvents.mousedrag) {
            this._document.removeEventListener("mousemove", requestedEvents.mousedrag);
          }
        }
      },
      wheel: (ev) => {
        sendEvent(ev);
        ev.preventDefault();
        ev.stopPropagation();
        return false;
      },
      mousedrag: (ev) => {
        if (ev.buttons) {
          sendEvent(ev);
        }
      },
      mousemove: (ev) => {
        if (!ev.buttons) {
          sendEvent(ev);
        }
      }
    };
    this._register(this.coreMouseService.onProtocolChange((events) => {
      if (events) {
        if (this.optionsService.rawOptions.logLevel === "debug") {
          this._logService.debug("Binding to mouse events:", this.coreMouseService.explainEvents(events));
        }
        this.element.classList.add("enable-mouse-events");
        this._selectionService.disable();
      } else {
        this._logService.debug("Unbinding from mouse events.");
        this.element.classList.remove("enable-mouse-events");
        this._selectionService.enable();
      }
      if (!(events & CoreMouseEventType.MOVE)) {
        el.removeEventListener("mousemove", requestedEvents.mousemove);
        requestedEvents.mousemove = null;
      } else if (!requestedEvents.mousemove) {
        el.addEventListener("mousemove", eventListeners.mousemove);
        requestedEvents.mousemove = eventListeners.mousemove;
      }
      if (!(events & CoreMouseEventType.WHEEL)) {
        el.removeEventListener("wheel", requestedEvents.wheel);
        requestedEvents.wheel = null;
      } else if (!requestedEvents.wheel) {
        el.addEventListener("wheel", eventListeners.wheel, { passive: false });
        requestedEvents.wheel = eventListeners.wheel;
      }
      if (!(events & CoreMouseEventType.UP)) {
        this._document.removeEventListener("mouseup", requestedEvents.mouseup);
        requestedEvents.mouseup = null;
      } else {
        requestedEvents.mouseup ??= eventListeners.mouseup;
      }
      if (!(events & CoreMouseEventType.DRAG)) {
        this._document.removeEventListener("mousemove", requestedEvents.mousedrag);
        requestedEvents.mousedrag = null;
      } else {
        requestedEvents.mousedrag ??= eventListeners.mousedrag;
      }
    }));
    this.coreMouseService.activeProtocol = this.coreMouseService.activeProtocol;
    this._register(toDisposable(() => {
      if (requestedEvents.mouseup) {
        this._document.removeEventListener("mouseup", requestedEvents.mouseup);
      }
      if (requestedEvents.mousedrag) {
        this._document.removeEventListener("mousemove", requestedEvents.mousedrag);
      }
    }));
    this._register(addDisposableListener(el, "mousedown", (ev) => {
      ev.preventDefault();
      this.focus();
      if (!this.coreMouseService.areMouseEventsActive || this._selectionService.shouldForceSelection(ev)) {
        return;
      }
      sendEvent(ev);
      if (requestedEvents.mouseup) {
        this._document.addEventListener("mouseup", requestedEvents.mouseup);
      }
      if (requestedEvents.mousedrag) {
        this._document.addEventListener("mousemove", requestedEvents.mousedrag);
      }
    }));
    this._register(addDisposableListener(el, "wheel", (ev) => {
      if (requestedEvents.wheel) return;
      if (this._customWheelEventHandler && this._customWheelEventHandler(ev) === false) {
        return false;
      }
      if (!this.buffer.hasScrollback) {
        const deltaY = ev.deltaY;
        if (deltaY === 0) {
          return false;
        }
        const lines = self.coreMouseService.consumeWheelEvent(
          ev,
          self._renderService?.dimensions?.device?.cell?.height,
          self._coreBrowserService?.dpr
        );
        if (lines === 0) {
          ev.preventDefault();
          ev.stopPropagation();
          return false;
        }
        const sequence = C0.ESC + (this.coreService.decPrivateModes.applicationCursorKeys ? "O" : "[") + (ev.deltaY < 0 ? "A" : "B");
        this.coreService.triggerDataEvent(sequence, true);
        ev.preventDefault();
        ev.stopPropagation();
        return false;
      }
    }, { passive: false }));
  }
  /**
   * Tells the renderer to refresh terminal content between two rows (inclusive) at the next
   * opportunity.
   * @param start The row to start from (between 0 and this.rows - 1).
   * @param end The row to end at (between start and this.rows - 1).
   */
  refresh(start, end, sync = false) {
    this._renderService?.refreshRows(start, end, sync);
  }
  /**
   * Change the cursor style for different selection modes
   */
  updateCursorStyle(ev) {
    if (this._selectionService?.shouldColumnSelect(ev)) {
      this.element.classList.add("column-select");
    } else {
      this.element.classList.remove("column-select");
    }
  }
  /**
   * Display the cursor element
   */
  _showCursor() {
    if (!this.coreService.isCursorInitialized) {
      this.coreService.isCursorInitialized = true;
      this.refresh(this.buffer.y, this.buffer.y);
    }
  }
  scrollLines(disp, suppressScrollEvent) {
    if (this._viewport) {
      this._viewport.scrollLines(disp);
    } else {
      super.scrollLines(disp, suppressScrollEvent);
    }
    this.refresh(0, this.rows - 1);
  }
  scrollPages(pageCount) {
    this.scrollLines(pageCount * (this.rows - 1));
  }
  scrollToTop() {
    this.scrollLines(-this._bufferService.buffer.ydisp);
  }
  scrollToBottom(disableSmoothScroll) {
    if (disableSmoothScroll && this._viewport) {
      this._viewport.scrollToLine(this.buffer.ybase, true);
    } else {
      this.scrollLines(this._bufferService.buffer.ybase - this._bufferService.buffer.ydisp);
    }
  }
  scrollToLine(line) {
    const scrollAmount = line - this._bufferService.buffer.ydisp;
    if (scrollAmount !== 0) {
      this.scrollLines(scrollAmount);
    }
  }
  paste(data) {
    paste(data, this.textarea, this.coreService, this.optionsService);
  }
  attachCustomKeyEventHandler(customKeyEventHandler) {
    this._customKeyEventHandler = customKeyEventHandler;
  }
  attachCustomWheelEventHandler(customWheelEventHandler) {
    this._customWheelEventHandler = customWheelEventHandler;
  }
  registerLinkProvider(linkProvider) {
    return this._linkProviderService.registerLinkProvider(linkProvider);
  }
  registerCharacterJoiner(handler) {
    if (!this._characterJoinerService) {
      throw new Error("Terminal must be opened first");
    }
    const joinerId = this._characterJoinerService.register(handler);
    this.refresh(0, this.rows - 1);
    return joinerId;
  }
  deregisterCharacterJoiner(joinerId) {
    if (!this._characterJoinerService) {
      throw new Error("Terminal must be opened first");
    }
    if (this._characterJoinerService.deregister(joinerId)) {
      this.refresh(0, this.rows - 1);
    }
  }
  get markers() {
    return this.buffer.markers;
  }
  registerMarker(cursorYOffset) {
    return this.buffer.addMarker(this.buffer.ybase + this.buffer.y + cursorYOffset);
  }
  registerDecoration(decorationOptions) {
    return this._decorationService.registerDecoration(decorationOptions);
  }
  /**
   * Gets whether the terminal has an active selection.
   */
  hasSelection() {
    return this._selectionService ? this._selectionService.hasSelection : false;
  }
  /**
   * Selects text within the terminal.
   * @param column The column the selection starts at..
   * @param row The row the selection starts at.
   * @param length The length of the selection.
   */
  select(column, row, length) {
    this._selectionService.setSelection(column, row, length);
  }
  /**
   * Gets the terminal's current selection, this is useful for implementing copy
   * behavior outside of xterm.js.
   */
  getSelection() {
    return this._selectionService ? this._selectionService.selectionText : "";
  }
  getSelectionPosition() {
    if (!this._selectionService || !this._selectionService.hasSelection) {
      return void 0;
    }
    return {
      start: {
        x: this._selectionService.selectionStart[0],
        y: this._selectionService.selectionStart[1]
      },
      end: {
        x: this._selectionService.selectionEnd[0],
        y: this._selectionService.selectionEnd[1]
      }
    };
  }
  /**
   * Clears the current terminal selection.
   */
  clearSelection() {
    this._selectionService?.clearSelection();
  }
  /**
   * Selects all text within the terminal.
   */
  selectAll() {
    this._selectionService?.selectAll();
  }
  selectLines(start, end) {
    this._selectionService?.selectLines(start, end);
  }
  /**
   * Handle a keydown [KeyboardEvent].
   *
   * [KeyboardEvent]: https://developer.mozilla.org/en-US/docs/DOM/KeyboardEvent
   */
  _keyDown(event) {
    this._keyDownHandled = false;
    this._keyDownSeen = true;
    if (this._customKeyEventHandler && this._customKeyEventHandler(event) === false) {
      return false;
    }
    const shouldIgnoreComposition = this.browser.isMac && this.options.macOptionIsMeta && event.altKey;
    if (!shouldIgnoreComposition && !this._compositionHelper.keydown(event)) {
      if (this.options.scrollOnUserInput && this.buffer.ybase !== this.buffer.ydisp) {
        this.scrollToBottom(true);
      }
      return false;
    }
    if (!shouldIgnoreComposition && (event.key === "Dead" || event.key === "AltGraph")) {
      this._unprocessedDeadKey = true;
    }
    const result = this._keyboardService.evaluateKeyDown(event);
    this.updateCursorStyle(event);
    if (result.type === KeyboardResultType.PAGE_DOWN || result.type === KeyboardResultType.PAGE_UP) {
      const scrollCount = this.rows - 1;
      this.scrollLines(result.type === KeyboardResultType.PAGE_UP ? -scrollCount : scrollCount);
      event.preventDefault();
      event.stopPropagation();
      return false;
    }
    if (result.type === KeyboardResultType.SELECT_ALL) {
      this.selectAll();
    }
    if (this._isThirdLevelShift(this.browser, event)) {
      return true;
    }
    if (result.cancel) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (!result.key) {
      return true;
    }
    if (!this._keyboardService.useKitty && !this._keyboardService.useWin32InputMode && event.key && !event.ctrlKey && !event.altKey && !event.metaKey && event.key.length === 1) {
      if (event.key.charCodeAt(0) >= 65 && event.key.charCodeAt(0) <= 90) {
        return true;
      }
    }
    if (this._unprocessedDeadKey) {
      this._unprocessedDeadKey = false;
      return true;
    }
    if (result.key === C0.ETX || result.key === C0.CR) {
      this.textarea.value = "";
    }
    const wasModifierOnly = this._keyboardService.useWin32InputMode && wasModifierKeyOnlyEvent(event);
    this._onKey.fire({ key: result.key, domEvent: event });
    this._showCursor();
    this.coreService.triggerDataEvent(result.key, !wasModifierOnly);
    if (!this.optionsService.rawOptions.screenReaderMode || event.altKey || event.ctrlKey) {
      event.preventDefault();
      event.stopPropagation();
      return false;
    }
    this._keyDownHandled = true;
  }
  _isThirdLevelShift(browser, ev) {
    const thirdLevelKey = browser.isMac && !this.options.macOptionIsMeta && ev.altKey && !ev.ctrlKey && !ev.metaKey || browser.isWindows && ev.altKey && ev.ctrlKey && !ev.metaKey || browser.isWindows && ev.getModifierState("AltGraph");
    if (ev.type === "keypress") {
      return thirdLevelKey;
    }
    return thirdLevelKey && (!ev.keyCode || ev.keyCode > 47);
  }
  _keyUp(ev) {
    this._keyDownSeen = false;
    if (this._customKeyEventHandler && this._customKeyEventHandler(ev) === false) {
      return;
    }
    if (!wasModifierKeyOnlyEvent(ev)) {
      this.focus();
    }
    const result = this._keyboardService.evaluateKeyUp(ev);
    if (result?.key) {
      const wasModifierOnly = this._keyboardService.useWin32InputMode && wasModifierKeyOnlyEvent(ev);
      this.coreService.triggerDataEvent(result.key, !wasModifierOnly);
    }
    this.updateCursorStyle(ev);
    this._keyPressHandled = false;
  }
  /**
   * Handle a keypress event.
   * Key Resources:
   *   - https://developer.mozilla.org/en-US/docs/DOM/KeyboardEvent
   * @param ev The keypress event to be handled.
   */
  _keyPress(ev) {
    let key;
    this._keyPressHandled = false;
    if (this._keyDownHandled) {
      return false;
    }
    if (this._customKeyEventHandler && this._customKeyEventHandler(ev) === false) {
      return false;
    }
    if (ev.charCode) {
      key = ev.charCode;
    } else if (ev.which === null || ev.which === void 0) {
      key = ev.keyCode;
    } else if (ev.which !== 0 && ev.charCode !== 0) {
      key = ev.which;
    } else {
      return false;
    }
    if (!key || (ev.altKey || ev.ctrlKey || ev.metaKey) && !this._isThirdLevelShift(this.browser, ev)) {
      return false;
    }
    key = String.fromCharCode(key);
    this._onKey.fire({ key, domEvent: ev });
    this._showCursor();
    this.coreService.triggerDataEvent(key, true);
    this._keyPressHandled = true;
    this._unprocessedDeadKey = false;
    return true;
  }
  /**
   * Handle an input event.
   * Key Resources:
   *   - https://developer.mozilla.org/en-US/docs/Web/API/InputEvent
   * @param ev The input event to be handled.
   */
  _inputEvent(ev) {
    if (ev.data && ev.inputType === "insertText" && (!ev.composed || !this._keyDownSeen) && !this.optionsService.rawOptions.screenReaderMode) {
      if (this._keyPressHandled) {
        return false;
      }
      this._unprocessedDeadKey = false;
      const text = ev.data;
      this.coreService.triggerDataEvent(text, true);
      return true;
    }
    return false;
  }
  /**
   * Resizes the terminal.
   *
   * @param x The number of columns to resize to.
   * @param y The number of rows to resize to.
   */
  resize(x, y) {
    if (x === this.cols && y === this.rows) {
      if (this._charSizeService && !this._charSizeService.hasValidSize) {
        this._charSizeService.measure();
      }
      return;
    }
    super.resize(x, y);
  }
  _afterResize(x, y) {
    this._charSizeService?.measure();
  }
  /**
   * Clear the entire buffer, making the prompt line the new first line.
   */
  clear() {
    if (this.buffer.ybase === 0 && this.buffer.y === 0) {
      return;
    }
    this.buffer.clearAllMarkers();
    this.buffer.lines.set(0, this.buffer.lines.get(this.buffer.ybase + this.buffer.y));
    this.buffer.lines.length = 1;
    this.buffer.ydisp = 0;
    this.buffer.ybase = 0;
    this.buffer.y = 0;
    for (let i = 1; i < this.rows; i++) {
      this.buffer.lines.push(this.buffer.getBlankLine(DEFAULT_ATTR_DATA));
    }
    this._onScroll.fire({ position: this.buffer.ydisp });
    this.refresh(0, this.rows - 1);
  }
  /**
   * Reset terminal.
   * Note: Calling this directly from JS is synchronous but does not clear
   * input buffers and does not reset the parser, thus the terminal will
   * continue to apply pending input data.
   * If you need in band reset (synchronous with input data) consider
   * using DECSTR (soft reset, CSI ! p) or RIS instead (hard reset, ESC c).
   */
  reset() {
    this.options.rows = this.rows;
    this.options.cols = this.cols;
    const customKeyEventHandler = this._customKeyEventHandler;
    this._setup();
    super.reset();
    this._selectionService?.reset();
    this._decorationService.reset();
    this._customKeyEventHandler = customKeyEventHandler;
    this.refresh(0, this.rows - 1, true);
  }
  clearTextureAtlas() {
    this._renderService?.clearTextureAtlas();
  }
  _reportFocus() {
    if (this.element?.classList.contains("focus")) {
      this.coreService.triggerDataEvent(C0.ESC + "[I");
    } else {
      this.coreService.triggerDataEvent(C0.ESC + "[O");
    }
  }
  _reportWindowsOptions(type) {
    if (!this._renderService) {
      return;
    }
    switch (type) {
      case WindowsOptionsReportType.GET_WIN_SIZE_PIXELS:
        const canvasWidth = this._renderService.dimensions.css.canvas.width.toFixed(0);
        const canvasHeight = this._renderService.dimensions.css.canvas.height.toFixed(0);
        this.coreService.triggerDataEvent(`${C0.ESC}[4;${canvasHeight};${canvasWidth}t`);
        break;
      case WindowsOptionsReportType.GET_CELL_SIZE_PIXELS:
        const cellWidth = this._renderService.dimensions.css.cell.width.toFixed(0);
        const cellHeight = this._renderService.dimensions.css.cell.height.toFixed(0);
        this.coreService.triggerDataEvent(`${C0.ESC}[6;${cellHeight};${cellWidth}t`);
        break;
    }
  }
}
function wasModifierKeyOnlyEvent(ev) {
  return ev.keyCode === 16 || // Shift
  ev.keyCode === 17 || // Ctrl
  ev.keyCode === 18 || // Alt
  ev.keyCode === 91 || // Meta (Left)
  ev.keyCode === 92 || // Meta (Right)
  ev.keyCode === 93 || // Meta (Menu)
  ev.keyCode === 224 || // Meta (Firefox)
  ev.key === "Meta";
}
export {
  CoreBrowserTerminal
};
