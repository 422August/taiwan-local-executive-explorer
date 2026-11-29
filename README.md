# 台灣地方首長資料探索平台 (Taiwan Local Executive Explorer)

純前端、免自建伺服器、無資料庫之台灣地方政治公開資料探索平台，彙整全台 22 縣市（6 直轄市、16 縣市）地方首長之選舉結果、官方選舉公報政見、政治經歷與政府開放平台施政文件關聯。

## 核心設計原則

- **官方資料優先**：直接串接中央選舉委員會選舉資料庫 (`db.cec.gov.tw`)、官方選舉公報 (`bulletin.cec.gov.tw`) 與政府資料開放平台 (`data.gov.tw`)，並以 Wikidata / Wikimedia Commons 補充公開肖像與社群連結。
- **來源透明分級**：介面明確區分 `官方確認資料`、`官方文件中的政見`、`第三方整理資料` 與 `資料尚未取得`。
- **嚴禁編造與履行率判定**：圖片或掃描式公報不臆測文字；政見與施政資料集關聯僅代表主題比對相關，絕不宣稱政見已完成或成功。
- **純前端可部署**：支援直接部署至 GitHub Pages 或 Vercel，並內建瀏覽器端 CORS 即時核對中選會靜態 JSON 之功能。

## 本機開發與資料更新

```bash
# 安裝前端相依套件
npm install

# 啟動本機開發伺服器
npm run dev

# 建置靜態網頁
npm run build
```

### 自動化資料更新腳本

```bash
pip install -r scripts/requirements.txt
python scripts/build_data.py
python scripts/validate_data.py
```

詳細資料源與端點說明請參閱 [docs/data-sources.md](docs/data-sources.md)。
