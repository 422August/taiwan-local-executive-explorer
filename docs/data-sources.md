# 官方資料來源與自動化流程說明 (Data Sources & Pipeline Architecture)

本平台為純前端、免自建伺服器、無資料庫之靜態公共資訊平台，所有資料皆來自經查證之官方公開資料源與具可追溯出處之開放知識庫。

## 1. 資料分級與可信度規範 (Provenance Tiers)

平台介面與資料結構嚴格區分四種資料層級：

1. **`official`（官方確認資料）**
   - 來源：中央選舉委員會「選舉資料庫」靜態 JSON 與查詢介面 (`db.cec.gov.tw`)、政府資料開放平台 (`data.gov.tw`)。
   - 內容：選舉投票結果、候選人得票數與得票率、投票率、出生年與學歷欄位、各縣市政府公開施政計畫與預算資料集詮釋資料。
2. **`official_bulletin`（官方文件中的政見／經歷）**
   - 來源：中央選舉委員會「選舉及公民投票公報」官方 PDF (`bulletin.cec.gov.tw`)。
   - 內容：候選人於選前依法填報並由選委會編印之《選舉公報》原文「政見」與「經歷」。
3. **`third_party`（第三方整理資料）**
   - 來源：Wikidata SPARQL (`query.wikidata.org`) 與 Wikimedia Commons。
   - 內容：首長公開肖像（具授權出處連結）、官方網站與公開社群帳號、公職經歷補充時間軸（附 Wikidata 參考來源）。
4. **`unavailable`（資料尚未取得／來源尚待確認）**
   - 當部分縣市選舉公報為掃描圖檔或政見欄採圖片嵌字而無法自動化擷取純文字，或政府開放平台尚無對應施政文件時，明確標示缺漏狀態，絕不編造或自動推論。

---

## 2. 已驗證之官方 API 與資料端點

### A. 中央選舉委員會選舉資料庫 (`https://db.cec.gov.tw`)
- **CORS 支援**：`/static/...` 靜態 JSON 端點回傳 `Access-Control-Allow-Origin: *`，可於瀏覽器端（HTTPS 環境）直接發起 `fetch()` 即時核對。
- **選舉清單**：
  - 直轄市長：`https://db.cec.gov.tw/static/elections/list/ELC_C1.json`
  - 縣市長：`https://db.cec.gov.tw/static/elections/list/ELC_C2.json`（含 `111年嘉義市長重行選舉`）
  - 補選與罷免：`BEL_C1.json`、`BEL_C2.json`、`RCL_C1.json`、`RCL_C2.json`
  - 政黨色彩設定：`https://db.cec.gov.tw/static/webs/configs/party_colors.json`
- **投開票明細與投票率**：
  - 候選人得票：`https://db.cec.gov.tw/static/elections/data/tickets/{typeId}/{subjectId}/{legisId}/{themeId}/{dataLevel}/{fileCode}.json`
  - 選舉概況（投票率／選舉人數／有效票）：`https://db.cec.gov.tw/static/elections/data/profiles/{typeId}/{subjectId}/{legisId}/{themeId}/{dataLevel}/{fileCode}.json`
- **候選人歷屆參選紀錄查詢**（無 CORS 標頭，由自動化建置腳本於 GitHub Actions / 本機執行）：
  - `https://db.cec.gov.tw/query/api/v1/elections/candidates/query?cand_name={姓名}&page=1&limit_val=50`
  - 以 `cand_name` 與 `cand_birthyear` 雙重比對，避免同名同姓誤植，並逐筆回溯抓取該場次所有競爭候選人得票與投票率。

### B. 中央選舉委員會選舉公報 (`https://bulletin.cec.gov.tw`)
- **目錄索引**：HTML 目錄頁 `https://bulletin.cec.gov.tw/?dir=01選舉公報/...`
  - 111 年直轄市長：`01選舉公報/03直轄市長/111年/{縣市}市長.pdf`
  - 111 年縣市長：`01選舉公報/04縣市長/111年/01紙本公報/{縣市}.pdf`
  - 115 年公報目錄亦同步收錄參考連結。
- **PDF 結構實測結果與處理原則**：
  1. 部分縣市公報具完整原生文字層（如高雄市、新竹市、嘉義市等），可用座標框自動擷取當選人之「經歷」與「政見」。
  2. 部分候選人政見欄採嵌入式圖片排版（例如臺北市 111 年公報中蔣萬安之政見為高解析度點陣圖，而學歷、經歷為原生文字），本專案對圖片式政見提供裁切後之官方公報原件圖檔 (`public/bulletins/`) 供查閱；經人工逐字核對轉錄者標示為 `verified_transcript`，未轉錄之純圖片或掃描檔則誠實標示 `image_only`（資料尚未取得），不以臆測文字填充。

### C. 政府資料開放平台 (`https://data.gov.tw`)
- **全站目錄匯出**：`https://data.gov.tw/datasets/export/csv`（免 API Key、免費、公開授權）。
- **篩選與關聯方式**：
  - 依各縣市政府及其所屬機關（`提供機關`）過濾對應縣市之開放資料集，優先納入「施政計畫」、「總預算」、「歲出預算」、「捷運／交通」、「社會住宅／都更」、「教育」、「社福」、「環保」、「文化」、「警政」等文件。
  - 政見與施政文件之關聯採「政策領域 + 關鍵字比對」，並記錄 `matchMethod`（關聯方式）與 `matchedKeywords`。
  - **嚴格中立聲明**：關聯僅代表官方資料集主題與當選政見可能相關，**絕不**判定政見已履行、已完成或具因果關係。

### D. Wikidata SPARQL & Wikimedia Commons (`https://query.wikidata.org/sparql`)
- **CORS 支援**：支援跨域查詢，免 API Key。
- **用途**：補充首長公開肖像（Wikimedia Commons 合法授權圖檔）、官方網站、社群連結及歷任公職經歷 (`P39`)。

---

## 3. 自動化更新流程

透過 `.github/workflows/update-data.yml` 每週自動（或手動觸發）執行：
1. `python scripts/build_data.py`：重新抓取 `db.cec.gov.tw`、`bulletin.cec.gov.tw`、`data.gov.tw` 及 `query.wikidata.org`，輸出至 `public/data/`。
2. `python scripts/validate_data.py`：驗證 JSON 結構、投票數加總、來源網址格式與零編造規範。
3. 若資料有變更則自動提交並觸發 `.github/workflows/deploy.yml` 建置部署。
