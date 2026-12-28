# catlover.party

林晉丞的個人網站，只有一張可以翻面的小卡：正面是照片，背面是自我介紹和聯絡方式。網站和後台是同一個 Cloudflare Worker，設定存在 D1，上傳的照片存在 R2。

## 換照片

打開 <https://catlover.party/admin>，用允許名單上的 email 收驗證碼登入。在後台可以上傳照片、選一張放上小卡、調整照片位置和換底色。只有小卡上的那張照片是公開的。

照片在瀏覽器裡就會縮成 640、1280、2400 三種尺寸再上傳，原檔的拍攝地點等資訊不會跟著上傳。後台不保存原檔，請自己留一份。

小卡背面的文字寫在 `src/site.tsx`。

## 在自己電腦上執行

需要 Node.js 22.19 以上。

```sh
npm install
npm run dev
```

第一次執行會先切字型、縮照片，並建立本機資料庫。本機的後台在 <http://localhost:5173/admin>，不用登入，改動也不會影響正式網站。

`npm run check` 檢查格式和型別，`npm test -- --run` 執行測試。

## 上線

```sh
npm run deploy
```

改了 `migrations/` 的話，先執行 `npm run db:remote`。

後台由 Cloudflare Access 保護，範圍是 `catlover.party/admin`。Worker 會用 `cloudflare.config.ts` 裡的 `ACCESS_AUD` 再驗一次登入憑證，這個值留空時後台一律拒絕進入。

## 檔案

| 位置           | 內容                           |
| -------------- | ------------------------------ |
| `src/site.tsx` | 小卡                           |
| `src/admin/`   | 後台頁面和 API                 |
| `src/auth.ts`  | 後台登入檢查                   |
| `src/color.ts` | 從底色算出文字和深色模式的顏色 |
| `public/`      | 樣式和瀏覽器端的腳本           |
| `migrations/`  | 資料庫結構和初始資料           |
| `photos/`      | 最初 21 張照片的原檔           |

字型是[饅頭黑體](https://github.com/mant0u0/MantouSans)，以 SIL Open Font License 1.1 授權。
