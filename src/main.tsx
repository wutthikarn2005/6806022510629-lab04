// จุดเริ่มของแอป (จาก template ของ Vite)
// CP2: สร้าง const queryClient = new QueryClient() นอก component
//      แล้วครอบ <App /> ด้วย <QueryClientProvider client={queryClient}>
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
