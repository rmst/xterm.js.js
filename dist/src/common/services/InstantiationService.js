/**
 * Copyright (c) 2019 The xterm.js authors. All rights reserved.
 * @license MIT
 *
 * This was heavily inspired from microsoft/vscode's dependency injection system (MIT).
 */
import { IInstantiationService } from "./Services.js";
import { getServiceDependencies } from "./ServiceRegistry.js";
class ServiceCollection {
  constructor(...entries) {
    this._entries = /* @__PURE__ */ new Map();
    for (const [id, service] of entries) {
      this.set(id, service);
    }
  }
  set(id, instance) {
    const result = this._entries.get(id);
    this._entries.set(id, instance);
    return result;
  }
  forEach(callback) {
    for (const [key, value] of this._entries.entries()) {
      callback(key, value);
    }
  }
  has(id) {
    return this._entries.has(id);
  }
  get(id) {
    return this._entries.get(id);
  }
}
class InstantiationService {
  constructor() {
    this._services = new ServiceCollection();
    this._services.set(IInstantiationService, this);
  }
  setService(id, instance) {
    this._services.set(id, instance);
  }
  getService(id) {
    return this._services.get(id);
  }
  createInstance(ctor, ...args) {
    const serviceDependencies = getServiceDependencies(ctor).sort((a, b) => a.index - b.index);
    const serviceArgs = [];
    for (const dependency of serviceDependencies) {
      const service = this._services.get(dependency.id);
      if (!service) {
        throw new Error(`[createInstance] ${ctor.name} depends on UNKNOWN service ${dependency.id._id}.`);
      }
      serviceArgs.push(service);
    }
    const firstServiceArgPos = serviceDependencies.length > 0 ? serviceDependencies[0].index : args.length;
    if (args.length !== firstServiceArgPos) {
      throw new Error(`[createInstance] First service dependency of ${ctor.name} at position ${firstServiceArgPos + 1} conflicts with ${args.length} static arguments`);
    }
    return new ctor(...[...args, ...serviceArgs]);
  }
}
export {
  InstantiationService,
  ServiceCollection
};
