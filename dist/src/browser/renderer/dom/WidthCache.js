/**
 * Copyright (c) 2023 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { throwIfFalsy } from "../shared/RendererUtils.js";
var WidthCacheSettings = /* @__PURE__ */ ((WidthCacheSettings2) => {
  WidthCacheSettings2[WidthCacheSettings2["FLAT_UNSET"] = -9999] = "FLAT_UNSET";
  WidthCacheSettings2[WidthCacheSettings2["FLAT_SIZE"] = 256] = "FLAT_SIZE";
  WidthCacheSettings2[WidthCacheSettings2["REPEAT"] = 32] = "REPEAT";
  return WidthCacheSettings2;
})(WidthCacheSettings || {});
var FontVariant = /* @__PURE__ */ ((FontVariant2) => {
  FontVariant2[FontVariant2["REGULAR"] = 0] = "REGULAR";
  FontVariant2[FontVariant2["BOLD"] = 1] = "BOLD";
  FontVariant2[FontVariant2["ITALIC"] = 2] = "ITALIC";
  FontVariant2[FontVariant2["BOLD_ITALIC"] = 3] = "BOLD_ITALIC";
  return FontVariant2;
})(FontVariant || {});
class WidthCache {
  constructor(canvasFactory = () => new WidthCacheFontVariantCanvas()) {
    // flat cache for regular variant up to CacheSettings.FLAT_SIZE
    // NOTE: ~4x faster access than holey (serving >>80% of terminal content)
    //       It has a small memory footprint (only 1MB for full BMP caching),
    //       still the sweet spot is not reached before touching 32k different codepoints,
    //       thus we store the remaining <<20% of terminal data in a holey structure.
    this._flat = new Float32Array(256 /* FLAT_SIZE */);
    this._font = "";
    this._fontSize = 0;
    this._weight = "normal";
    this._weightBold = "bold";
    this._canvasElements = [];
    this._canvasElements = [
      canvasFactory(),
      canvasFactory(),
      canvasFactory(),
      canvasFactory()
    ];
    this.clear();
  }
  dispose() {
    this._canvasElements.length = 0;
    this._holey = void 0;
  }
  /**
   * Clear the width cache.
   */
  clear() {
    this._flat.fill(-9999 /* FLAT_UNSET */);
    this._holey = /* @__PURE__ */ new Map();
  }
  /**
   * Set the font for measuring.
   * Must be called for any changes on font settings.
   * Also clears the cache.
   */
  setFont(font, fontSize, weight, weightBold) {
    if (font === this._font && fontSize === this._fontSize && weight === this._weight && weightBold === this._weightBold) {
      return;
    }
    this._font = font;
    this._fontSize = fontSize;
    this._weight = weight;
    this._weightBold = weightBold;
    this._canvasElements[0 /* REGULAR */].setFont(font, fontSize, weight, false);
    this._canvasElements[1 /* BOLD */].setFont(font, fontSize, weightBold, false);
    this._canvasElements[2 /* ITALIC */].setFont(font, fontSize, weight, true);
    this._canvasElements[3 /* BOLD_ITALIC */].setFont(font, fontSize, weightBold, true);
    this.clear();
  }
  /**
   * Get the render width for cell content `c` with current font settings.
   * `variant` denotes the font variant to be used.
   */
  get(c, bold, italic) {
    let cp = 0;
    if (!bold && !italic && c.length === 1 && (cp = c.charCodeAt(0)) < 256 /* FLAT_SIZE */) {
      if (this._flat[cp] !== -9999 /* FLAT_UNSET */) {
        return this._flat[cp];
      }
      const width2 = this._measure(c, 0);
      if (width2 > 0) {
        this._flat[cp] = width2;
      }
      return width2;
    }
    let key = c;
    if (bold) key += "B";
    if (italic) key += "I";
    let width = this._holey.get(key);
    if (width === void 0) {
      let variant = 0;
      if (bold) variant |= 1 /* BOLD */;
      if (italic) variant |= 2 /* ITALIC */;
      width = this._measure(c, variant);
      if (width > 0) {
        this._holey.set(key, width);
      }
    }
    return width;
  }
  _measure(c, variant) {
    return this._canvasElements[variant].measure(c);
  }
}
class WidthCacheFontVariantCanvas {
  constructor() {
    if (typeof OffscreenCanvas !== "undefined") {
      this._canvas = new OffscreenCanvas(1, 1);
      this._ctx = throwIfFalsy(this._canvas.getContext("2d"));
    } else {
      this._canvas = document.createElement("canvas");
      this._canvas.width = 1;
      this._canvas.height = 1;
      this._ctx = throwIfFalsy(this._canvas.getContext("2d"));
    }
  }
  setFont(fontFamily, fontSize, fontWeight, italic) {
    const fontStyle = italic ? "italic" : "";
    this._ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`.trim();
  }
  measure(c) {
    return this._ctx.measureText(c).width;
  }
}
export {
  WidthCache,
  WidthCacheSettings
};
