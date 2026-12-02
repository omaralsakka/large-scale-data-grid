const VIEW_HEIGHT = 600;
const VIEW_WIDTH = 1200;

/**
 * jsdom has no layout. These shims give every element a size and every observer a no-op, which
 * is enough for AG Grid to render its first screen of rows in integration tests.
 */
export const installBrowserShims = () => {
  class ResizeObserverShim {
    callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  Object.assign(globalThis, { ResizeObserver: ResizeObserverShim });

  Object.defineProperties(HTMLElement.prototype, {
    offsetHeight: { configurable: true, get: () => VIEW_HEIGHT },
    offsetWidth: { configurable: true, get: () => VIEW_WIDTH },
    clientHeight: { configurable: true, get: () => VIEW_HEIGHT },
    clientWidth: { configurable: true, get: () => VIEW_WIDTH },
  });

  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
};
