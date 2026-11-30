# 浪浪雷達 網頁版 App — 上線步驟

這個資料夾就是完整的 App。放到網路上之後，任何人用手機打開網址就能玩，也能「加入主畫面」像一般 App 一樣使用。不需要 Claude 帳號。

整個流程大約 30–60 分鐘，全部免費。

---

## 第一步：建立 Firebase 專案（後端：登入＋隊伍資料）

1. 用 Google 帳號登入 https://console.firebase.google.com ，按「建立專案」，名稱例如 `stray-radar`。Google Analytics 可以關掉。
2. **開啟匿名登入**：左側「Authentication（驗證）」→「開始使用」→「登入方式」→ 啟用「匿名」。
   （玩家不用註冊，打開就能玩；換手機會變成新玩家，之後可再加 Google 登入。）
3. **建立資料庫**：左側「Firestore Database」→「建立資料庫」→ 地區選 `asia-east1（台灣）` → 以「正式版模式」開始。
4. **貼上安全規則**：Firestore →「規則」分頁，把本資料夾 `firestore.rules` 的內容整個貼上，按「發布」。
5. **取得設定**：左上齒輪「專案設定」→ 下方「你的應用程式」→ 按 `</>`（網頁）→ 取個暱稱 → 註冊。
   畫面會出現一段 `const firebaseConfig = { apiKey: ..., ... }`。
6. 打開本資料夾的 `firebase-config.js`，把 `window.FIREBASE_CONFIG = { ... }` 大括號裡的內容換成你剛複製的那幾行，存檔。

> apiKey 放在網頁裡是正常的，Firebase 的保護靠第 4 步的安全規則。

---

## 第二步：放上網路（擇一）

### 方法 A：GitHub Pages（只用瀏覽器，最簡單）
1. 註冊／登入 https://github.com ，右上「+」→「New repository」，名稱例如 `stray-radar`，選 Public，建立。
2. 在新倉庫頁面按「uploading an existing file」，把本資料夾**裡面所有檔案和 icons 資料夾**拖進去 →「Commit changes」。
3. 倉庫的「Settings」→ 左側「Pages」→ Source 選「Deploy from a branch」，Branch 選 `main`、資料夾 `/ (root)` → Save。
4. 等 1–2 分鐘，頁面上方會出現網址，例如 `https://你的帳號.github.io/stray-radar/`。這就是 App 網址。

### 方法 B：Firebase Hosting（需要電腦安裝 Node.js）
```
npm install -g firebase-tools
firebase login
firebase init hosting     # 選剛剛的專案，public 目錄填 .（本資料夾），單頁應用選 No
firebase deploy
```
完成後網址是 `https://你的專案ID.web.app`。

---

## 第三步：測試＆邀請朋友

1. 手機打開網址 → 輸入暱稱 →「創建自己的隊伍」→ 拿到 6 碼隊伍代碼。
2. 按「分享邀請給朋友」，用 LINE 傳出去。朋友打開 →「加入朋友的隊伍」→ 輸入代碼。
3. 安裝到主畫面：
   - **Android（Chrome）**：開始畫面會出現「安裝浪浪雷達 App」按鈕，或選單 →「安裝應用程式」。
   - **iPhone**：一定要用 **Safari** 開，點「分享」→「加入主畫面」。

如果開始畫面上方還寫著「示範模式」，代表 `firebase-config.js` 沒填對。

---

## 更新 App
改完檔案重新上傳（或 `firebase deploy`），並把 `sw.js` 第一行的 `VERSION = 'v1'` 改成 `'v2'`，玩家下次開啟就會拿到新版。

## 免費額度
Firebase 免費方案每天約 5 萬次讀取、2 萬次寫入。每位玩家每次打開約讀取 300–400 筆，**大約每天 100 多人次打開以內都免費**。玩家變多時再升級成用量計費（Blaze），或請我幫你把分數改成伺服器端統計以節省讀取。

## 照片地點怎麼決定（自動）
1. 照片本身有 GPS 標籤 → 直接使用。
2. 沒有標籤 → 自動使用手機目前定位，登記為狗狗位置（第一次會詢問位置權限，請按允許）。
3. 手機定位也失敗（拒絕權限、室內收不到）→ 才需要在地圖上點選。

> 手機系統從相簿選照片時，常會為了隱私自動移除地點資訊，所以建議玩家直接用「現在拍照」。

## 管理後台（犬舍夥伴用）
後台和 App 在同一個網址，一般玩家看不到。設定一次：
1. Firebase › Authentication › 登入方式 › 啟用「Google」。
2. Authentication › 設定 › 已授權網域 › 新增 `lebensdesign347.github.io`。
3. Firestore › 規則：貼上最新的 `firestore.rules` 並發布。
4. 管理員在 App 按「管理員登入」用 Google 登入，畫面會顯示一串 ID。
5. 擁有者到 Firestore › 資料 › 新增集合 `admins`，文件 ID 貼上那串 ID（欄位隨便填一個，例如 role = admin），儲存。
6. 管理員重新整理 App，右上角會出現「管理後台」。

## 防作弊（目前版本）
- 同一張照片不能重複回報；拍攝超過 48 小時的照片不計分；每人每天前 10 次滿額獎勵。
- 隊友可以按「檢舉」，被其他隊友檢舉的回報不計分。
- 分數目前在玩家手機上計算，懂技術的人仍可能作弊；正式上架前建議改成伺服器端（Cloud Functions）計分。

## （可選）AI 照片審核
在 Firebase 主控台「AI Logic」啟用 Gemini Developer API，並依指示設定 App Check（reCAPTCHA）。完成後把 `firebase-config.js` 裡的 `AI_REVIEW.enabled` 改成 `true`。啟用後送出照片會由 AI 確認有沒有狗、是哪一隻。

## 定位器
地圖上「定位器即時」目前是模擬資料。買定位器後，請廠商提供 API 或資料匯出方式，再請我把它接到 `dogs` 資料的 `tracker` 欄位。

## 檔案說明
| 檔案 | 用途 |
|---|---|
| index.html | 畫面 |
| app.js | 程式邏輯 |
| firebase-config.js | **你要填的 Firebase 設定** |
| firestore.rules | 資料庫安全規則（貼到 Firebase） |
| manifest.webmanifest、sw.js、icons/ | 讓它能安裝成 App、離線開啟 |
