# data/：平台結構化資料快照

「台灣議題本位藝術與教育平台」的內容副本。**線上平台才是唯一真實來源**；本資料夾由每日同步排程從平台抽出，請勿手動修改。

抽取時間、平台版本與各檔筆數見 `index.json`。

| 檔案 | 平台變數 | 內容 |
|---|---|---|
| `cases.json` | `CASES` | 案例（全部欄位） |
| `case_en.json` | `CASE_EN` | 案例英文版 |
| `terms.json` | `TERMS` | 名詞解釋 |
| `terms_en.json` | `TERMS_EN` | 名詞英文版 |
| `methods.json` | `METHODS` | 教學方法（含中英文） |
| `series.json` | `SERIES` | 系列分類（與學校相關／藝術節祭季／長期／短期） |
| `dims.json` | `DIMS` | 篩選維度與選項 |
| `sources.json` | `S` | 名詞來源字典（標題＋網址） |
| `sources_en.json` | `S_EN` | 名詞來源字典英文標題 |
| `ui_dict.json` | `D` | 介面中→英翻譯字典 |
| `index.json` | — | 抽取時間、平台版本、各項筆數 |
| `lastmod.json` | — | 各頁「平台更新日」狀態檔，由 `scripts/gen_static.js` 維護，不可刪除 |

## 說明
- 案例的 `status` 為「已查證」或「待查證」，依據寫在 `statusWhy`。
- `editNote` 是內部編註，只保留在本資料夾；公開網站（`docs/`）不顯示。
- 深度報導仍在規劃中，沒有資料。
- 授權見倉庫根目錄的 [README](../README.md) 與 [LICENSE](../LICENSE)；引用的原始報導不在授權範圍內。
