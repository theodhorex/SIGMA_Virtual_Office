import { describe, expect, it } from "vitest";
import { GET } from "./route.js";

describe("GET /api/health", () => {
  it("mengembalikan status ok", async () => {
    const response = await GET();
    const body = (await response.json()) as { status: string; service: string };
    expect(response.status).toBe(200);
    expect(body).toEqual({ status: "ok", service: "web" });
  });
});
