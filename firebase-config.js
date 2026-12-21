// ① 到 Firebase 主控台 › 專案設定 › 你的應用程式 › 網頁應用程式，複製 firebaseConfig，貼到下面取代整個物件。
// 還沒貼之前，App 會以「示範模式」執行（資料不會儲存、不能多人同步）。
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCNaf4rpeQM5JtIx2lgQ1PYymJhTiGQ6Us",
  authDomain: "stray-radar-ce63e.firebaseapp.com",
  projectId: "stray-radar-ce63e",
  storageBucket: "stray-radar-ce63e.firebasestorage.app",
  messagingSenderId: "1081234225632",
  appId: "1:1081234225632:web:fa56f5cec337374a5ad385"
};

// ② （進階、可選）AI 照片審核：在 Firebase 主控台啟用 AI Logic（Gemini Developer API）與 App Check 後，把 enabled 改成 true。
// model 名稱請以 Firebase AI Logic 文件「支援的模型」清單為準。
window.AI_REVIEW = {
  enabled: true,
  // 依序嘗試，第一個可用的就會被使用（模型名稱可能隨 Google 更新而改變）
  models: ["gemini-3-flash-preview", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]
};
