import { Disposable, toDisposable } from "../../common/Lifecycle.js";
class LinkProviderService extends Disposable {
  constructor() {
    super();
    this.linkProviders = [];
    this._register(toDisposable(() => this.linkProviders.length = 0));
  }
  registerLinkProvider(linkProvider) {
    this.linkProviders.push(linkProvider);
    return {
      dispose: () => {
        const providerIndex = this.linkProviders.indexOf(linkProvider);
        if (providerIndex !== -1) {
          this.linkProviders.splice(providerIndex, 1);
        }
      }
    };
  }
}
export {
  LinkProviderService
};
