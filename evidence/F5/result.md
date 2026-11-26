# F5 — cart 1.4.0 đóng gói bản ds riêng

Kết quả: **ĐẠT** · 6/6 phép kiểm · 1597 ms · 2026-11-26T15:35:28.464Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Cổng từ chối G4 | exit 2, G4 ✗; bundledPackages chứa @shop/ds | exit 2 · bundledPackages ["@shop/ds"] · ✗ G4 Remote không đóng gói thư viện shell chia sẻ — bundledPackages: [@shop/ds]; vendor/ds.js chứa @shop/ds 3.2.0 |
| ✓ | Fallback trong vùng cart | fallback nằm trong [data-remote="cart"] | cart@1.4.0: fallback / LOAD_FAILED; trong vùng cart: có |
| ✓ | Console có NotSupportedError | dòng console chứa NotSupportedError | error: [shell] LOAD_FAILED cart@1.4.0: NotSupportedError: Failed to execute 'define' on 'CustomElementRegistry': the name "ds-button" has already been used with this r |
| ✓ | ds-button trên header vẫn bấm được | bấm “Đăng xuất” (ds-button) → đã đăng xuất | user sau khi bấm: không ai |
| ✓ | Bản 1.4.1 (nhóm build, ds external) qua cổng | release exit 0, deploy exit 0, G4 ✓ | release exit 0; deploy exit 0 · ✓ G4 Remote không đóng gói thư viện shell chia sẻ — bundledPackages: [] |
| ✓ | Request log của bản sửa chỉ có một request đến tệp của ds | cart 1.4.1 đang chạy; đúng 1 request ds.js | cart@1.4.1: mounted; /shared/ds/3.2.0/ds.js |

## Tệp bằng chứng trong thư mục này

- [bundledPackages.json](bundledPackages.json)
- [request-log-fixed.json](request-log-fixed.json)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [dup-ds.png](dup-ds.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

