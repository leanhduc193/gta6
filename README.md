# Bến Neon

Bến Neon là một game 3D góc nhìn thứ ba chạy trên trình duyệt. Vịnh Lam có đường vòng qua chợ đêm, đại lộ sát biển và các kho hàng ven cảng. Đoạn đại lộ cạnh Chợ Đêm Mạch Đèn là mẫu thử đồ họa bán hiện thực, với nhân vật chính, xe Gió Nồm, mặt tiền có kính và ban công, vỉa hè lát gạch và bóng đổ từ hàng cây ven biển.

## Chạy trên máy

```sh
npm install
npm run dev
```

Mở [bản demo trên cổng 5173](http://localhost:5173/) bằng trình duyệt hỗ trợ WebGL 2. Để kiểm tra bản đóng gói, dùng `npm run build` rồi `npm run preview`.

## Điều khiển

| Phím | Hành động |
| --- | --- |
| `W A S D` | Đi bộ hoặc tăng ga, lùi và rẽ khi lái |
| Chuột | Xoay camera. Nhấp vào cảnh để lấy lại chuột sau khi bấm `Esc` |
| `E` | Lên xe ở gần. Dừng hoặc chạy thật chậm để xuống xe |
| `Space` | Phanh tay |
| `Q` | Đổi tuyến gợi ý trên bản đồ khi đang giao hàng |

Xe Gió Nồm đỗ bên cạnh điểm xuất phát. Đến vòng hồng ở Chợ Đêm Mạch Đèn để nhận kiện hàng và bắt đầu đếm ngược 75 giây. Vòng xanh ở Bến Cảng Lam là điểm giao. Đại lộ Mặt Gương rộng và dễ đi. Hẻm Lồng Đèn ngắn hơn và có hai khúc cua gấp. Bạn có thể đi theo bất kỳ tuyến nào.

Giao hàng đúng giờ sẽ mở xe Lam Sét cạnh kho số 02 và cho phép tiếp tục lái tự do. Nếu hết giờ, chọn **Chơi lại** để quay về điểm xuất phát.

## Ảnh trong game

- [Góc cận nhân vật cạnh Chợ Đêm Mạch Đèn](captures/ben-neon-nhan-vat.png)
- [Camera sau xe Gió Nồm trên đại lộ](captures/ben-neon-sau-xe.png)

## Nguồn model 3D

- Nhân vật chính dùng mẫu Casual Hoodie đã làm mịn bề mặt, đổi màu và bổ sung chi tiết. Bộ hoạt ảnh đứng, đi và chạy cũng đến từ Ultimate Modular Men của Quaternius, giấy phép [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). [Trang nguồn](https://quaternius.com/packs/ultimatemodularcharacters.html)
- Gió Nồm dùng Car Concept do Eric Chadwick thực hiện cho Darmstadt Graphics Group GmbH, © 2024, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Bản demo giảm mật độ mesh, chỉnh tỷ lệ và vật liệu, gỡ các họa tiết có logo và thêm biển số hư cấu. [Trang nguồn](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept)
