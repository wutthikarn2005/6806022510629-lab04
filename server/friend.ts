// จำลองเพื่อนอีกคน: npm run friend (ให้ไว้ ไม่ต้องแก้)
// รันครั้งแรกเพื่อนยืมไมโครโฟน รันอีกครั้งเพื่อนคืน
import type { Equipment } from "../src/types.ts";

const API = "http://127.0.0.1:3001/api/items";
const FRIEND = "เพื่อน";

try {
  const res = await fetch(API);
  const items: Equipment[] = await res.json();
  const mic = items.find((item) => item.name === "ไมโครโฟน");

  if (mic === undefined) {
    console.log("ไม่มีไมโครโฟนในระบบแล้ว ปิดแล้วเปิด npm run api ใหม่เพื่อเริ่มต้นใหม่");
  } else if (mic.status === "available") {
    await fetch(`${API}/${mic.id}/borrow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: FRIEND }),
    });
    console.log("เพื่อนยืมไมโครโฟนไปแล้ว (รันอีกครั้ง = คืน)");
  } else if (mic.borrowedBy === FRIEND) {
    await fetch(`${API}/${mic.id}/return`, { method: "POST" });
    console.log("เพื่อนคืนไมโครโฟนแล้ว");
  } else {
    console.log(`${mic.borrowedBy ?? "มีคน"}ยืมไมโครโฟนอยู่ เพื่อนยืมไม่ได้ คืนก่อนแล้วรันใหม่`);
  }
} catch {
  console.log("ต่อ API ไม่ได้ เปิด npm run api ใน Terminal อื่นก่อน");
}
