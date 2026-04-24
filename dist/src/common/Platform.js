/**
 * Copyright (c) 2016 The xterm.js authors. All rights reserved.
 * @license MIT
 */
const isNode = typeof process !== "undefined" && "title" in process && (typeof navigator === "undefined" || navigator.userAgent.startsWith("Node.js/")) ? true : false;
const userAgent = isNode ? "node" : navigator.userAgent;
const platform = isNode ? "node" : navigator.platform;
const isFirefox = userAgent.includes("Firefox");
const isChrome = userAgent.includes("Chrome");
const isLegacyEdge = userAgent.includes("Edge");
const isSafari = /^((?!chrome|android).)*safari/i.test(userAgent);
function getZoomFactor(_targetWindow) {
  return 1;
}
function getSafariVersion() {
  if (!isSafari) {
    return 0;
  }
  const majorVersion = userAgent.match(/Version\/(\d+)/);
  if (majorVersion === null || majorVersion.length < 2) {
    return 0;
  }
  return parseInt(majorVersion[1]);
}
const isMac = ["Macintosh", "MacIntel", "MacPPC", "Mac68K"].includes(platform);
const isWindows = ["Windows", "Win16", "Win32", "WinCE"].includes(platform);
const isLinux = platform.indexOf("Linux") >= 0;
const isChromeOS = /\bCrOS\b/.test(userAgent);
export {
  getSafariVersion,
  getZoomFactor,
  isChrome,
  isChromeOS,
  isFirefox,
  isLegacyEdge,
  isLinux,
  isMac,
  isNode,
  isSafari,
  isWindows
};
