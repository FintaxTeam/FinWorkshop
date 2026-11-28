# Kiểm thử luồng Sản xuất & Kho

Ngày thực hiện: 28/11/2026. Phạm vi: `/workshop`, `/inventory`, WorkerHome của WAREHOUSE/WORKSHOP, cảnh báo tồn kho trên Dashboard và phân quyền các URL tài chính.

## Kết quả

| Checklist | Kết quả và bằng chứng |
| --- | --- |
| Báo giá ACCEPTED → lệnh sản xuất | PASS. Form yêu cầu chọn thợ đang hoạt động; lệnh mới hiện trên WorkerHome của đúng thợ và thủ kho. Không tạo trùng lệnh từ cùng báo giá. |
| WAREHOUSE nhập/xuất/trả/hao hụt | PASS. Phiếu nhập đối chiếu dòng hóa đơn mua; xuất gắn đúng lệnh; trả tham chiếu phiếu xuất gốc. Số lượng, giá trị tồn và chi phí vật tư lệnh đối chiếu đúng. |
| Tồn dưới minStock | PASS. Cảnh báo xuất hiện trên WorkerHome của cả hai vai trò và Dashboard chủ xưởng. Vật tư ngừng hoạt động/không quản lý tồn không được đưa vào cảnh báo. |
| WORKSHOP công đoạn, tiến độ, giờ công | PASS. Ghi 55%, công đoạn và 2 giờ công. Chi phí nhân công lấy đơn giá được duyệt, thợ không tự sửa đơn giá. |
| Kết thúc, nghiệm thu, nhập thành phẩm | PASS. Thợ kết thúc → READY_FOR_RECEIPT; thủ kho nghiệm thu → COMPLETED và sinh đúng một phiếu FINISHED_RECEIPT. Lệnh chờ nghiệm thu vẫn hiện trên WorkerHome. |
| URL tài chính | PASS. WAREHOUSE và WORKSHOP nhập trực tiếp `/invoices`, `/reports`, `/transactions`, `/quotations` đều về `/app`; không gửi request tải dữ liệu tài chính. Thử thêm `/invoices/`. API liên quan trả 403. |

- [Kết quả API: 10/10 nhóm](api-results.json).
- [Kết quả Chrome: 9/9 nhóm](ui-results.json), đăng nhập và thao tác bằng các phiên độc lập cho OWNER, WAREHOUSE, WORKSHOP.
- TypeScript và Vite production build: PASS.
- `git diff --check`: PASS.

## Đối chiếu số liệu

Vật tư có đơn giá 1.000 đồng/kg, minStock = 6 kg. Mỗi lệnh có 2 sản phẩm, đơn giá giờ công 10.000 đồng, chi phí máy theo định mức 1.000 đồng/lệnh.

| Thao tác | Tồn vật tư (kg) | Giá trị tồn (đồng) | Chi phí vật tư lệnh (đồng) |
| --- | ---: | ---: | ---: |
| Nhập/chuẩn bị tồn | 20 | 20.000 | 0 |
| Xuất 16 kg | 4 | 4.000 | 16.000 |
| Trả 2 kg | 6 | 6.000 | 14.000 |
| Hao hụt 1 kg | 5 | 5.000 | 15.000 |

Ghi 2 giờ công → nhân công 20.000 đồng. Nghiệm thu cộng chi phí máy 1.000 đồng → giá thành lệnh **36.000 đồng**, 2 thành phẩm, **18.000 đồng/sản phẩm**. Báo cáo đối chiếu WIP về 0, giá trị nguyên vật liệu 5.000 đồng và nhật ký cân đối Nợ/Có. Kiểm thử giao diện dùng thêm một lệnh độc lập trong cùng xưởng test nên tồn thành phẩm cuối cùng là 4 sản phẩm/72.000 đồng, gồm cả lệnh API trước đó.

Quy ước hiện có được giữ nguyên: phiếu WASTE trừ vật tư trực tiếp khỏi kho và tăng chi phí lệnh. Không ghi lại phần vật tư đã xuất thành WASTE để tránh cộng chi phí hai lần. Thợ báo hoàn thành; OWNER/WAREHOUSE hoặc người có quyền nghiệm thu thực hiện nhập thành phẩm. WORKSHOP tự gọi `receive-finished` bị chặn 403.

## Các lỗi đã xử lý

1. Nút chuyển báo giá trước đây không gửi phân công, khiến lệnh không hiện cho thợ. Đã thêm form chọn thợ, kiểm tra người nhận thuộc xưởng, còn hoạt động và đã được duyệt.
2. WorkerHome bỏ qua READY_FOR_RECEIPT. Đã bổ sung và hiển thị mã lệnh bên cạnh sản phẩm; tải lại khi quay lại cửa sổ hoặc có sự kiện thay đổi dữ liệu.
3. Cảnh báo tồn kho chưa có trên WorkerHome của thợ; cách lọc vật tư giữa các trang không thống nhất. Đã đồng nhất điều kiện tồn tối thiểu dương, quản lý tồn và trạng thái hoạt động.
4. Chi phí thực tế chỉ được chốt lúc nghiệm thu. Đã cập nhật sau phiếu xuất/trả/hao hụt, hủy phiếu và ghi giờ công trong cùng transaction; chủ xưởng xem được chi phí tại chi tiết lệnh.
5. API danh sách của thợ làm mất `sourceIssueId` khi ẩn thông tin tài chính, gây tính sai số còn được trả trên form. Đã giữ các trường tham chiếu nghiệp vụ cần thiết và mã lệnh cho phiếu kho.
6. Chi tiết lệnh sau thao tác có thể giữ dữ liệu/nút hành động cũ; bảng vật tư lệnh lại ưu tiên dòng sản phẩm của báo giá. Đã tải lại chi tiết và dùng BOM vật tư của lệnh.
7. Gate trước đây chỉ dựa vào permissions và không chuẩn hóa dấu `/` cuối URL. Đã kiểm tra cả vai trò và quyền, chuyển vai trò kho/xưởng khỏi trang tài chính trước khi tải trang đó.
8. Nhãn hạn hôm nay lệch thành “Còn 1 ngày” do trộn ngày UTC và giờ địa phương. Đã so sánh ngày nghiệp vụ cùng mốc và kiểm tra nhãn trong bài test giao diện.

## Chạy lại

Cần Node.js 20+, PostgreSQL của project và Chrome cài sẵn. `npm ci` đã bao gồm `playwright-core`; không tải Chromium riêng. Kiểm thử chỉ cho phép API local cổng 3006. Dùng đúng database test dưới đây; không đổi sang database đang nhập liệu.

Terminal 1 tại thư mục gốc:

```powershell
$env:DOTENV_CONFIG_PATH="$PWD/apps/middleware-api/.env"
$env:DB_NAME='finworkshop_warehouse_workshop_test'
$env:PORT='3006'
$env:ODOO_URL='http://127.0.0.1:8079'
$env:ODOO_SYNC_WORKER='false'
$env:SEED_DEMO_DATA='false'
$env:WEB_ORIGIN='http://localhost:5175,http://127.0.0.1:5175'
node apps/middleware-api/src/server.js
```

Terminal 2 tại thư mục gốc:

```powershell
$env:VITE_API_URL='http://127.0.0.1:3006/api'
npm --workspace apps/web-client run dev -- --host 127.0.0.1 --port 5175 --strictPort
```

Terminal 3 tại thư mục gốc:

```powershell
npm run test:warehouse-workshop
$env:CHROME_PATH='C:/Program Files/Google/Chrome/Application/chrome.exe'
npm run test:warehouse-workshop:ui
npm run build
git diff --check
```

Mỗi lần chạy API tạo xưởng và tài khoản test riêng, đồng thời chuẩn bị một báo giá ACCEPTED mới cho bài test UI. Chạy API trước mỗi lần chạy UI. Thông tin đăng nhập fixture nằm trong `apps/middleware-api/test-artifacts/warehouse-workshop-fixture.json`, thư mục đã được Git bỏ qua. Không đưa file này lên Git.

## Ảnh kiểm chứng

- [Lệnh mới trên WorkerHome thợ](workshop-home.png), [WorkerHome thủ kho](warehouse-home.png).
- [Phiếu xuất đúng mã lệnh](warehouse-issue.png).
- [Cảnh báo ở thợ](workshop-low-stock.png), [thủ kho](warehouse-low-stock.png), [chủ xưởng](owner-low-stock.png).
- [Chi phí lệnh sau phiếu kho](owner-production-cost.png).
- [Lệnh chờ nghiệm thu](warehouse-ready-for-receipt.png), [lệnh đã nghiệm thu](warehouse-completed.png).

Kiểm thử chạy trên PostgreSQL thật và Chrome headless với API test local. Không kiểm chứng đồng bộ Odoo online, tải đồng thời lớn, tất cả loại báo giá nhiều sản phẩm hay toàn bộ phân hệ tài chính. Không sửa dữ liệu database nghiệp vụ hiện có.
