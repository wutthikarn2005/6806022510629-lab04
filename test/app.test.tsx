// @vitest-environment jsdom
// เทสหน้าจอ (ให้ไว้ ห้ามแก้ไฟล์นี้)
// เปิด <App /> ในหน้าจำลอง กดปุ่มจริง และตรวจทั้งสิ่งที่ผู้ใช้เห็นและคำขอที่ส่งไป server
// ชื่อกลุ่มบอก checkpoint: เขียน CP ไหนเสร็จ เทสกลุ่มนั้นควรผ่าน
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "../src/App";
import { startFakeServer } from "./fakeServer";

// เปิด StrictMode เหมือนใน main.tsx
// ตอนแดงให้บอกเฉพาะข้อความ ไม่พิมพ์ HTML ทั้งหน้า
configure({
  reactStrictMode: true,
  asyncUtilTimeout: 1500,
  getElementError: (message) => new Error(message ?? ""),
});

// ---------- ตัวช่วย ----------

let server: ReturnType<typeof startFakeServer>;
let client: QueryClient;

beforeEach(() => {
  server = startFakeServer();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

// retry: false เพื่อไม่ต้องรอลองใหม่ 7 วินาทีในเทสที่ server พัง
function openApp(): () => void {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  ).unmount;
}

async function openLoadedApp(): Promise<() => void> {
  const close = openApp();
  await waitFor(() => expect(rows(), "ต้องเห็น <li> ครบ 4 รายการหลังโหลดเสร็จ").toHaveLength(4));
  return close;
}

function rows(): HTMLElement[] {
  return screen.queryAllByRole("listitem");
}

// หาแถวจากชื่อ โดย "กล้อง" ต้องไม่ไปเจอ "ขาตั้งกล้อง"
function row(name: string): HTMLElement {
  const pattern = new RegExp(`(^|[^\\u0E00-\\u0E7F])${name}`);
  const li = rows().find((el) => pattern.test(el.textContent ?? ""));
  if (li === undefined) throw new Error(`ไม่พบ <li> ของ "${name}" บนหน้าจอ`);
  return li;
}

type Action = "ยืม" | "คืน" | "ลบ";

function button(name: string, action: Action): HTMLElement | null {
  return within(row(name)).queryByRole("button", { name: new RegExp(action) });
}

function press(name: string, action: Action): void {
  const target = button(name, action);
  if (target === null) throw new Error(`ไม่พบปุ่ม "${action}" ในแถวของ "${name}"`);
  fireEvent.click(target);
}

function expectSummary(total: number, free: number): void {
  expect(document.body.textContent, `บรรทัดสรุปต้องเป็น "มีอุปกรณ์ ${total} รายการ · ว่าง ${free}"`).toMatch(
    new RegExp(`มีอุปกรณ์\\s*${total}\\s*รายการ\\D*ว่าง\\s*${free}(?!\\d)`),
  );
}

function addForm(): { form: HTMLFormElement; input: HTMLInputElement; submit: HTMLElement } {
  const submit = screen.queryByRole("button", { name: /เพิ่ม/ });
  if (submit === null) throw new Error('ไม่พบปุ่ม "เพิ่ม" (App.tsx ใส่ <AddForm /> แล้วหรือยัง)');
  const form = submit.closest("form");
  if (form === null) throw new Error('ปุ่ม "เพิ่ม" ต้องอยู่ใน <form>');
  const input = within(form).queryByRole("textbox");
  if (!(input instanceof HTMLInputElement)) throw new Error("ไม่พบ <input> ใน <form>");
  return { form, input, submit };
}

function add(name: string): void {
  fireEvent.change(addForm().input, { target: { value: name } });
  fireEvent.click(addForm().submit);
}

function messages(): string {
  return screen
    .queryAllByRole("alert")
    .map((el) => el.textContent ?? "")
    .join(" ");
}

// คำขอที่แก้ข้อมูล (ไม่นับ GET)
function writes(): string[] {
  return server.calls.filter((call) => call.method !== "GET").map((call) => `${call.method} ${call.path}`);
}

function lastBody(): string {
  return server.calls.filter((call) => call.method !== "GET").at(-1)?.body ?? "";
}

async function switchTabAndBack(): Promise<void> {
  const visibility = vi.spyOn(document, "visibilityState", "get");
  await act(async () => {
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
  await act(async () => {
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
  visibility.mockRestore();
}

// ---------- เทส ----------

describe("CP1 ดึงรายการจาก API", () => {
  test("ระหว่างรอขึ้น กำลังโหลด แล้วจึงเห็นรายการ 4 ชิ้น", async () => {
    openApp();
    expect(document.body.textContent, 'ระหว่างรอต้องเห็นคำว่า "กำลังโหลด"').toContain("กำลังโหลด");
    expect(rows()).toHaveLength(0);
    await waitFor(() => expect(rows(), "ต้องมี <li> ครบ 4 รายการ").toHaveLength(4));
    expect(document.body.textContent, 'โหลดเสร็จแล้ว "กำลังโหลด" ต้องหายไป').not.toContain("กำลังโหลด");
  });

  test("ขอจาก GET /api/items และแสดงสถานะกับบรรทัดสรุปถูกต้อง", async () => {
    await openLoadedApp();
    expect(server.calls[0]).toMatchObject({ method: "GET", path: "/api/items" });
    expect(row("กล้อง").textContent).toContain("ว่าง");
    expect(row("โปรเจกเตอร์").textContent).toContain("อาจารย์");
    expectSummary(4, 2);
  });

  test("server ตอบ 500: แสดงข้อความผิดพลาด ไม่ค้างที่กำลังโหลด", async () => {
    server.state.mode = "error500";
    openApp();
    await waitFor(() =>
      expect(messages(), 'ต้องมี <p role="alert"> อย่าลืมตรวจ res.ok ใน getItems (สไลด์ B2)').not.toBe(""),
    );
    expect(document.body.textContent).not.toContain("กำลังโหลด");
    expect(rows()).toHaveLength(0);
  });

  test("ต่อ server ไม่ได้: แสดงข้อความผิดพลาด", async () => {
    server.state.mode = "offline";
    openApp();
    await waitFor(() => expect(messages(), 'ต้องมี <p role="alert"> เมื่อ fetch ถูก reject').not.toBe(""));
    expect(document.body.textContent).not.toContain("กำลังโหลด");
  });
});

describe("CP2 เปลี่ยนเป็น useQuery", () => {
  test('เก็บรายการใน cache ที่ queryKey ["items"]', async () => {
    await openLoadedApp();
    const cached = client.getQueryData(["items"]);
    expect(cached, 'ใช้ useQuery({ queryKey: ["items"], queryFn: getItems }) (สไลด์ C2)').toHaveLength(4);
  });

  test("เพื่อนยืมไประหว่างที่เราไปแท็บอื่น: กลับมาแล้วรายการเปลี่ยนเอง", async () => {
    await openLoadedApp();
    server.other("POST", "/api/items/3/borrow", { userId: "เพื่อน" });
    expect(row("ไมโครโฟน").textContent).toContain("ว่าง");
    await switchTabAndBack();
    await waitFor(() => expect(row("ไมโครโฟน").textContent).toContain("เพื่อน"));
    expectSummary(4, 1);
  });

  test("ปิดหน้าแล้วเปิดใหม่: เห็นข้อมูลจาก cache ทันที ไม่ขึ้น กำลังโหลด", async () => {
    const close = await openLoadedApp();
    close();
    render(
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>,
    );
    expect(rows(), "ข้อมูลใน cache ต้องแสดงทันที").toHaveLength(4);
  });
});

describe("CP3 แก้ข้อมูลด้วย useMutation", () => {
  test("ยืม: ส่ง POST พร้อม userId แล้วแถวเป็นของก้อง", async () => {
    await openLoadedApp();
    press("กล้อง", "ยืม");
    await waitFor(() =>
      expect(row("กล้อง").textContent, 'หน้าจอไม่เปลี่ยน: ลืม invalidateQueries หรือ queryKey ไม่ตรง ["items"] (สไลด์ D2)').toContain("ก้อง"),
    );
    expect(writes()).toEqual(["POST /api/items/1/borrow"]);
    expect(JSON.parse(lastBody())).toEqual({ userId: "ก้อง" });
    expect(button("กล้อง", "คืน")).not.toBeNull();
    expectSummary(4, 1);
  });

  test("คืนและลบ: ส่งคำขอถูก และหน้าจอตรงกับ server", async () => {
    await openLoadedApp();
    press("โปรเจกเตอร์", "คืน");
    await waitFor(() => expect(row("โปรเจกเตอร์").textContent).toContain("ว่าง"));
    press("กล้อง", "ลบ");
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(writes()).toEqual(["POST /api/items/2/return", "DELETE /api/items/1"]);
    expectSummary(3, 2);
  });

  test("ระหว่างรอ ปุ่มกดซ้ำไม่ได้ จนกว่ารายการใหม่จะมา", async () => {
    await openLoadedApp();
    server.state.delay = 120;
    press("กล้อง", "ยืม");
    await waitFor(() => expect(button("กล้อง", "ยืม"), "ใส่ disabled={borrow.isPending} (สไลด์ D3)").toHaveProperty("disabled", true));
    press("กล้อง", "ยืม");
    // POST เสร็จแล้ว แต่ GET รอบใหม่ยังไม่มา ปุ่มต้องยังกดไม่ได้
    await waitFor(() => expect(server.calls.at(-1)?.method).toBe("GET"));
    expect(
      button("กล้อง", "ยืม"),
      "onSuccess ต้องคืนผลของ invalidateQueries ถ้าเขียนแบบมี { } ต้องใส่ return (สไลด์ D2)",
    ).toHaveProperty("disabled", true);
    await waitFor(() => expect(row("กล้อง").textContent).toContain("ก้อง"));
    expect(writes(), "กดซ้ำแล้วต้องส่ง POST ครั้งเดียว").toHaveLength(1);
  });

  test("เพิ่ม: กด Enter ได้ รายการใหม่ขึ้น และล้างช่องกรอก", async () => {
    await openLoadedApp();
    fireEvent.change(addForm().input, { target: { value: "  แท็บเล็ต " } });
    fireEvent.submit(addForm().form);
    await waitFor(() => expect(rows()).toHaveLength(5));
    row("แท็บเล็ต");
    expect(writes()).toEqual(["POST /api/items"]);
    expect(addForm().input.value, "เพิ่มสำเร็จแล้วต้องล้างช่องกรอก").toBe("");
    expectSummary(5, 3);
  });

  test("เพิ่มโดยไม่ใส่ชื่อ: แสดงข้อความจาก server และข้อความหายเมื่อเพิ่มสำเร็จ", async () => {
    await openLoadedApp();
    add("   ");
    await waitFor(() => expect(messages(), "แสดง add.error.message ที่มาจาก body.message ของ server").toContain("กรุณากรอกชื่ออุปกรณ์"));
    expect(rows()).toHaveLength(4);
    add("ลำโพง");
    await waitFor(() => expect(rows()).toHaveLength(5));
    expect(messages()).not.toContain("กรุณากรอกชื่ออุปกรณ์");
  });

  test("เพิ่มไม่สำเร็จ: ข้อความที่พิมพ์ไว้ต้องไม่หาย", async () => {
    await openLoadedApp();
    server.state.mode = "error500";
    add("ลำโพง");
    await waitFor(() => expect(messages()).not.toBe(""));
    expect(addForm().input.value, "ล้างช่องใน onSuccess ไม่ใช่ใน handleSubmit").toBe("ลำโพง");
  });

  test("ยืมชิ้นที่ 4: server ตอบ 409 หน้าจอแสดงข้อความจาก server", async () => {
    server.other("POST", "/api/items/2/return");
    server.other("POST", "/api/items/4/return");
    for (const id of [1, 2, 3]) server.other("POST", `/api/items/${id}/borrow`, { userId: "ก้อง" });
    await openLoadedApp();
    press("ขาตั้งกล้อง", "ยืม");
    await waitFor(() => expect(messages(), "แสดง borrow.error.message (สไลด์ D3)").toContain("ยืมครบ 3 ชิ้นแล้ว"));
    expect(row("ขาตั้งกล้อง").textContent).toContain("ว่าง");
  });

  test("สองหน้าต่างยืมชิ้นเดียวกัน: คนที่ช้ากว่าเห็นข้อความจาก server", async () => {
    await openLoadedApp();
    server.other("POST", "/api/items/3/borrow", { userId: "เพื่อน" });
    press("ไมโครโฟน", "ยืม");
    await waitFor(() => expect(messages()).toContain("ถูกยืมไปแล้ว"));
  });

  test("รีเฟรชหน้าแล้วข้อมูลยังอยู่ เพราะอยู่ที่ server", async () => {
    const close = await openLoadedApp();
    press("กล้อง", "ยืม");
    await waitFor(() => expect(row("กล้อง").textContent).toContain("ก้อง"));
    close();
    client.clear();
    await openLoadedApp();
    expect(row("กล้อง").textContent).toContain("ก้อง");
  });
});
