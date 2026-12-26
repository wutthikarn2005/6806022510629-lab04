import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // หน้าเว็บเรียก /api/... แล้ว Vite ส่งต่อไปที่ API ของเรา (npm run api)
    proxy: { "/api": "http://127.0.0.1:3001" },
  },
});
