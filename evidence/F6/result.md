# F6 — catalog 1.6.0 có CSS toàn cục

Kết quả: **ĐẠT** · 5/5 phép kiểm · 1815 ms · 2026-11-26T15:35:30.284Z
Môi trường: Node v22.16.0 · Windows_NT 10.0.26300 · Edg/158.0.4370.45

| | Kiểm | Cần thấy | Thấy |
|---|---|---|---|
| ✓ | Bản 1.6.0: G6 từ chối | exit 2, G6 ✗ nêu :root và .btn | exit 2 · ✗ G6 CSS của remote nằm trong [data-remote="catalog"] — dòng 55: ":root"; dòng 58: ".btn"; dòng 62: ".ct-promo" |
| ✓ | Bản 1.6.0: đo nút giỏ hàng của shell ở ba thời điểm | ghi lại giá trị thay đổi khi vào /products | trước: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 \| ở /products: 32px, rgb(204, 0, 0), --ds-color-primary #c00, <style> catalog: 1 \| sau khi sang /cart: 32px, rgb(204, 0, 0), --ds-color-primary #c00, <style> catalog: 1 |
| ✓ | Bản 1.6.1 (nhóm build) qua G6 | release exit 0, deploy exit 0, G6 ✓ | release exit 0; deploy exit 0 · ✓ G6 CSS của remote nằm trong [data-remote="catalog"] — 23 rule, tất cả trong phạm vi |
| ✓ | Bản 1.6.1: ba lần đo giống nhau | trước = ở /products = sau | trước: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 \| ở /products: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 1 \| sau: 16px, rgb(118, 83, 67), --ds-color-primary #765343, <style> catalog: 0 |
| ✓ | Bản 1.6.1: không còn <style> của catalog sau unmount | 0 thẻ style[data-remote-style="catalog"] ở /cart | ở /products: 1, sau khi sang /cart: 0 |

## Tệp bằng chứng trong thư mục này

- [computed-style.json](computed-style.json)
- [gate-1.6.0.txt](gate-1.6.0.txt)
- [commands.txt](commands.txt)
- [console.txt](console.txt)
- [1.6.0-products.png](1.6.0-products.png) (ảnh minh họa, không thay cho assertion)
- [1.6.1-products.png](1.6.1-products.png) (ảnh minh họa, không thay cho assertion)
- [result.json](result.json): toàn bộ phép kiểm, lệnh và dữ liệu

