# Cờ Tỷ Phú Việt Nam — Phiên bản Bốn Mùa (GDD v1.2)

Board game chiến thuật kinh tế lấy bối cảnh 34 tỉnh, thành phố Việt Nam sau sáp nhập, 56 ô bàn cờ, 60 thẻ Khí vận & Cơ hội, 4 giao diện & âm thanh Bốn Mùa (Xuân – Hạ – Thu – Đông), xúc xắc 3D, Bot AI và phòng chơi Online / Mạng LAN (3–10 người).

## 1. Chạy trên máy tính (Local / Mạng LAN)

```bash
node server.js
```

Mở trình duyệt tại `http://localhost:3000` (hoặc gửi địa chỉ LAN hiển thị trong terminal cho bạn bè cùng Wi-Fi).

## 2. Deploy lên Website miễn phí bằng Render.com

1. Đẩy thư mục dự án lên một repository trên **GitHub**.
2. Truy cập [https://render.com](https://render.com) → chọn **New +** → **Blueprint** (tự nhận file `render.yaml`) hoặc **Web Service**.
3. Nếu chọn **Web Service** thủ công:
   - **Runtime:** `Node`
   - **Build Command:** *(để trống)*
   - **Start Command:** `node server.js`
   - **Health Check Path:** `/healthz`
4. Bấm **Deploy** để nhận đường link `https://...onrender.com` chia sẻ cho mọi người cùng tạo phòng chơi Online!

## 3. Cài đặt thành App trên máy tính (PWA 1 chạm)

Khi mở link website (HTTPS trên Render hoặc `http://localhost:3000`) bằng Chrome hoặc Edge:
- Bấm nút **⬇️ Cài App** ngay trong màn hình Sảnh Lobby (hoặc biểu tượng **Install App** trên thanh địa chỉ trình duyệt).
- Game sẽ tạo icon riêng ngoài màn hình Desktop và mở thành cửa sổ App độc lập.
