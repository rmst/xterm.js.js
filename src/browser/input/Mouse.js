/**
 * Copyright (c) 2017 The xterm.js authors. All rights reserved.
 * @license MIT
 */
function getCoordsRelativeToElement(window, event, element) {
  const rect = element.getBoundingClientRect();
  const elementStyle = window.getComputedStyle(element);
  const leftPadding = parseInt(elementStyle.getPropertyValue("padding-left"));
  const topPadding = parseInt(elementStyle.getPropertyValue("padding-top"));
  return [
    event.clientX - rect.left - leftPadding,
    event.clientY - rect.top - topPadding
  ];
}
function getCoords(window, event, element, colCount, rowCount, hasValidCharSize, cssCellWidth, cssCellHeight, isSelection) {
  if (!hasValidCharSize) {
    return void 0;
  }
  const coords = getCoordsRelativeToElement(window, event, element);
  if (!coords) {
    return void 0;
  }
  coords[0] = Math.ceil((coords[0] + (isSelection ? cssCellWidth / 2 : 0)) / cssCellWidth);
  coords[1] = Math.ceil(coords[1] / cssCellHeight);
  coords[0] = Math.min(Math.max(coords[0], 1), colCount + (isSelection ? 1 : 0));
  coords[1] = Math.min(Math.max(coords[1], 1), rowCount);
  return coords;
}
export {
  getCoords,
  getCoordsRelativeToElement
};
