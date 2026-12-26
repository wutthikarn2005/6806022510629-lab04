// @vitest-environment jsdom
// เปิดแอปจาก main.tsx จริง ๆ (ให้ไว้ ห้ามแก้ไฟล์นี้)
import { configure, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { startFakeServer } from "./fakeServer";

configure({ getElementError: (message) => new Error(message ?? "") });

test("CP2 main.tsx ครอบ <App /> ด้วย QueryClientProvider แล้วหน้าเว็บขึ้นรายการ", async () => {
  startFakeServer();
  const setup = vi.spyOn(console, "error").mockImplementation(() => {});
  document.body.innerHTML = '<div id="root"></div>';
  let problem = "";
  window.addEventListener("error", (event) => {
    problem = event.message;
    event.preventDefault();
  });
  const main = import.meta.glob<string>("../src/main.tsx", { query: "?raw", import: "default", eager: true });
  const code = (Object.values(main)[0] ?? "").replace(/\/\/.*$/gm, ""); // ไม่นับคอมเมนต์
  expect(code, "main.tsx ยังไม่มี <QueryClientProvider client={queryClient}> (สไลด์ C2)").toContain(
    "<QueryClientProvider",
  );
  await import("../src/main");
  await waitFor(() => expect(screen.queryAllByRole("listitem"), problem || "หน้าเว็บไม่ขึ้นรายการ").toHaveLength(4), {
    timeout: 3000,
  });
  setup.mockRestore();
});
