import * as dom from "../Dom";
import { StandardMouseEvent } from "./mouseEvent";
import { Disposable } from "../../common/Lifecycle.js";
class Widget extends Disposable {
  _onclick(domNode, listener) {
    this._register(dom.addDisposableListener(domNode, dom.eventType.CLICK, (e) => listener(new StandardMouseEvent(dom.getWindow(domNode), e))));
  }
  _onmouseover(domNode, listener) {
    this._register(dom.addDisposableListener(domNode, dom.eventType.MOUSE_OVER, (e) => listener(new StandardMouseEvent(dom.getWindow(domNode), e))));
  }
  _onmouseleave(domNode, listener) {
    this._register(dom.addDisposableListener(domNode, dom.eventType.MOUSE_LEAVE, (e) => listener(new StandardMouseEvent(dom.getWindow(domNode), e))));
  }
}
export {
  Widget
};
