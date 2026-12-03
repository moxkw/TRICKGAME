# SKATEBOARD TRICK CHALLENGE

Mini game phản xạ bằng Xbox Controller: HTML + CSS + JavaScript thuần, chạy offline, không thư viện.

## Cách chơi
1. Mở `index.html` bằng Chrome/Edge (hoặc chạy `python3 -m http.server`), kết nối tay cầm và nhấn một nút bất kỳ.
2. Nhấn START GAME (hoặc nút A). Mỗi ván có 20 lượt, mỗi lượt 3 giây.

| Trick | Right Stick | Left Stick |
|---|---|---|
| Ollie | Dưới → Trên | - |
| Pop Shuv | Dưới → vòng cung trái → Trên | - |
| Front Shuv | Dưới → vòng cung phải → Trên | - |
| Kickflip | Dưới → chéo trên trái | - |
| Heelflip | Dưới → chéo trên phải | - |
| Frontside 180 | Ollie | Trái |
| Backside 180 | Ollie | Phải |

## Tính năng thêm
- **Phím tay cầm:** **Y** = bắt đầu game ở menu, tạm dừng khi đang chơi, tiếp tục khi đang tạm dừng, chơi lại ở màn hình kết quả. **X** = thoát về menu (khi tạm dừng hoặc ở màn hình kết quả).
- **Chế độ PRACTICE:** nhấn **B** ở menu, dùng **D-pad lên/xuống** (hoặc Left Stick) để chọn trick (mỗi lần di chuyển game đọc tên trick), nhấn **B** để vào tập, nhấn **Y** để về menu. Tập không giới hạn lượt, mỗi lần thử 4 giây.
- **Tạm dừng:** nhấn **Y** (nhấn Y lần nữa để tiếp tục). Lượt hiện tại được chơi lại khi tiếp tục và không tính điểm.
- **Giọng đọc tên trick:** dùng Web Speech API của trình duyệt (cần máy có giọng tiếng Anh cài sẵn để chạy offline). Tắt/bật bằng nút VOICE.
- **Màn hình dọc điện thoại:** bố cục co theo `dvh`, nút lớn dễ chạm, hỗ trợ tai thỏ. Cần tay cầm Bluetooth ghép với điện thoại.

## Hình trick
Chép 7 file PNG vào `assets/tricks/` với đúng tên: `ollie.png`, `pop-shuv.png`, `front-pop-shuv.png`, `kickflip.png`, `heelflip.png`, `frontside-180.png`, `backside-180.png`. Nếu thiếu, game tự vẽ hình quỹ đạo dự phòng.

## Thuật toán
`js/tricks.js` theo dõi stick từng frame bằng state machine: xuống → (đi qua tâm = thẳng/chéo, hoặc ở lại rìa = vòng cung) → vùng đích theo góc. Vòng cung trái/phải phân biệt bằng vùng rìa đã đi qua. 180: Right Stick hoàn thành Ollie và Left Stick gạt trong `comboWindow`. Stick phải về tâm trước khi nhận input mỗi lượt (chống input cũ).

Tinh chỉnh độ nhạy tại `CONFIG` đầu `js/tricks.js` (`deadzone`, `rim`, `center`, các góc, `stepTimeout`, `comboWindow`).

## GitHub Pages
1. Tạo repo, đẩy toàn bộ thư mục lên nhánh `main`.
2. Settings → Pages → Source: Deploy from a branch → `main` / root → Save.
3. Mở `https://<tên-user>.github.io/<tên-repo>/` (Gamepad API cần HTTPS hoặc localhost, GitHub Pages thỏa điều kiện).
