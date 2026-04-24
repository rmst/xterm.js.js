/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 */
import { createDecorator } from "../../common/services/ServiceRegistry.js";
const ICharSizeService = createDecorator("CharSizeService");
const ICoreBrowserService = createDecorator("CoreBrowserService");
const IMouseService = createDecorator("MouseService");
const IRenderService = createDecorator("RenderService");
const ISelectionService = createDecorator("SelectionService");
const ICharacterJoinerService = createDecorator("CharacterJoinerService");
const IThemeService = createDecorator("ThemeService");
const ILinkProviderService = createDecorator("LinkProviderService");
const IKeyboardService = createDecorator("KeyboardService");
export {
  ICharSizeService,
  ICharacterJoinerService,
  ICoreBrowserService,
  IKeyboardService,
  ILinkProviderService,
  IMouseService,
  IRenderService,
  ISelectionService,
  IThemeService
};
