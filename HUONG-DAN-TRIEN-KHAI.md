# Lịch Vạn Niên – PWA (dùng được online và offline)

## Tệp thêm vào so với bản gốc
- `sw.js` – service worker: lưu ứng dụng để chạy offline, quản lý cập nhật.
- `pwa-register.js` – đăng ký service worker, tự kiểm tra cập nhật, hiện thông báo, nút "Kiểm tra cập nhật".
- `pwa.css` – giao diện thông báo cập nhật và dòng phiên bản ở chân trang.
- `manifest.webmanifest` + `icons/` – cho phép cài ứng dụng lên màn hình chính.
- `.htaccess` – cấu hình cache cho hosting Apache.
- `index.html` – chỉ thêm khai báo PWA ở `<head>`, dòng phiên bản + nút ở chân trang, hộp thông báo.

Mã lịch (`amlich-vanilla.min.js`, `data-min.json`, `jquery.amlich.css`) giữ nguyên.

## Triển khai lần đầu
1. Tải **toàn bộ nội dung** thư mục này lên thư mục website (gốc tên miền hoặc thư mục con), kể cả tệp ẩn `.htaccess`.
2. Mở `https://ten-mien-cua-ban/` bằng HTTPS, chờ vài giây để ứng dụng tự lưu về máy.
3. Kiểm tra offline: bật chế độ máy bay (hoặc F12 > Network > Offline) rồi tải lại trang, lịch vẫn hiển thị.
4. Cài đặt:
   - **Android/Chrome, Windows/Edge/Chrome:** menu trình duyệt > "Cài đặt ứng dụng" / biểu tượng cài ở thanh địa chỉ.
   - **iPhone/iPad (Safari):** nút Chia sẻ > "Thêm vào MH chính". iOS không có hộp thoại cài tự động.

## Phát hành phiên bản mới
1. Sửa nội dung cần thiết.
2. Trong `sw.js` đổi **một dòng** `const VERSION = "1.0.0";` sang số mới (vd `"1.0.1"`).
3. Nếu thêm tệp mới mà ứng dụng cần dùng offline, thêm tên tệp vào danh sách `APP_SHELL` trong `sw.js`.
4. Tải các tệp lên hosting (nên tải `sw.js` sau cùng).

Người dùng sẽ thấy thông báo "Có phiên bản mới" khi mở ứng dụng có mạng, quay lại ứng dụng từ nền, có mạng trở lại, hoặc bấm "Kiểm tra cập nhật" ở chân trang.
- **Cập nhật ngay:** kích hoạt bản mới và tải lại trang.
- **Để sau:** giữ bản đang dùng; thông báo hiện lại ở lần kiểm tra sau.
- **Không có Internet:** ứng dụng dùng bản đã lưu gần nhất.

## Nginx (nếu không dùng Apache)
```nginx
location = /sw.js                  { add_header Cache-Control "no-cache"; }
location = /manifest.webmanifest   { add_header Cache-Control "no-cache"; default_type application/manifest+json; }
location = /index.html             { add_header Cache-Control "no-cache"; }
```

## Lưu ý
- Bắt buộc HTTPS (trừ `localhost`). Nếu đặt trong thư mục con, các đường dẫn tương đối hiện tại vẫn đúng.
- Trong `index.html`, các thẻ `canonical`, `og:url`, `og:image` và JSON-LD vẫn trỏ về `caonguyenhn.github.io`. Hãy đổi sang tên miền của bạn nếu muốn SEO/chia sẻ mạng xã hội trỏ đúng địa chỉ mới.
- Các ảnh `*.png`, `images/lich-van-nien.jpg` chỉ để minh họa README, ứng dụng không dùng nên không được lưu offline.
