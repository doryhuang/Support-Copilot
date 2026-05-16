# Furbo Support Copilot - Zendesk 安裝指南

要把這個工具安裝到 Zendesk 的側邊欄位，請按照以下步驟操作：

## 1. 準備必要檔案 (重要：需包含翻譯檔)
請在您的電腦建立一個資料夾，裡面必須包含以下結構：

### A. manifest.json (放在根目錄)
```json
{
  "name": "Furbo Support Copilot",
  "author": {
    "name": "Furbo AI Team",
    "email": "support@furbo.com"
  },
  "defaultLocale": "en",
  "private": true,
  "location": {
    "support": {
      "ticket_sidebar": {
        "url": "https://ais-pre-trzsk5nts4gglnhzzl7m2v-311413775769.asia-northeast1.run.app",
        "flexible": true
      }
    }
  },
  "version": "1.0.0",
  "frameworkVersion": "2.0"
}
```

### B. translations/en.json (需建立 translations 資料夾)
內容如下：
```json
{
  "app": {
    "name": "Furbo Support Copilot",
    "short_description": "AI Support Tool",
    "long_description": "AI-powered tool for Furbo customer service."
  }
}
```

## 2. 封裝應用程式 (壓縮方式)
1. 進入該資料夾，**同時選取** `manifest.json` 檔案與 `translations` 資料夾。
2. 按下右鍵選擇「壓縮 (Compress)」。
3. **確認**：點開產生的 `.zip` 檔，應該會直接看到 `manifest.json` 與 `translations` 資料夾在第一層。

## 3. 上傳至 Zendesk
1. 登入您的 Zendesk 管理中心 (Admin Center)。
2. 前往 **Apps and Integrations** > **Zendesk Support Apps**。
3. 點擊右上角的 **Upload private app**，上傳該 `.zip` 檔即可。

---

## 如何調整 AI 回覆的品質 (修改 Prompt)
如果您發現 AI 生成的建議不夠精準，或者想要加入更多 Furbo 專屬的規定，您可以隨時修改專案中的 `/src/services/geminiService.ts`：

1. **修改產品知識**：找到 `SYSTEM_PROMPT` 常數，您可以增加像「針對 360 版，請務必提醒客戶檢查插頭」等語句。
2. **改變回覆語氣**：找到 `generateReplies` 函數，您可以修改對「Professional」、「Empathetic」等語氣的描述。
3. **語法調整**：目前預設輸出為「繁體中文（台灣）」。
