/**
 * Copyright (c) 2018 The xterm.js authors. All rights reserved.
 * @license MIT
 */
let promptLabelInternal = "Terminal input";
const promptLabel = {
  get: () => promptLabelInternal,
  set: (value) => promptLabelInternal = value
};
let tooMuchOutputInternal = "Too much output to announce, navigate to rows manually to read";
const tooMuchOutput = {
  get: () => tooMuchOutputInternal,
  set: (value) => tooMuchOutputInternal = value
};
export {
  promptLabel,
  tooMuchOutput
};
