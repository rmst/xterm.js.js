/**
 * Copyright (c) 2017 The xterm.js authors. All rights reserved.
 * @license MIT
 */
var ParserStackType = /* @__PURE__ */ ((ParserStackType2) => {
  ParserStackType2[ParserStackType2["NONE"] = 0] = "NONE";
  ParserStackType2[ParserStackType2["FAIL"] = 1] = "FAIL";
  ParserStackType2[ParserStackType2["RESET"] = 2] = "RESET";
  ParserStackType2[ParserStackType2["CSI"] = 3] = "CSI";
  ParserStackType2[ParserStackType2["ESC"] = 4] = "ESC";
  ParserStackType2[ParserStackType2["OSC"] = 5] = "OSC";
  ParserStackType2[ParserStackType2["DCS"] = 6] = "DCS";
  ParserStackType2[ParserStackType2["APC"] = 7] = "APC";
  return ParserStackType2;
})(ParserStackType || {});
export {
  ParserStackType
};
