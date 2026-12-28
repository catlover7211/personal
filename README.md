# catlover.party

林晉丞的個人網站：一張小卡，上面趴著一隻貓。貓的眼睛會跟著游標轉，點牠會瞇起眼睛。

## 改內容

打開 <https://catlover.party/admin>，用允許名單上的 email 收驗證碼登入，就可以改名字、介紹和底色。連結寫在 `src/views.tsx` 的 `LINKS`。

## 在自己電腦上執行

需要 Node.js 22.19 以上。

```sh
npm install
npm run dev
```

執行時會先複製字型，並建立本機資料庫。本機的後台在 <http://localhost:5173/admin>，不用登入，改動也不會影響正式網站。

`npm run check` 檢查格式和型別，`npm test -- --run` 執行測試。

## 上線

推送到 `master` 後，Cloudflare 會自動建置並部署。改了 `migrations/` 的話，要先執行 `npm run db:remote`。

後台由 Cloudflare Access 保護，範圍是 `catlover.party/admin`。Worker 會用 `cloudflare.config.ts` 裡的 `ACCESS_AUD` 再驗一次登入憑證，這個值留空時後台一律拒絕進入。

## 檔案

| 位置                          | 內容                                     |
| ----------------------------- | ---------------------------------------- |
| `src/views.tsx`               | 小卡、貓和連結                           |
| `src/profile.ts`              | 名字、介紹、底色的讀取和儲存             |
| `src/admin.tsx`               | 後台                                     |
| `src/auth.ts`                 | 後台登入檢查                             |
| `public/`                     | 樣式和瀏覽器端的腳本                     |
| `migrations/`                 | 資料庫結構                               |
| `photos/`、`media/`、`fonts/` | 以前網站用的照片和饅頭黑體，現在沒有用到 |

名字和標題的字型是[思源宋體](https://fonts.google.com/noto/specimen/Noto+Serif+TC)，以 SIL Open Font License 1.1 授權。
