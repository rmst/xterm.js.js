/**
 * Copyright (c) 2017 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { ViewportConstants } from "../../../src/browser/shared/Constants.js";
const MINIMUM_COLS = 2;
const MINIMUM_ROWS = 1;
function getWindow(e) {
  if (e?.ownerDocument?.defaultView) {
    return e.ownerDocument.defaultView;
  }
  return window;
}
function _getComputedStyle(el) {
  return getWindow(el).getComputedStyle(el, null);
}
class FitAddon {
  activate(terminal) {
    this._terminal = terminal;
  }
  dispose() {
  }
  fit() {
    const dims = this.proposeDimensions();
    if (!dims || !this._terminal || isNaN(dims.cols) || isNaN(dims.rows)) {
      return;
    }
    if (this._terminal.rows !== dims.rows || this._terminal.cols !== dims.cols) {
      this._terminal.resize(dims.cols, dims.rows);
    }
  }
  proposeDimensions() {
    if (!this._terminal) {
      return void 0;
    }
    if (!this._terminal.element || !this._terminal.element.parentElement) {
      return void 0;
    }
    const dims = this._terminal.dimensions;
    if (!dims || dims.css.cell.width === 0 || dims.css.cell.height === 0) {
      return void 0;
    }
    const showScrollbar = this._terminal.options.scrollbar?.showScrollbar ?? true;
    const scrollbarWidth = this._terminal.options.scrollback === 0 || !showScrollbar ? 0 : this._terminal.options.scrollbar?.width ?? ViewportConstants.DEFAULT_SCROLL_BAR_WIDTH;
    const parentElementStyle = _getComputedStyle(this._terminal.element.parentElement);
    const parentElementHeight = parseInt(parentElementStyle.getPropertyValue("height"));
    const parentElementWidth = Math.max(0, parseInt(parentElementStyle.getPropertyValue("width")));
    const elementStyle = _getComputedStyle(this._terminal.element);
    const elementPadding = {
      top: parseInt(elementStyle.getPropertyValue("padding-top")),
      bottom: parseInt(elementStyle.getPropertyValue("padding-bottom")),
      right: parseInt(elementStyle.getPropertyValue("padding-right")),
      left: parseInt(elementStyle.getPropertyValue("padding-left"))
    };
    const elementPaddingVer = elementPadding.top + elementPadding.bottom;
    const elementPaddingHor = elementPadding.right + elementPadding.left;
    const availableHeight = parentElementHeight - elementPaddingVer;
    const availableWidth = parentElementWidth - elementPaddingHor - scrollbarWidth;
    const geometry = {
      cols: Math.max(MINIMUM_COLS, Math.floor(availableWidth / dims.css.cell.width)),
      rows: Math.max(MINIMUM_ROWS, Math.floor(availableHeight / dims.css.cell.height))
    };
    return geometry;
  }
}
export {
  FitAddon
};
