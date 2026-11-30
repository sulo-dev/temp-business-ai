// src/__tests__/api-ai-chat.test.ts
import { describe, it, expect } from "vitest";
import { POST } from "@/app/api/ai/chat/route";

describe("API Route /api/ai/chat", () => {
  it("Mengembalikan status 400 jika pesan kosong", async () => {
    const req = new Request("http://localhost:3000/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "   ", routeRole: "OWNER" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("Mengembalikan mode FALLBACK secara aman jika API key belum dikonfigurasi", async () => {
    const req = new Request("http://localhost:3000/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Ringkas penjualan hari ini",
        routeRole: "MANAGER",
        actorName: "Manager Toko",
        contextSnapshot: {},
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.mode).toBe("FALLBACK");
  });
});