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
 * Copyright (c) 2018, 2023 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { INVERTED_DEFAULT_COLOR } from "../shared/Constants.js";
import { WHITESPACE_CELL_CHAR, Attributes } from "../../../common/buffer/Constants.js";
import { CellData } from "../../../common/buffer/CellData.js";
import { ICoreService, IDecorationService, IOptionsService } from "../../../common/services/Services.js";
import { channels, color } from "../../../common/Color.js";
import { ICharacterJoinerService, ICoreBrowserService, IThemeService } from "../../services/Services.js";
import { JoinedCellData } from "../../services/CharacterJoinerService.js";
import { treatGlyphAsBackgroundColor } from "../shared/RendererUtils.js";
import { AttributeData } from "../../../common/buffer/AttributeData.js";
var RowCss = /* @__PURE__ */ ((RowCss2) => {
  RowCss2["BOLD_CLASS"] = "xterm-bold";
  RowCss2["DIM_CLASS"] = "xterm-dim";
  RowCss2["ITALIC_CLASS"] = "xterm-italic";
  RowCss2["UNDERLINE_CLASS"] = "xterm-underline";
  RowCss2["OVERLINE_CLASS"] = "xterm-overline";
  RowCss2["STRIKETHROUGH_CLASS"] = "xterm-strikethrough";
  RowCss2["BLINK_HIDDEN_CLASS"] = "xterm-blink-hidden";
  RowCss2["CURSOR_CLASS"] = "xterm-cursor";
  RowCss2["CURSOR_BLINK_CLASS"] = "xterm-cursor-blink";
  RowCss2["CURSOR_STYLE_BLOCK_CLASS"] = "xterm-cursor-block";
  RowCss2["CURSOR_STYLE_OUTLINE_CLASS"] = "xterm-cursor-outline";
  RowCss2["CURSOR_STYLE_BAR_CLASS"] = "xterm-cursor-bar";
  RowCss2["CURSOR_STYLE_UNDERLINE_CLASS"] = "xterm-cursor-underline";
  return RowCss2;
})(RowCss || {});
let DomRendererRowFactory = class {
  constructor(_document, _characterJoinerService, _optionsService, _coreBrowserService, _coreService, _decorationService, _themeService) {
    this._document = _document;
    this._characterJoinerService = _characterJoinerService;
    this._optionsService = _optionsService;
    this._coreBrowserService = _coreBrowserService;
    this._coreService = _coreService;
    this._decorationService = _decorationService;
    this._themeService = _themeService;
    this._workCell = new CellData();
    this._columnSelectMode = false;
    this.defaultSpacing = 0;
  }
  handleSelectionChanged(start, end, columnSelectMode) {
    this._selectionStart = start;
    this._selectionEnd = end;
    this._columnSelectMode = columnSelectMode;
  }
  createRow(lineData, row, isCursorRow, cursorStyle, cursorInactiveStyle, cursorX, cursorBlink, blinkOn, cellWidth, widthCache, linkStart, linkEnd, rowInfo) {
    const elements = [];
    if (rowInfo) {
      rowInfo.hasBlinkingCells = false;
    }
    const joinedRanges = this._characterJoinerService.getJoinedCharacters(row);
    const colors = this._themeService.colors;
    let lineLength = lineData.getNoBgTrimmedLength();
    if (isCursorRow && lineLength < cursorX + 1) {
      lineLength = cursorX + 1;
    }
    let charElement;
    let cellAmount = 0;
    let text = "";
    let i = 0;
    let oldBg = 0;
    let oldFg = 0;
    let oldExt = 0;
    let oldLinkHover = false;
    let oldSpacing = 0;
    let oldIsInSelection = false;
    let spacing = 0;
    let skipJoinedCheckUntilX = 0;
    const classes = [];
    const hasHover = linkStart !== -1 && linkEnd !== -1;
    for (let x = 0; x < lineLength; x++) {
      lineData.loadCell(x, this._workCell);
      let width = this._workCell.getWidth();
      if (width === 0) {
        continue;
      }
      let isJoined = false;
      let isValidJoinRange = x >= skipJoinedCheckUntilX;
      let lastCharX = x;
      let cell = this._workCell;
      if (joinedRanges.length > 0 && x === joinedRanges[0][0] && isValidJoinRange) {
        const range = joinedRanges.shift();
        const firstSelectionState = this._isCellInSelection(range[0], row);
        for (i = range[0] + 1; i < range[1]; i++) {
          isValidJoinRange &&= firstSelectionState === this._isCellInSelection(i, row);
        }
        isValidJoinRange &&= !isCursorRow || cursorX < range[0] || cursorX >= range[1];
        if (!isValidJoinRange) {
          skipJoinedCheckUntilX = range[1];
        } else {
          isJoined = true;
          cell = new JoinedCellData(
            this._workCell,
            lineData.translateToString(true, range[0], range[1]),
            range[1] - range[0]
          );
          lastCharX = range[1] - 1;
          width = cell.getWidth();
        }
      }
      const isInSelection = this._isCellInSelection(x, row);
      const isCursorCell = isCursorRow && x === cursorX;
      const isLinkHover = hasHover && x >= linkStart && x <= linkEnd;
      if (rowInfo && cell.isBlink()) {
        rowInfo.hasBlinkingCells = true;
      }
      const isBlinkHidden = !blinkOn && cell.isBlink();
      if (isBlinkHidden) {
        classes.push("xterm-blink-hidden" /* BLINK_HIDDEN_CLASS */);
      }
      let isDecorated = false;
      this._decorationService.forEachDecorationAtCell(x, row, void 0, (d) => {
        isDecorated = true;
      });
      let chars = cell.getChars() || WHITESPACE_CELL_CHAR;
      if (chars === " " && (cell.isUnderline() || cell.isOverline())) {
        chars = "\xA0";
      }
      spacing = width * cellWidth - widthCache.get(chars, cell.isBold(), cell.isItalic());
      if (!charElement) {
        charElement = this._document.createElement("span");
      } else {
        if (cellAmount && (isInSelection && oldIsInSelection || !isInSelection && !oldIsInSelection && cell.bg === oldBg) && (isInSelection && oldIsInSelection && colors.selectionForeground || cell.fg === oldFg) && cell.extended.ext === oldExt && isLinkHover === oldLinkHover && spacing === oldSpacing && !isCursorCell && !isJoined && !isDecorated && isValidJoinRange) {
          if (cell.isInvisible()) {
            text += WHITESPACE_CELL_CHAR;
          } else {
            text += chars;
          }
          cellAmount++;
          continue;
        } else {
          if (cellAmount) {
            charElement.textContent = text;
          }
          charElement = this._document.createElement("span");
          cellAmount = 0;
          text = "";
        }
      }
      oldBg = cell.bg;
      oldFg = cell.fg;
      oldExt = cell.extended.ext;
      oldLinkHover = isLinkHover;
      oldSpacing = spacing;
      oldIsInSelection = isInSelection;
      if (isJoined) {
        if (cursorX >= x && cursorX <= lastCharX) {
          cursorX = x;
        }
      }
      if (!this._coreService.isCursorHidden && isCursorCell && this._coreService.isCursorInitialized) {
        classes.push("xterm-cursor" /* CURSOR_CLASS */);
        if (this._coreBrowserService.isFocused) {
          if (cursorBlink) {
            classes.push("xterm-cursor-blink" /* CURSOR_BLINK_CLASS */);
          }
          classes.push(
            cursorStyle === "bar" ? "xterm-cursor-bar" /* CURSOR_STYLE_BAR_CLASS */ : cursorStyle === "underline" ? "xterm-cursor-underline" /* CURSOR_STYLE_UNDERLINE_CLASS */ : "xterm-cursor-block" /* CURSOR_STYLE_BLOCK_CLASS */
          );
        } else {
          if (cursorInactiveStyle) {
            switch (cursorInactiveStyle) {
              case "outline":
                classes.push("xterm-cursor-outline" /* CURSOR_STYLE_OUTLINE_CLASS */);
                break;
              case "block":
                classes.push("xterm-cursor-block" /* CURSOR_STYLE_BLOCK_CLASS */);
                break;
              case "bar":
                classes.push("xterm-cursor-bar" /* CURSOR_STYLE_BAR_CLASS */);
                break;
              case "underline":
                classes.push("xterm-cursor-underline" /* CURSOR_STYLE_UNDERLINE_CLASS */);
                break;
              default:
                break;
            }
          }
        }
      }
      if (cell.isBold()) {
        classes.push("xterm-bold" /* BOLD_CLASS */);
      }
      if (cell.isItalic()) {
        classes.push("xterm-italic" /* ITALIC_CLASS */);
      }
      if (cell.isDim()) {
        classes.push("xterm-dim" /* DIM_CLASS */);
      }
      if (cell.isInvisible()) {
        text = WHITESPACE_CELL_CHAR;
      } else {
        text = cell.getChars() || WHITESPACE_CELL_CHAR;
      }
      if (cell.isUnderline()) {
        classes.push(`${"xterm-underline" /* UNDERLINE_CLASS */}-${cell.extended.underlineStyle}`);
        if (text === " ") {
          text = "\xA0";
        }
        if (!cell.isUnderlineColorDefault()) {
          if (cell.isUnderlineColorRGB()) {
            charElement.style.textDecorationColor = `rgb(${AttributeData.toColorRGB(cell.getUnderlineColor()).join(",")})`;
          } else {
            let fg2 = cell.getUnderlineColor();
            if (this._optionsService.rawOptions.drawBoldTextInBrightColors && cell.isBold() && fg2 < 8) {
              fg2 += 8;
            }
            charElement.style.textDecorationColor = colors.ansi[fg2].css;
          }
        }
      }
      if (cell.isOverline()) {
        classes.push("xterm-overline" /* OVERLINE_CLASS */);
        if (text === " ") {
          text = "\xA0";
        }
      }
      if (cell.isStrikethrough()) {
        classes.push("xterm-strikethrough" /* STRIKETHROUGH_CLASS */);
      }
      if (isLinkHover) {
        charElement.style.textDecoration = "underline";
      }
      let fg = cell.getFgColor();
      let fgColorMode = cell.getFgColorMode();
      let bg = cell.getBgColor();
      let bgColorMode = cell.getBgColorMode();
      const isInverse = !!cell.isInverse();
      if (isInverse) {
        const temp = fg;
        fg = bg;
        bg = temp;
        const temp2 = fgColorMode;
        fgColorMode = bgColorMode;
        bgColorMode = temp2;
      }
      let bgOverride;
      let fgOverride;
      let isTop = false;
      this._decorationService.forEachDecorationAtCell(x, row, void 0, (d) => {
        if (d.options.layer !== "top" && isTop) {
          return;
        }
        if (d.backgroundColorRGB) {
          bgColorMode = Attributes.CM_RGB;
          bg = d.backgroundColorRGB.rgba >> 8 & 16777215;
          bgOverride = d.backgroundColorRGB;
        }
        if (d.foregroundColorRGB) {
          fgColorMode = Attributes.CM_RGB;
          fg = d.foregroundColorRGB.rgba >> 8 & 16777215;
          fgOverride = d.foregroundColorRGB;
        }
        isTop = d.options.layer === "top";
      });
      if (!isTop && isInSelection) {
        bgOverride = this._coreBrowserService.isFocused ? colors.selectionBackgroundOpaque : colors.selectionInactiveBackgroundOpaque;
        bg = bgOverride.rgba >> 8 & 16777215;
        bgColorMode = Attributes.CM_RGB;
        isTop = true;
        if (colors.selectionForeground) {
          fgColorMode = Attributes.CM_RGB;
          fg = colors.selectionForeground.rgba >> 8 & 16777215;
          fgOverride = colors.selectionForeground;
        }
      }
      if (isTop) {
        classes.push("xterm-decoration-top");
      }
      let resolvedBg;
      switch (bgColorMode) {
        case Attributes.CM_P16:
        case Attributes.CM_P256:
          resolvedBg = colors.ansi[bg];
          classes.push(`xterm-bg-${bg}`);
          break;
        case Attributes.CM_RGB:
          resolvedBg = channels.toColor(bg >> 16, bg >> 8 & 255, bg & 255);
          this._addStyle(charElement, `background-color:#${(bg >>> 0).toString(16).padStart(6, "0")}`);
          break;
        case Attributes.CM_DEFAULT:
        default:
          if (isInverse) {
            resolvedBg = colors.foreground;
            classes.push(`xterm-bg-${INVERTED_DEFAULT_COLOR}`);
          } else {
            resolvedBg = colors.background;
          }
      }
      if (!bgOverride) {
        if (cell.isDim()) {
          bgOverride = color.multiplyOpacity(resolvedBg, 0.5);
        }
      }
      switch (fgColorMode) {
        case Attributes.CM_P16:
        case Attributes.CM_P256:
          if (cell.isBold() && fg < 8 && this._optionsService.rawOptions.drawBoldTextInBrightColors) {
            fg += 8;
          }
          if (!this._applyMinimumContrast(charElement, resolvedBg, colors.ansi[fg], cell, bgOverride, void 0)) {
            classes.push(`xterm-fg-${fg}`);
          }
          break;
        case Attributes.CM_RGB:
          const color2 = channels.toColor(
            fg >> 16 & 255,
            fg >> 8 & 255,
            fg & 255
          );
          if (!this._applyMinimumContrast(charElement, resolvedBg, color2, cell, bgOverride, fgOverride)) {
            this._addStyle(charElement, `color:#${fg.toString(16).padStart(6, "0")}`);
          }
          break;
        case Attributes.CM_DEFAULT:
        default:
          if (!this._applyMinimumContrast(charElement, resolvedBg, colors.foreground, cell, bgOverride, fgOverride)) {
            if (isInverse) {
              classes.push(`xterm-fg-${INVERTED_DEFAULT_COLOR}`);
            }
          }
      }
      if (classes.length) {
        charElement.className = classes.join(" ");
        classes.length = 0;
      }
      if (!isCursorCell && !isJoined && !isDecorated && isValidJoinRange) {
        cellAmount++;
      } else {
        charElement.textContent = text;
      }
      if (spacing !== this.defaultSpacing) {
        charElement.style.letterSpacing = `${spacing}px`;
      }
      elements.push(charElement);
      x = lastCharX;
    }
    if (charElement && cellAmount) {
      charElement.textContent = text;
    }
    return elements;
  }
  _applyMinimumContrast(element, bg, fg, cell, bgOverride, fgOverride) {
    if (this._optionsService.rawOptions.minimumContrastRatio === 1 || treatGlyphAsBackgroundColor(cell.getCode())) {
      return false;
    }
    const cache = this._getContrastCache(cell);
    let adjustedColor = void 0;
    if (!bgOverride && !fgOverride) {
      adjustedColor = cache.getColor(bg.rgba, fg.rgba);
    }
    if (adjustedColor === void 0) {
      const ratio = this._optionsService.rawOptions.minimumContrastRatio / (cell.isDim() ? 2 : 1);
      adjustedColor = color.ensureContrastRatio(bgOverride ?? bg, fgOverride ?? fg, ratio);
      cache.setColor((bgOverride ?? bg).rgba, (fgOverride ?? fg).rgba, adjustedColor ?? null);
    }
    if (adjustedColor) {
      this._addStyle(element, `color:${adjustedColor.css}`);
      return true;
    }
    return false;
  }
  _getContrastCache(cell) {
    if (cell.isDim()) {
      return this._themeService.colors.halfContrastCache;
    }
    return this._themeService.colors.contrastCache;
  }
  _addStyle(element, style) {
    element.setAttribute("style", `${element.getAttribute("style") || ""}${style};`);
  }
  _isCellInSelection(x, y) {
    const start = this._selectionStart;
    const end = this._selectionEnd;
    if (!start || !end) {
      return false;
    }
    if (this._columnSelectMode) {
      if (start[0] <= end[0]) {
        return x >= start[0] && y >= start[1] && x < end[0] && y <= end[1];
      }
      return x < start[0] && y >= start[1] && x >= end[0] && y <= end[1];
    }
    return y > start[1] && y < end[1] || start[1] === end[1] && y === start[1] && x >= start[0] && x < end[0] || start[1] < end[1] && y === end[1] && x < end[0] || start[1] < end[1] && y === start[1] && x >= start[0];
  }
};
DomRendererRowFactory = __decorateClass([
  __decorateParam(1, ICharacterJoinerService),
  __decorateParam(2, IOptionsService),
  __decorateParam(3, ICoreBrowserService),
  __decorateParam(4, ICoreService),
  __decorateParam(5, IDecorationService),
  __decorateParam(6, IThemeService)
], DomRendererRowFactory);
export {
  DomRendererRowFactory,
  RowCss
};
