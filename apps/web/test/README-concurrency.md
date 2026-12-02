# HƯỚNG DẪN KIỂM THỬ ĐỒNG THỜI – LOAD01 / LOAD02

## 1. Giới thiệu

Tài liệu này hướng dẫn chuẩn bị môi trường, thực thi và kiểm tra kết quả của hai bài kiểm thử đồng thời (Concurrency Testing) đối với chức năng **tự động phân bổ ghế (Auto-Seat Allocation)** trong hệ thống TicketHub.

Hai bài kiểm thử LOAD01 và LOAD02 được thực hiện thủ công, không nằm trong quy trình CI mặc định do yêu cầu môi trường kiểm thử riêng, bao gồm PostgreSQL, Redis, Backend API và dữ liệu kiểm thử được chuẩn bị trước.

Mục tiêu là xác minh khả năng xử lý nhiều yêu cầu giữ chỗ đồng thời, tránh phân bổ trùng ghế và bảo đảm tính nhất quán của dữ liệu.

## 2. Danh sách bài kiểm thử

| Mã kiểm thử | Kịch bản                                                    | Kết quả mong đợi                                                              |
| ----------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| LOAD01      | 100 Buyer đồng thời yêu cầu giữ 1 ghế cuối cùng             | Chính xác 1 HTTP 201 và 99 HTTP 409 với mã lỗi `INSUFFICIENT_TICKET_CAPACITY` |
| LOAD02      | 50 Buyer đồng thời yêu cầu giữ ghế trong khu vực có 100 ghế | Cả 50 yêu cầu trả về HTTP 201 và được phân bổ 50 ghế có ID khác nhau          |

Các bài kiểm thử giữ nguyên điều kiện đánh giá. Không chấp nhận HTTP 429 thay thế cho HTTP 409 hoặc HTTP 201 để làm bài kiểm thử đạt kết quả.

## 3. Yêu cầu môi trường

Máy thực hiện kiểm thử cần có:

- Node.js và pnpm.
- PostgreSQL và Redis đang hoạt động.
- Một database kiểm thử riêng, ví dụ `tickethub_pm_test`.
- Backend TicketHub chạy trên cổng 4000.
- Bộ dữ liệu kiểm thử dành cho PM.

**Lưu ý:** Không thực hiện kiểm thử tải trên môi trường production hoặc database đang được sử dụng chung cho dữ liệu nghiệp vụ thực tế.

## 4. Cấu hình môi trường

Tạo file `apps/api/.env` từ `apps/api/.env.example`.

Thiết lập `DATABASE_URL` để kết nối tới database kiểm thử riêng và `REDIS_URL` để kết nối tới Redis của môi trường kiểm thử.

### 4.1. Cấu hình Rate Limiter

Backend TicketHub sử dụng Redis Sliding-Window Rate Limiter để giới hạn số lần gọi API giữ chỗ theo từng Buyer.

Giới hạn mặc định:

| Biến môi trường      | Giới hạn               |
| -------------------- | ---------------------- |
| `BOOKING_HOLD_RL_5M` | 3 yêu cầu trong 5 phút |
| `BOOKING_HOLD_RL_1H` | 10 yêu cầu trong 1 giờ |

Khi chạy nhiều lượt concurrency test liên tiếp, các tài khoản Buyer được tái sử dụng nên có thể nhận HTTP 429 với mã lỗi `RATE_LIMITED`.

Để kiểm thử riêng thuật toán phân bổ ghế, có thể tăng giới hạn trong file `apps/api/.env` của môi trường kiểm thử cục bộ:

```dotenv
BOOKING_HOLD_RL_5M=1000
BOOKING_HOLD_RL_1H=5000
```

Cấu hình này chỉ áp dụng cho môi trường kiểm thử được cô lập, không áp dụng cho production và không thay đổi giới hạn mặc định trong mã nguồn.

Sau khi chỉnh sửa `.env`, cần khởi động lại Backend để áp dụng cấu hình.

## 5. Khởi tạo dữ liệu kiểm thử

Từ thư mục gốc của repository TicketHub, chạy lần lượt:

```bash
pnpm --filter @tickethub/api db:migrate
pnpm --filter @tickethub/api db:seed
pnpm --filter @tickethub/api db:seed:pm-load
```

Trong đó:

- `db:migrate`: Khởi tạo hoặc cập nhật cấu trúc database.
- `db:seed`: Tạo dữ liệu nền cần thiết cho hệ thống.
- `db:seed:pm-load`: Tạo dữ liệu phục vụ các bài kiểm thử của PM.

Dữ liệu PM gồm:

- 50 sự kiện, mỗi sự kiện có 100 ghế, tổng cộng 5.000 ghế.
- 300 tài khoản Buyer phục vụ kiểm thử.
- Sự kiện `pm-concurrency-one-seat` dành cho LOAD01.
- Sự kiện `pm-concurrency-hundred-seats` dành cho LOAD02.

Script seed PM không tự động khởi tạo Redis inventory. Việc chuẩn bị và xác minh trạng thái Redis cần được thực hiện thông qua môi trường ứng dụng phù hợp.

## 6. Thực hiện kiểm thử

### 6.1. Khởi động Backend

Mở
