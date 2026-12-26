// เปิด API: npm run api (ให้ไว้ ไม่ต้องแก้)
import { createServer } from "node:http";
import { createApi } from "./api.ts";

const PORT = 3001;
const DELAY = 500; // หน่วงครึ่งวินาที ให้เห็นสถานะกำลังโหลด

const api = createApi();

const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (chunk: Buffer) => chunks.push(chunk));
  req.on("end", () => {
    setTimeout(() => {
      const method = req.method ?? "GET";
      const path = (req.url ?? "/").split("?")[0] ?? "/";
      const { status, data } = api({
        method,
        path,
        contentType: req.headers["content-type"] ?? "",
        body: Buffer.concat(chunks).toString("utf8"),
      });
      console.log(`${new Date().toLocaleTimeString("th-TH")}  ${method} ${path}  ${status}`);
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(data === undefined ? undefined : JSON.stringify(data));
    }, DELAY);
  });
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") console.error(`พอร์ต ${PORT} มีคนใช้อยู่ เปิด npm run api ค้างไว้ใน Terminal อื่นหรือเปล่า`);
  else console.error(err.message);
  process.exit(1);
});

// 127.0.0.1 = เครื่องเราเท่านั้น คนอื่นในห้องเรียกไม่ได้
server.listen(PORT, "127.0.0.1", () => {
  console.log(`API พร้อมแล้วที่ http://localhost:${PORT}/api/items (กด Ctrl+C เพื่อปิด)`);
});
