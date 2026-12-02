import { describe, expect, it } from "vitest";
import { createRealtimeApp } from "./index.js";

describe("createRealtimeApp", () => {
  it("membuat instance server HTTP dan Socket.IO", () => {
    const app = createRealtimeApp("http://localhost:3000", {
      checkUserActive: async () => [],
    });
    expect(app.httpServer).toBeDefined();
    expect(app.io).toBeDefined();
    app.stopChecks();
    app.io.close();
  });
});
