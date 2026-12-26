// server จำลองสำหรับเทส (ให้ไว้ ห้ามแก้ไฟล์นี้)
// ใช้ API ตัวเดียวกับ npm run api แต่ไม่ต้องเปิด server จริง
import { vi } from "vitest";
import { createApi } from "../server/api";

export interface Call {
  method: string;
  path: string;
  body: string;
  contentType: string;
}

export function startFakeServer() {
  const api = createApi();
  const calls: Call[] = [];
  const state = { delay: 10, mode: "ok" as "ok" | "error500" | "offline" };

  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = input instanceof Request ? input : new Request(new URL(input, "http://localhost:5173"), init);
    const call: Call = {
      method: request.method,
      path: new URL(request.url).pathname,
      contentType: request.headers.get("content-type") ?? "",
      body: await request.text(),
    };
    calls.push(call);
    await new Promise((resolve) => setTimeout(resolve, state.delay));
    if (state.mode === "offline") throw new TypeError("Failed to fetch");
    if (state.mode === "error500") return Response.json({ message: "server มีปัญหา" }, { status: 500 });
    const { status, data } = api(call);
    return data === undefined ? new Response(null, { status }) : Response.json(data, { status });
  });

  return {
    calls,
    state,
    /** คนอื่นทำรายการจากอีกเครื่อง ไม่ผ่านหน้าเว็บของเรา */
    other(method: string, path: string, body?: object): void {
      const { status } = api({ method, path, contentType: "application/json", body: JSON.stringify(body) ?? "" });
      if (status >= 400) throw new Error(`เทสเตรียมข้อมูลไม่สำเร็จ (${status})`);
    },
  };
}
