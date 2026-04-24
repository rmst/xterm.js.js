/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { createDecorator } from "./ServiceRegistry.js";
const IBufferService = createDecorator("BufferService");
const ICoreMouseService = createDecorator("CoreMouseService");
const ICoreService = createDecorator("CoreService");
const ICharsetService = createDecorator("CharsetService");
const IInstantiationService = createDecorator("InstantiationService");
var LogLevelEnum = /* @__PURE__ */ ((LogLevelEnum2) => {
  LogLevelEnum2[LogLevelEnum2["TRACE"] = 0] = "TRACE";
  LogLevelEnum2[LogLevelEnum2["DEBUG"] = 1] = "DEBUG";
  LogLevelEnum2[LogLevelEnum2["INFO"] = 2] = "INFO";
  LogLevelEnum2[LogLevelEnum2["WARN"] = 3] = "WARN";
  LogLevelEnum2[LogLevelEnum2["ERROR"] = 4] = "ERROR";
  LogLevelEnum2[LogLevelEnum2["OFF"] = 5] = "OFF";
  return LogLevelEnum2;
})(LogLevelEnum || {});
const ILogService = createDecorator("LogService");
const IOptionsService = createDecorator("OptionsService");
const IOscLinkService = createDecorator("OscLinkService");
const IUnicodeService = createDecorator("UnicodeService");
const IDecorationService = createDecorator("DecorationService");
export {
  IBufferService,
  ICharsetService,
  ICoreMouseService,
  ICoreService,
  IDecorationService,
  IInstantiationService,
  ILogService,
  IOptionsService,
  IOscLinkService,
  IUnicodeService,
  LogLevelEnum
};
