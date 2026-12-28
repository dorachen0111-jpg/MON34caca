# 校園版卡卡頌（3D 網頁版）

雙人輪流拼接校園地圖、派米寶佔領五棟建築。規則以 `original/carcassonne_cli.py` 為基準，**後端（Flask）是唯一規則權威**，前端（Three.js）只負責顯示、動畫與送出操作。

## 本機啟動（Windows + Chrome）
```
pip install -r requirements.txt
python app.py
```
開啟 http://127.0.0.1:5000 。Three.js 已放在 `static/vendor/`，不需網路載入 CDN。

## 操作
抽牌 → 選旋轉角度（0/90/180/270 或順時針鈕）→ 點綠色高亮格（或「可放座標」按鈕）放置 → 若是建築板塊可「放置米寶」（按鈕或點板塊上的黃色光圈）→ 自動換手。左鍵旋轉、右鍵平移、滾輪縮放；「重設視角」可回到全景。

## 測試
```
python -m pytest tests -v
```
前端煙霧測試（需 `npm i puppeteer-core @sparticuz/chromium`）：`tests/browser_smoke.js`、`tests/short_deck_server.py`，見 PROGRESS.md。

## 部署到 Render
推到 GitHub，於 Render 建立 Web Service（或使用 `render.yaml` Blueprint）。啟動指令 `gunicorn app:app --workers 1 --threads 4`。**必須維持單一 worker**，因為對局狀態存在記憶體。

## 規則模組
`game/rules.py` 的 `RULES` 表集中 `is_edge_compatible`、`can_place_tile_at`、`score_buildings`、`check_game_over`，日後依報告調整規則只需替換這裡；常數在 `game/config.py`。

## 與簡報的差異（請留意）
簡報第 10 頁寫「佔 2 片以上板塊者獲勝、佔領最多棟者勝」；依規格書以程式碼為準：米寶較多者取得建築 +3 分，總分高者勝，同分比佔領棟數。
