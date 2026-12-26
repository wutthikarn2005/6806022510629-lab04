// API ของระบบยืม-คืน (ให้ไว้ ไม่ต้องแก้ สัปดาห์ 7 เราจะเขียนเอง)
// รับคำขอหนึ่งครั้ง คืนคำตอบหนึ่งครั้ง ไฟล์ index.ts และเทสใช้ฟังก์ชันนี้ร่วมกัน
// กฎการยืมใช้ borrowRules.ts ไฟล์เดิมจาก Lab 2 แต่ย้ายมาทำงานฝั่ง server
import { addItem, borrowItem, removeItem, returnItem } from "../src/domain/borrowRules.ts";
import type { Equipment } from "../src/types.ts";

export interface ApiRequest {
  method: string;
  path: string;
  contentType: string;
  body: string;
}

export interface ApiResponse {
  status: number;
  /** ไม่มี data = ตอบกลับโดยไม่มีเนื้อหา (204) */
  data?: unknown;
}

const startItems: readonly Equipment[] = [
  { id: 1, name: "กล้อง", status: "available" },
  { id: 2, name: "โปรเจกเตอร์", status: "borrowed", borrowedBy: "อาจารย์" },
  { id: 3, name: "ไมโครโฟน", status: "available" },
  { id: 4, name: "ขาตั้งกล้อง", status: "borrowed", borrowedBy: "อาจารย์" },
];

const fail = (status: number, message: string): ApiResponse => ({ status, data: { message } });

// อ่านค่าข้อความหนึ่งช่องจาก JSON ที่ส่งมา ไม่มีหรือผิดชนิดได้ undefined
function readField(request: ApiRequest, field: string): string | undefined {
  if (!request.contentType.includes("application/json")) return undefined;
  try {
    const value: unknown = JSON.parse(request.body);
    if (typeof value !== "object" || value === null) return undefined;
    const found: unknown = Object.entries(value).find(([key]) => key === field)?.[1];
    return typeof found === "string" ? found : undefined;
  } catch {
    return undefined;
  }
}

/** สร้าง API หนึ่งชุด ข้อมูลอยู่ในหน่วยความจำ ปิดแล้วเปิดใหม่กลับเป็นค่าเริ่มต้น */
export function createApi(): (request: ApiRequest) => ApiResponse {
  let items: Equipment[] = [...startItems];

  // ทำตามกฎ ถ้าผิดกฎ (throw) ตอบ status ที่กำหนดพร้อมข้อความ
  function change(work: () => Equipment[], okStatus: number, failStatus: number): ApiResponse {
    try {
      items = work();
      return okStatus === 204 ? { status: 204 } : { status: okStatus, data: items.at(-1) };
    } catch (err) {
      return fail(failStatus, err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    }
  }

  return (request) => {
    const { method, path } = request;

    if (path === "/api/items") {
      if (method === "GET") return { status: 200, data: items };
      if (method === "POST") {
        const name = readField(request, "name");
        if (name === undefined) return fail(400, 'ต้องส่ง JSON { "name": "..." } พร้อม Content-Type: application/json');
        return change(() => addItem(items, name), 201, 400);
      }
      return fail(405, `ใช้ ${method} กับ ${path} ไม่ได้`);
    }

    const match = /^\/api\/items\/(\d+)(?:\/(borrow|return))?$/.exec(path);
    if (match === null) return fail(404, `ไม่มี ${path}`);
    const id = Number(match[1]);
    const action = match[2];

    if (action === undefined && method === "DELETE") return change(() => removeItem(items, id), 204, 400);
    if (action === "return" && method === "POST") return change(() => returnItem(items, id), 204, 409);
    if (action === "borrow" && method === "POST") {
      const userId = readField(request, "userId");
      if (userId === undefined || userId.trim() === "") {
        return fail(400, 'ต้องส่ง JSON { "userId": "..." } พร้อม Content-Type: application/json');
      }
      return change(() => borrowItem(items, id, userId), 204, 409);
    }
    return fail(405, `ใช้ ${method} กับ ${path} ไม่ได้`);
  };
}
