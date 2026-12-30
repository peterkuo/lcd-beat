# LCD Beat（LCD 雙鍵節拍）

極簡懷舊 Game & Watch 風格純段碼雙鍵節拍遊戲（極簡懷舊小遊戲系列 `#17`）。

## 特色
- 離散段碼液晶顯示（附幽靈淡影）＋壓電蜂鳴節拍音效
- GAME A（經典 3 軌）與 GAME B（高速 4 軌）、漸進加速、3 失誤結束、100/200 分清失誤獎勵
- 預設 LCD 單色掌機主題，可一鍵切換 GEO 高對比幾何主題
- 切頁／失焦自動暫停、Web Audio `pagehide` 自動釋放
- 支援 18 種語言、PWA 安裝、與單檔離線 `offline.html` 下載

## 本機開發與驗證
```bash
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/state-test.mjs
node tools/verify.mjs
```

## 授權
MIT License © 2026 TaiOne
