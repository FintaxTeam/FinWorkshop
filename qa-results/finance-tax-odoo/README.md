# Bàn giao luồng Tài chính, Công nợ, Cổng Thuế, Báo cáo và Odoo 16

Ngày kiểm thử: 28/11/2026. Vai trò: ACCOUNTANT và OWNER. Phạm vi: `/invoices`, `/payments`, `/transactions`, `/reconciliation`, `/reports`, `/settings`, Cổng Thuế tại `localhost:4000` và Odoo 16 tại `127.0.0.1:8070`.

## Kết quả checklist

| Nghiệp vụ | Kết quả |
| --- | --- |
| Hóa đơn bán → Cấp mã → tra cứu CQT | PASS. Tạo hóa đơn qua giao diện, cấp mã `C26-...`, dán mã vào Cổng Thuế đang chạy trên cổng 4000. Đối chiếu đúng số hóa đơn, ngày, người mua, người bán, tiền hàng, thuế và tổng tiền. Cấp lại mã cho cùng hóa đơn bị chặn. |
| Phiếu thu và phân bổ từng phần | PASS. Lập phiếu tại `/transactions`, chuyển sang `/payments` gán 50% rồi 50%. Hóa đơn chuyển `UNPAID → PARTIAL → PAID`; công nợ và số dư tài khoản không bị cộng hai lần. |
| Phiếu chi và công nợ nhà cung cấp | PASS. Lặp lại hai lần thanh toán 50% cho hóa đơn mua; công nợ nhà cung cấp về 0. Chặn phân bổ sai chiều thu/chi. |
| Import sao kê CSV và XLSX | PASS. Xem trước phát hiện dòng trùng, khớp phiếu thu đã có, bỏ qua dòng sai. Commit không nhân đôi số dư; cùng phiên import không được ghi lại lần hai. |
| Đủ bảy sổ và đổi khoảng ngày | PASS. Mở S1–S7, lọc ngày; từ chối khoảng ngày đảo ngược và khóa nút xuất khi khoảng ngày sai. Có dữ liệu kiểm chứng cho cả bảy sổ. |
| Xuất Excel và tiếng Việt | PASS. Tải bảy sổ riêng và một workbook tổng hợp bảy sheet. Đọc lại ZIP/XLSX, tiêu đề, STT, tổng và kiểu dữ liệu số. Excel desktop 16.0 mở cả tám tệp ở chế độ read-only, không cần repair; tiêu đề tiếng Việt được đọc lại đúng. |
| Khóa/mở kỳ kế toán | PASS. OWNER khóa kỳ; sửa, hủy, đổi ngày để thoát kỳ khóa, ghi thêm giao dịch, cấp mã và gỡ phân bổ trong kỳ đều bị chặn. Sau các yêu cầu bị từ chối, số liệu báo cáo không đổi. Mở khóa cần lý do; ACCOUNTANT không được khóa/mở kỳ. Có kiểm tra sửa/hủy hóa đơn ngay trên giao diện. |
| Odoo 16 và Retry | PASS. Xác thực qua cổng 8070, kiểm chứng hóa đơn mua/bán và phiếu thu/chi trong model Odoo thật, đúng công ty và VNĐ. Hồ sơ thiếu nhật ký ở `PENDING_MAPPING`; bổ sung cấu hình trong công ty QA rồi Retry thành công. Không tạo trùng hóa đơn. Phân bổ chờ khi chứng từ Odoo còn nháp, sau ghi sổ và Retry thì công nợ Odoo về 0. Nút “Thử lại” trong `/settings` cũng được kiểm tra qua giao diện. |

## Lỗi đã sửa

1. **Đồng bộ Odoo tự cấp mã CQT cho hóa đơn.** Luồng nền gọi Cổng Thuế với payload không đầy đủ, vừa gây tác dụng ngoài ý muốn khi đồng bộ ERP vừa có thể tạo thông tin tra cứu sai người mua/tiền thuế. Đã bỏ việc tự cấp mã trong `syncOdooJob`; thao tác “Cấp mã hóa đơn” vẫn gửi đầy đủ thông tin và có khóa transaction/chống cấp trùng như trước. Đồng bộ ERP giữ nguyên mã CQT nếu người dùng đã cấp.
2. **API Cổng Thuế chưa kiểm tra vai trò/quyền hóa đơn.** Đã chặn WAREHOUSE và WORKSHOP, kiểm tra quyền đọc hóa đơn của ACCOUNTANT/OWNER.
3. **Lịch sử CQT qua middleware có thể chứa hóa đơn xưởng khác.** Đã lọc lịch sử theo mã hóa đơn thuộc đúng xưởng; tra cứu qua middleware trả 404 với mã của xưởng khác. Cổng tra cứu mô phỏng công khai ở cổng 4000 vẫn phục vụ tra cứu bằng mã như checklist yêu cầu.
4. **Mở sửa hóa đơn có thể tự đổi thuế suất đã lưu.** Form trước đây áp quy tắc mặc định cả khi sửa hóa đơn có thuế suất riêng nhưng chưa gắn TaxRule. Đã chỉ áp mặc định cho hóa đơn mới, hiển thị mức thuế theo chứng từ cho dòng cũ. Kiểm thử UI xác nhận hóa đơn 10.000 đồng/thuế 0 vẫn giữ tổng 10.000 đồng khi mở sửa và lưu sau khi mở khóa kỳ.

Các nghiệp vụ còn lại trong checklist đã vượt qua kiểm thử trên source hiện có; không viết lại các luồng đang chạy đúng.

## Đối chiếu số liệu

- API: hóa đơn bán **216.000 đồng**, thu **108.000 + 108.000**; hóa đơn mua **108.000 đồng**, chi **54.000 + 54.000**. Công nợ từng hóa đơn về 0.
- Giao diện: hóa đơn bán và hóa đơn mua mỗi loại **108.000 đồng**, thanh toán **54.000 + 54.000**. Xác nhận cả trạng thái một phần và tất toán trên danh sách hóa đơn.
- Đối soát API: tài khoản ngân hàng đầu kỳ 1.000.000; thu 216.000, chi 108.000, nhập thêm thu 1.000 và chi 2.000 → **1.107.000 đồng**. Dòng sao kê khớp phiếu cũ không tăng số dư.
- Tại điểm kiểm tra bảy sổ của API: S1 doanh thu trước thuế **200.000 đồng**; S4 thuế theo hồ sơ còn **8.000 đồng**; S6 số dư tiền mặt **50.000 đồng**; S7 số dư ngân hàng **1.107.000 đồng**.
- Bài test API, Odoo và UI có tạo thêm chứng từ QA ở các bước sau. Workbook cuối chứa dữ liệu QA tích lũy của xưởng kiểm thử, không phải ảnh chụp số dư tại điểm kiểm tra API ở trên.

## Bằng chứng

- [10/10 nhóm API](api-results.json).
- [6/6 nhóm Odoo thật](odoo-results.json).
- [7/7 nhóm Chrome](ui-results.json), không có lỗi JavaScript trang.
- [8/8 tệp mở bằng Excel desktop](excel-results.json).
- `test-export.mjs`: PASS Unicode, STT, kiểu tiền dạng số, tổng và style header.
- TypeScript + Vite production build: PASS. `git diff --check`: PASS.

Ảnh: [tra cứu CQT](tax-portal-verification.png), [thanh toán một phần](invoice-partial.png), [tất toán](invoice-paid.png), [CSV xem trước](statement-csv-preview.png), [XLSX xem trước](statement-xlsx-preview.png), [bảy sổ](reports-seven-books.png), [chặn sửa kỳ khóa](locked-invoice-edit-blocked.png), [chặn hủy kỳ khóa](locked-invoice-delete-blocked.png), [Retry Odoo thành công](odoo-retry-synced.png).

Tệp thực tế: [workbook S1–S7 đã mở kiểm tra](FinWorkshop-S1-S7.xlsx).

## Môi trường và phạm vi kiểm chứng

- Middleware QA: `http://127.0.0.1:3007/api`, PostgreSQL **finworkshop_finance_tax_odoo_test**.
- Web QA: `http://127.0.0.1:5176`.
- Mock Tax API đang chạy: `http://127.0.0.1:4000`.
- Odoo XML-RPC: `http://127.0.0.1:8070`, database Odoo QA **fintax_finance_qa**, addon `fintax_bridge`. Dữ liệu kế toán, tài khoản và nhật ký được tạo trong database/công ty QA riêng.
- Giữ nguyên `.env` đang dùng. Cấu hình Odoo trong `.env` hiện để trống; việc kiểm thử dùng biến môi trường của tiến trình QA. Muốn bật Odoo cho xưởng đang dùng cần điền thông tin kết nối hợp lệ của database Odoo dành cho xưởng đó.
- Cổng Thuế là dịch vụ mô phỏng; lịch sử mã nằm trong bộ nhớ của phiên chạy. Không kiểm chứng phát hành hóa đơn thật hay nộp thuế.
- Bảy sổ giữ theo cấu trúc hiện có của đồ án. Không thay đổi chính sách thuế hoặc xác nhận tính hợp pháp của hồ sơ.
- `.vscode/settings.json` là file có sẵn ngoài phạm vi, được giữ nguyên.

## Chạy lại

Chuẩn bị Node.js 20+, `npm ci`, Docker/Odoo/PostgreSQL đang chạy, Mock Tax API tại cổng 4000, Chrome và Excel desktop nếu chạy bước kiểm tra Excel.

Odoo QA `fintax_finance_qa` đã được khởi tạo khi thực hiện công việc. Thông tin đăng nhập chỉ dùng local QA: `finance.qa@fintax.invalid` / `FinanceOdooOnlyLocal@2026`. Không dùng tài khoản này cho database nghiệp vụ.

Terminal 1 tại thư mục gốc:

```powershell
$env:DOTENV_CONFIG_PATH="$PWD/apps/middleware-api/.env"
$env:DB_NAME='finworkshop_finance_tax_odoo_test'
$env:PORT='3007'
$env:ODOO_URL='http://127.0.0.1:8070'
$env:ODOO_DB='fintax_finance_qa'
$env:ODOO_USERNAME='finance.qa@fintax.invalid'
$env:ODOO_PASSWORD='FinanceOdooOnlyLocal@2026'
$env:ODOO_SYNC_WORKER='false'
$env:SEED_DEMO_DATA='false'
$env:WEB_ORIGIN='http://localhost:5176,http://127.0.0.1:5176'
node apps/middleware-api/src/server.js
```

Terminal 2:

```powershell
$env:VITE_API_URL='http://127.0.0.1:3007/api'
npm --workspace apps/web-client run dev -- --host 127.0.0.1 --port 5176 --strictPort
```

Terminal 3, đặt lại các biến `DOTENV_CONFIG_PATH`, `DB_NAME`, `ODOO_URL`, `ODOO_DB`, `ODOO_USERNAME`, `ODOO_PASSWORD` như terminal 1, rồi chạy theo thứ tự:

```powershell
npm run test:finance
npm run test:finance:odoo
npm run test:finance:ui
npm run test:finance:excel
npm run test:export
npm run build
git diff --check
```

Bài API tạo xưởng, người dùng và fixture riêng. Bài Odoo chỉ cho phép đúng hai database QA nêu trên; nó cấu hình kế toán và ghi sổ đúng chứng từ có source key của fixture QA. Bài UI dùng fixture được tạo ở bước API. Sau khi bài UI ghi thêm chứng từ, chạy API lại trước khi chạy lại toàn bộ chuỗi Odoo.

Nếu lặp bài API nhiều lần trong 15 phút, cơ chế giới hạn đăng ký có thể trả 429; khởi động lại tiến trình API QA để bắt đầu phiên kiểm thử mới. Không tắt cơ chế giới hạn của ứng dụng.

Fixture đăng nhập và các file xuất từng sổ nằm trong `apps/middleware-api/test-artifacts/`, đã được Git bỏ qua. Báo cáo JSON và workbook tổng hợp ở thư mục này không chứa bearer token hoặc thông tin đăng nhập người dùng thật.
