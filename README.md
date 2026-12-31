# 臨床藥學會影片遙控器

[臺灣臨床藥學會 YouTube 頻道](https://www.youtube.com/@tshp) 的分類學習面板，附逐片筆記與下載。非官方專案，影片版權屬原頻道。

- 分類規則：`site/classify.js`
- 影片清單：`site/videos.json`，由 GitHub Actions 每週更新
- 選用：在 Secrets 設定 `YOUTUBE_API_KEY`（YouTube Data API v3），可取得日期、片長與完整清單
- 筆記只存在瀏覽器 localStorage，不會上傳。請勿記錄病人資料
