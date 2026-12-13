import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";
import { restoreSession } from "./api/axiosInstance";

// 로그인 유지 중이면 리프레시 쿠키로 액세스 토큰을 먼저 받아 온 뒤 화면을 그린다 (토큰은 메모리에만 보관).
void restoreSession().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
});
