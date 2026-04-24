/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { WebLinkProvider } from "./WebLinkProvider";
const strictUrlRegex = /(https?|HTTPS?):[/]{2}[^\s"'!*(){}|\\\^<>`]*[^\s"':,.!?{}|\\\^~\[\]`()<>]/;
function handleLink(event, uri) {
  const newWindow = window.open();
  if (newWindow) {
    try {
      newWindow.opener = null;
    } catch {
    }
    newWindow.location.href = uri;
  } else {
    console.warn("Opening link blocked as opener could not be cleared");
  }
}
class WebLinksAddon {
  constructor(_handler = handleLink, _options = {}) {
    this._handler = _handler;
    this._options = _options;
  }
  activate(terminal) {
    this._terminal = terminal;
    const options = this._options;
    const regex = options.urlRegex ?? strictUrlRegex;
    this._linkProvider = this._terminal.registerLinkProvider(new WebLinkProvider(this._terminal, regex, this._handler, options));
  }
  dispose() {
    this._linkProvider?.dispose();
  }
}
export {
  WebLinksAddon
};
