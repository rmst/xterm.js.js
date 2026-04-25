/**
 * Copyright (c) 2017 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { channels, css } from "../common/Color.js";
const DEFAULT_ANSI_COLORS = Object.freeze((() => {
  const colors = [
    // dark:
    css.toColor("#2e3436"),
    css.toColor("#cc0000"),
    css.toColor("#4e9a06"),
    css.toColor("#c4a000"),
    css.toColor("#3465a4"),
    css.toColor("#75507b"),
    css.toColor("#06989a"),
    css.toColor("#d3d7cf"),
    // bright:
    css.toColor("#555753"),
    css.toColor("#ef2929"),
    css.toColor("#8ae234"),
    css.toColor("#fce94f"),
    css.toColor("#729fcf"),
    css.toColor("#ad7fa8"),
    css.toColor("#34e2e2"),
    css.toColor("#eeeeec")
  ];
  const v = [0, 95, 135, 175, 215, 255];
  for (let i = 0; i < 216; i++) {
    const r = v[i / 36 % 6 | 0];
    const g = v[i / 6 % 6 | 0];
    const b = v[i % 6];
    colors.push({
      css: channels.toCss(r, g, b),
      rgba: channels.toRgba(r, g, b)
    });
  }
  for (let i = 0; i < 24; i++) {
    const c = 8 + i * 10;
    colors.push({
      css: channels.toCss(c, c, c),
      rgba: channels.toRgba(c, c, c)
    });
  }
  return colors;
})());
export {
  DEFAULT_ANSI_COLORS
};
