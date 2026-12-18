# Vitatree Studio 3D

[**Mở phòng quay trên trình duyệt**](https://ngnxsn.github.io/vitatree-studio-3d/)

Thử bố cục khung hình và màu đèn trước khi bố trí phòng quay. Mở bằng trình duyệt có WebGL 2 trên máy tính hoặc điện thoại.

![Giao diện Vitatree Studio 3D](web-preview.png)

## Sử dụng

- **Tổng thể** — Kéo để xoay, cuộn để thu phóng. Bấm vào đèn hoặc máy quay để chỉnh.
- **Mặt bằng** — Kéo chân đèn và máy quay để xem khoảng cách. Vùng xanh minh họa góc nhìn ngang.
- **Máy quay** — Chọn mẫu đứng hoặc ngồi, chỉnh độ cao, tiêu cự, tâm khung và tỷ lệ ảnh.
- **Ánh sáng** — Chỉnh độ sáng, nhiệt độ màu của softbox phải 300 W và đèn lồng trái. Đèn sau hỗ trợ RGB và HEX.
- **Chia sẻ** — Sao chép liên kết chứa góc nhìn, tư thế và thông số đèn hiện tại. Người nhận mở trực tiếp được trên trình duyệt. Khi chỉnh tiếp, nhấn Chia sẻ để tạo liên kết mới.
- **Xuất ảnh** — Tải ảnh PNG theo góc đang xem.

Ánh sáng là mô phỏng để so sánh bố cục. Mức sáng trên web không biểu thị độ rọi đo được tại hiện trường.

## Chạy trên máy

Có thể tải riêng `index.html` để chạy ngoại tuyến. Nút Chia sẻ tạo liên kết đến trang GitHub Pages.

Để chỉnh mã nguồn, dùng Node.js 22 hoặc 24 và chạy trong thư mục dự án.

```sh
npm ci
npm run build
```

Mã web nằm trong `src/`. Hai mô hình GLB và logo dùng cho giao diện nằm trong `assets/`. Sau khi sửa nguồn, chạy lại lệnh dựng rồi commit cả `index.html`. GitHub Pages phục vụ thư mục gốc trên nhánh `main`.

Thông tin giấy phép Three.js, Lucide và Inter được nhúng trong `index.html`.
