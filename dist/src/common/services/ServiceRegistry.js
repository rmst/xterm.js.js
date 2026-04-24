/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * This was heavily inspired from microsoft/vscode's dependency injection system (MIT).
 */
const DI_TARGET = "di$target";
const DI_DEPENDENCIES = "di$dependencies";
const serviceRegistry = /* @__PURE__ */ new Map();
function getServiceDependencies(ctor) {
  return ctor[DI_DEPENDENCIES] || [];
}
function createDecorator(id) {
  if (serviceRegistry.has(id)) {
    return serviceRegistry.get(id);
  }
  const decorator = function(target, key, index) {
    if (arguments.length !== 3) {
      throw new Error("@IServiceName-decorator can only be used to decorate a parameter");
    }
    storeServiceDependency(decorator, target, index);
  };
  decorator._id = id;
  serviceRegistry.set(id, decorator);
  return decorator;
}
function storeServiceDependency(id, target, index) {
  if (target[DI_TARGET] === target) {
    target[DI_DEPENDENCIES].push({ id, index });
  } else {
    target[DI_DEPENDENCIES] = [{ id, index }];
    target[DI_TARGET] = target;
  }
}
export {
  createDecorator,
  getServiceDependencies,
  serviceRegistry
};
