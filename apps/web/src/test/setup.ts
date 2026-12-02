import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { installBrowserShims } from "./mocks/browserShims";

installBrowserShims();

afterEach(() => {
  cleanup();
});
