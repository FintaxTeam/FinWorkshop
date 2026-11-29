# PRODUCT BACKLOG & SPRINT PLANNING — DỰ ÁN FINWORKSHOP
**Hệ thống Quản trị Vận hành Xưởng Sản xuất, Kế toán Tài chính & Tích hợp Hybrid ERP (Odoo 16)**

---

## 1. Tổng quan Dự án & Quy ước

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Tên dự án** | FinWorkshop (FinTax Automation) |
| **Mã dự án Jira** | `FW` |
| **Kiến trúc hệ thống** | 4 tầng: Web Client (`React 18 + TypeScript + Vite + GSAP`), Middleware API (`Node.js + Express + PostgreSQL 16`), Core ERP (`Odoo 16 Community · XML-RPC/JSON-RPC`), Cổng Hóa đơn Điện tử Mô phỏng (`Mock Tax API :4000`) |
| **Vai trò người dùng (5 Roles)** | `ADMIN` (Chủ web), `OWNER` (Chủ xưởng), `ACCOUNTANT` (Kế toán), `WAREHOUSE` (Thủ kho), `WORKSHOP` (Thợ xưởng) |
| **Tổng quy mô Backlog** | **8 Epics · 40 User Stories / Tasks · 164 Story Points · 6 Sprints** |

---

## 2. Danh sách Epics

| Mã Epic | Tên Epic | Mục tiêu chính | Sprint | Tổng SP |
| :--- | :--- | :--- | :---: | :---: |
| **EPIC-01** | Hạ tầng, Kiến trúc Multi-Tenant & Bảo mật RBAC | CSDL PostgreSQL tách tenant theo `workshop_id`, phân quyền 5 vai trò, đăng nhập & quản trị người dùng | Sprint 1 | 24 |
| **EPIC-02** | Website Giới thiệu, Trải nghiệm Demo & Cổng Quản trị (`/admin`) | Trang công khai chuẩn thương hiệu với chuyển động GSAP, form liên hệ/demo và trang quản trị toàn nền tảng | Sprint 1–2 | 21 |
| **EPIC-03** | Danh mục Gốc, Định mức BOM & Luồng Báo giá 2 chiều | Quản lý vật tư, sản phẩm, BOM, lập/duyệt báo giá 2 chiều, tạo phiên bản mới và xuất PDF/Excel | Sprint 2–3 | 22 |
| **EPIC-04** | Điều hành Xưởng sản xuất & Quản lý Kho vật tư | Lệnh sản xuất, tiến độ %, giờ công, xuất/nhập/trả/hao hụt kho, cảnh báo tồn tối thiểu & giao diện `WorkerHome` | Sprint 3 | 20 |
| **EPIC-05** | Hóa đơn Mua/Bán, Cấp mã CQT & Cổng Tra cứu Thuế | Lập hóa đơn nhiều mức thuế, cấp mã CQT, tra cứu tự động trên Cổng Thuế mô phỏng và khóa sửa sau cấp mã | Sprint 4 | 20 |
| **EPIC-06** | Quỹ Tiền mặt, Công nợ & Đối soát Sao kê Ngân hàng | Sổ thu chi, phiếu thu/chi, gán thanh toán từng phần, đối soát sao kê CSV/XLSX và tự tạo file sao kê mẫu | Sprint 4–5 | 22 |
| **EPIC-07** | Dashboard Điều hành, 7 Sổ Kế toán – Thuế & Chốt kỳ | Dashboard 3 tab (Executive Strip + Biểu đồ dòng tiền + Chứng từ xưởng), 7 sổ kế toán, xuất Excel & khóa kỳ | Sprint 5 | 17 |
| **EPIC-08** | Tích hợp Hybrid ERP Odoo 16, Triển khai & Kiểm thử E2E | Đồng bộ 2 chiều Odoo 16 đa công ty, hàng đợi công bằng Round-Robin, Docker/Cloudflare Tunnel & QA 5 Role | Sprint 6 | 18 |

---

## 3. Chi tiết Product Backlog (40 Items)

### EPIC-01: Hạ tầng, Kiến trúc Multi-Tenant & Bảo mật RBAC

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-1** | Task | Khởi tạo kiến trúc monorepo & CSDL PostgreSQL Multi-Tenant (`workshops`, `records`, `users`, `audit_logs`) | Hệ thống | Highest | 5 | Sprint 1 | Tự động tạo DB và bảng khi khởi động; mọi bảng dữ liệu có cột `workshop_id` và chỉ mục tối ưu; kết nối pool có `keepAlive` và auto-retry khi rớt kết nối tạm thời. |
| **FW-2** | Story | Đăng nhập JWT, đăng ký tạo doanh nghiệp mới & tham gia qua lời mời (`inviteToken`) | Tất cả | Highest | 5 | Sprint 1 | Đăng nhập thành công ngay ở lần bấm đầu tiên; hỗ trợ đăng ký tạo xưởng mới (gán `OWNER` + khởi tạo danh mục mẫu) hoặc tham gia xưởng hiện có qua link mời hết hạn tự động. |
| **FW-3** | Story | Khôi phục mật khẩu bằng mã OTP 6 số & đổi mật khẩu cá nhân | Tất cả | High | 3 | Sprint 1 | Gửi OTP qua SMTP hoặc hiển thị mã debug ở môi trường demo; tăng `token_version` sau khi đổi mật khẩu để vô hiệu hóa phiên cũ; giữ nguyên `workshop_id` sau khi reset. |
| **FW-4** | Story | Phân quyền RBAC chặt chẽ cho 5 Role (`ADMIN`, `OWNER`, `ACCOUNTANT`, `WAREHOUSE`, `WORKSHOP`) | OWNER | Highest | 5 | Sprint 1 | Thủ kho & Thợ xưởng bị chặn `403 Forbidden` khi gọi API tài chính (`/invoices`, `/transactions`, `/reports`, `/quotations`); Chủ xưởng cấu hình quyền chi tiết trong Cài đặt. |
| **FW-5** | Task | Cô lập dữ liệu đa doanh nghiệp, chống IDOR & bộ đếm mã chứng từ độc lập (`document_sequences`) | Hệ thống | High | 6 | Sprint 1 | Kiểm tra `assertSameWorkshopRecord` chặn tham chiếu ID chéo xưởng (`403`); Xưởng A và Xưởng B sinh số chứng từ độc lập từ `HĐ-0001`, `BG-0001`, `SX-0001`. |

---

### EPIC-02: Website Giới thiệu, Trải nghiệm Demo & Cổng Quản trị (`/admin`)

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-6** | Story | Xây dựng trang Giới thiệu công khai (`/`) với hiệu ứng GSAP + ScrollTrigger & tương tác con trỏ chuột | Khách | High | 5 | Sprint 1 | Nền sáng sắc nét; có sóng Dither Plasma phản hồi chuột, Header biến hình viên thuốc, đoạn giới thiệu sáng dần theo cuộn, sân khấu ghim đổi 3 ảnh sản phẩm, vòng cung 5 phân hệ và con trỏ `< KÉO >`. |
| **FW-7** | Story | Hệ thống trang nội dung công khai (`/san-pham`, `/giai-phap/*`, `/trien-khai`, `/tai-lieu`, `/lien-he`, `/demo`) | Khách | Medium | 5 | Sprint 2 | Đầy đủ thông tin phân hệ, tìm kiếm/lọc tài liệu, form gửi yêu cầu tư vấn trả mã tiếp nhận `FW-...`, và trang `/demo` chọn nhanh vai trò mẫu. |
| **FW-8** | Story | Trang Quản trị Website (`/admin`) quản lý yêu cầu tư vấn, phản hồi email & chuyển đổi thành xưởng mới | ADMIN | High | 5 | Sprint 2 | Thống kê yêu cầu theo trạng thái (`NEW`, `IN_PROGRESS`, `RESPONDED`, `CLOSED`), mẫu trả lời nhanh, gửi email trực tiếp và tạo tài khoản/xưởng mới từ yêu cầu khách hàng. |
| **FW-9** | Story | Quản lý đa doanh nghiệp, người dùng toàn hệ thống & chuyển ngữ cảnh xem xưởng (`X-Workshop-Id`) | ADMIN | High | 4 | Sprint 2 | Admin xem danh sách tất cả xưởng, bật/tắt trạng thái xưởng, bấm "Vào Bàn làm việc" của xưởng nào sẽ xem đúng dữ liệu tách biệt của xưởng đó (tài khoản thường không thể giả mạo header). |
| **FW-10** | Story | Giám sát sức khỏe dịch vụ (DB, Odoo, MockTax, SMTP) & Nhật ký kiểm toán hệ thống | ADMIN | Medium | 2 | Sprint 2 | Hiển thị trạng thái trực tuyến/độ trễ của PostgreSQL, Odoo 16, Cổng Thuế, kiểm tra gửi thử SMTP và tra cứu `audit_logs` toàn hệ thống. |

---

### EPIC-03: Danh mục Gốc, Định mức BOM & Luồng Báo giá 2 chiều

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-11** | Story | Quản lý Danh mục Khách hàng, Nhà cung cấp, Vật tư, Thành phẩm & Số dư đầu kỳ | OWNER / ACC | High | 5 | Sprint 2 | Thêm/sửa/ngừng dùng danh mục; nhập công nợ đầu kỳ đối tác và tồn kho đầu kỳ vật tư; lọc & tìm kiếm tức thì. |
| **FW-12** | Story | Xây dựng Công thức Định mức Sản xuất (BOM) tách vật tư, giờ công, chi phí máy & hao hụt | OWNER / ACC | High | 5 | Sprint 2 | Gắn BOM theo sản phẩm; tự tính giá vốn dự kiến từ định lượng vật tư + đơn giá nhân công + chi phí máy + tỷ lệ hao hụt & biên lợi nhuận. |
| **FW-13** | Story | Lập Báo giá khách hàng tự động tính giá theo BOM (hoặc thương mại không cần BOM) | OWNER / ACC | Highest | 5 | Sprint 3 | Khi sản phẩm không có BOM, ô chọn định mức tự khóa hiển thị "Không có"; Kế toán có 2 nút "Lưu nháp" / "Lưu & Gửi duyệt ngay"; Chủ xưởng bấm "Lưu" tự duyệt sang `APPROVED`. |
| **FW-14** | Story | Luồng phê duyệt Báo giá 2 chiều, ghi nhận khách chốt/từ chối & tạo phiên bản mới (Revision) | OWNER / ACC | Highest | 4 | Sprint 3 | Hỗ trợ đầy đủ vòng đời `DRAFT → PENDING_APPROVAL → APPROVED / REJECTED → SENT → ACCEPTED / REJECTED`; hỗ trợ tạo phiên bản v2/v3 liên kết báo giá gốc. |
| **FW-15** | Story | Xuất Báo giá ra PDF in A4 chuẩn & file Excel (`.xlsx`) gồm 3 sheet cấu thành giá | OWNER / ACC | Medium | 3 | Sprint 3 | In báo giá mở tab độc lập (`Blob URL` + `noopener,noreferrer`) không làm đơ tab chính; xuất Excel đầy đủ sheet Báo giá, Chi tiết và Cấu thành giá. |

---

### EPIC-04: Điều hành Xưởng sản xuất & Quản lý Kho vật tư

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-16** | Story | Chuyển Báo giá đã chốt (`ACCEPTED`) thành Lệnh sản xuất & phân công thợ xưởng | OWNER / ACC | Highest | 4 | Sprint 3 | Tự động kế thừa sản phẩm, số lượng, BOM, giờ công dự kiến; sinh mã `SX-0001` theo từng xưởng; gán người phụ trách & hạn bàn giao. |
| **FW-17** | Story | Bàn làm việc tinh gọn `WorkerHome` riêng cho Thủ kho & Thợ xưởng | WAREHOUSE / WORKSHOP | High | 4 | Sprint 3 | Giao diện đơn giản, trực quan: Thợ xưởng thấy ngay danh sách việc đang làm, hạn hoàn thành & tiến độ %; Thủ kho thấy thêm danh sách vật tư sắp hết dưới `minStock`. |
| **FW-18** | Story | Cập nhật công đoạn, tiến độ `%`, ghi giờ công thực tế & nghiệm thu thành phẩm | WORKSHOP / OWNER | High | 4 | Sprint 3 | Thợ xưởng cập nhật tiến độ từ 0–100%, ghi nhật ký giờ công (`labor-logs`); khi hoàn thành lệnh tự ghi nhận nghiệm thu thành phẩm nhập kho. |
| **FW-19** | Story | Lập phiếu Nhập kho, Xuất vật tư theo lệnh, Trả kho & Hao hụt (`stock-movements`) | WAREHOUSE / WORKSHOP | Highest | 5 | Sprint 3 | Mọi phiếu xuất/trả/hao hụt gắn với mã Lệnh sản xuất; tự động cập nhật tồn kho vật tư và tính vào giá thành thực tế của lệnh; cho phép hủy phiếu hoàn tồn an toàn. |
| **FW-20** | Story | Cảnh báo tồn kho tối thiểu (`minStock`) theo thời gian thực | WAREHOUSE / OWNER | Medium | 3 | Sprint 3 | Khi tồn kho `stock <= minStock`, hệ thống tự hiển thị cảnh báo đỏ trên `WorkerHome` của Thủ kho và Dashboard của Chủ xưởng. |

---

### EPIC-05: Hóa đơn Mua/Bán, Cấp mã CQT & Cổng Tra cứu Thuế

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-21** | Story | Quản lý Hóa đơn Mua vào (`INPUT`) & Bán ra (`OUTPUT`) hỗ trợ nhiều dòng thuế suất & chiết khấu | OWNER / ACC | Highest | 5 | Sprint 4 | Tách biệt rõ 2 chiều mua/bán; hỗ trợ chọn quy tắc thuế GTGT/HKD từng dòng, chiết khấu, điều chỉnh làm tròn ±5đ và tự cập nhật công nợ đối tác. |
| **FW-22** | Story | Cấp mã Hóa đơn Điện tử (`Mã CQT: C26-...`) liên thông Mock Tax API | OWNER / ACC | Highest | 5 | Sprint 4 | Chỉ cấp mã cho hóa đơn bán ra (`OUTPUT`); gửi đúng tên pháp nhân & `tax_id` của xưởng; tự sao chép mã vào clipboard và hiển thị chip `Mã CQT` ngay trên bảng & chi tiết. |
| **FW-23** | Story | Xây dựng Cổng Tra cứu Hóa đơn Điện tử — Cơ Quan Thuế (`:4000` / `/tax-portal/`) | Tất cả | High | 4 | Sprint 4 | Giao diện web độc lập tra cứu bằng Mã CQT; hỗ trợ cả dán tay (`Ctrl+V`) lẫn bấm nút `Tra cứu CQT ↗` tự điền và hiển thị bảng xác thực hợp lệ. |
| **FW-24** | Story | Khóa chỉnh sửa thông tin tài chính sau khi hóa đơn đã cấp Mã CQT & quy trình Hủy hóa đơn | OWNER / ACC | High | 3 | Sprint 4 | Chặn sửa tiền/thuế/đối tác/ngày sau khi đã cấp `Mã CQT` (`409 Conflict`); chặn hủy trực tiếp hóa đơn đã có gán thanh toán (buộc gỡ thanh toán trước). |
| **FW-25** | Story | Chuẩn hóa bố cục bảng chứng từ (Odoo 16 Action Pattern) & Ngăn Chi tiết Chứng từ (`DocumentDetail`) | OWNER / ACC | Medium | 3 | Sprint 4 | Ngoài bảng chỉ hiển thị tối đa 2 nút (hành động bước tiếp theo + Chi tiết); mọi nút Sửa, Xuất PDF/Excel, Mở Odoo, Hủy nằm gọn trong `DocumentDetail`. |

---

### EPIC-06: Quỹ Tiền mặt, Công nợ & Đối soát Sao kê Ngân hàng

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-26** | Story | Quản lý Tài khoản tiền mặt / Ngân hàng, Sổ thu chi quỹ & Chuyển tiền nội bộ | OWNER / ACC | Highest | 5 | Sprint 4 | Phân biệt tài khoản kinh doanh và cá nhân; hỗ trợ phân loại thu chi tự động theo quy tắc từ khóa; chuyển nội bộ sinh cặp giao dịch cân bằng không lệch số dư. |
| **FW-27** | Story | Quản lý Phiếu thu/chi công nợ & Gán thanh toán từng phần vào Hóa đơn (`payment-allocations`) | OWNER / ACC | Highest | 5 | Sprint 4 | Một phiếu thanh toán có thể gán cho nhiều hóa đơn (hoặc 1 hóa đơn thu nhiều đợt); hỗ trợ ghi chiết khấu thanh toán, phí ngân hàng, làm tròn và gỡ gán kèm lý do kiểm toán. |
| **FW-28** | Story | Nhập & Xem trước Sao kê Ngân hàng định dạng CSV / Excel (`.xlsx`) | OWNER / ACC | High | 5 | Sprint 5 | Parse file CSV/XLSX; tự động phát hiện dòng lỗi định dạng, dòng trùng tham chiếu theo `(workshop_id, account_id, direction, reference)` và gợi ý khớp với phiếu thu/chi hiện có. |
| **FW-29** | Story | Nút tạo File Sao kê Mẫu (`.csv`) khớp chứng từ thực tế trong 1 click | OWNER / ACC | Medium | 3 | Sprint 5 | Trong popup Nhập sao kê, bấm 1 nút tự sinh file CSV gồm 1 dòng khớp + 1 dòng trùng + 1 dòng thu mới, hiển thị ngay bảng xem trước và xác nhận commit thành công. |
| **FW-30** | Story | Xử lý chênh lệch đối soát ngân hàng & chống commit trùng đồng thời (Concurrency Control) | OWNER / ACC | High | 4 | Sprint 5 | Gửi đồng thời 2 request commit cùng 1 `importId` chỉ 1 request thành công (`200`), request còn lại bị chặn (`409`); khóa sai tài khoản khi commit (`409`). |

---

### EPIC-07: Dashboard Điều hành, 7 Sổ Kế toán – Thuế & Chốt kỳ

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-31** | Story | Thiết kế Dashboard Điều hành 3 Tab (Executive Strip + Hộp thư 65/35 + Chứng từ & Xưởng) | OWNER / ACC | High | 5 | Sprint 5 | Tab 1 hiển thị dải tài chính tinh gọn (Tiền đang có + 4 chỉ số + hộp thư việc cần làm + thuế & tồn kho); menu `+ Tạo mới ▾` gọn gàng; hỗ trợ duyệt/gửi báo giá trực tiếp. |
| **FW-32** | Story | Tab Biểu đồ & Phân tích Dòng tiền, Cơ cấu Chi phí & Tuổi nợ phải thu | OWNER / ACC | High | 4 | Sprint 5 | Biểu đồ cột + đường số dư lũy kế theo 7/14/30 ngày hoặc 6 tháng; biểu đồ tròn cơ cấu chi phí/thuế; thanh phân bổ tuổi nợ trong hạn vs quá hạn. |
| **FW-33** | Story | Tổng hợp 7 Sổ kế toán chi tiết, Báo cáo quản trị SME & Xuất Excel nhiều sheet | OWNER / ACC | Highest | 5 | Sprint 5 | Chọn kỳ tháng/quý/năm/tùy chọn; xem trực tiếp từng sổ (Doanh thu, Giá vốn, Kho, Công nợ, Quỹ, Thuế VAT/HKD) và tải toàn bộ ra file `.xlsx` chuẩn font tiếng Việt. |
| **FW-34** | Story | Quản lý Kỳ kế toán & Cơ chế Chốt sổ / Mở khóa kỳ có lý do kiểm toán | OWNER | High | 3 | Sprint 5 | Khi kỳ ở trạng thái `LOCKED`, mọi thao tác tạo/sửa/hủy chứng từ có ngày nằm trong kỳ đều bị chặn; mở khóa kỳ bắt buộc nhập lý do và ghi vào `audit_logs`. |

---

### EPIC-08: Tích hợp Hybrid ERP Odoo 16, Triển khai & Kiểm thử E2E

| Key | Loại | Tiêu đề (Summary) | Vai trò | Ưu tiên | SP | Sprint | Tiêu chí Nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **FW-35** | Story | Đồng bộ chứng từ sang Odoo 16 ERP (`res.partner`, `sale.order`, `account.move`, `account.payment`) | OWNER / ACC | High | 5 | Sprint 6 | Đẩy đối tác, báo giá, hóa đơn mua/bán, thanh toán sang Odoo 16 qua XML-RPC; lưu đường dẫn `odooUrl` để mở thẳng chứng từ trên Odoo. |
| **FW-36** | Task | Tự khởi tạo Công ty Odoo đa doanh nghiệp (`provisionCompany`) kèm Tài khoản & 4 Sổ nhật ký | Hệ thống | High | 4 | Sprint 6 | Khi xưởng mới khởi tạo ERP, tự tạo `res.company` VNĐ + nạp Chart of Accounts (hoặc bộ tài khoản 1111/1121/131/331/5111/632) + 4 Journals + Bảng giá VNĐ. |
| **FW-37** | Task | Hàng đợi đồng bộ Odoo công bằng (`Round-Robin`) & cơ chế Retry tự động | Hệ thống | High | 3 | Sprint 6 | Worker dùng `ROW_NUMBER() OVER (PARTITION BY workshop_id ...)` để chia lượt công bằng giữa các xưởng; hỗ trợ xem hàng đợi & bấm thử lại trên giao diện. |
| **FW-38** | Task | Tài liệu API Swagger UI (`/api-docs`) & Đóng gói triển khai Docker + Nginx + Cloudflare Tunnel | Hệ thống | Medium | 2 | Sprint 6 | Swagger UI mô tả đầy đủ endpoint & JWT auth; Docker Compose dựng đồng bộ PostgreSQL, Odoo 16, Middleware API, Mock Tax API và Web Client Nginx. |
| **FW-39** | Task | Bộ kiểm thử tự động Backend (`test:workflows`, `test-finance-statement`, `test:odoo-contract`) | QA | High | 2 | Sprint 6 | Kiểm thử tự động toàn bộ phép tính thuế/làm tròn, công nợ, đối soát sao kê CSV/XLSX, chống IDOR đa xưởng và phân quyền RBAC 401/403. |
| **FW-40** | Task | Quy trình kiểm thử E2E toàn diện 5 Role (`finworkshop-qa-flow`) & Nghiệm thu bảo vệ đồ án | QA | High | 2 | Sprint 6 | Chạy thông suốt chu trình 5 vai trò từ Báo giá → Sản xuất → Kho → Hóa đơn & Mã CQT → Thanh toán & Sao kê → 7 Sổ báo cáo & Odoo 16 với 0 lỗi Blocker. |

---

## 4. Phân bổ Kế hoạch Sprint (6 Sprints · 164 Story Points)

| Sprint | Trọng tâm chính | Số Items | Story Points |
| :--- | :--- | :---: | :---: |
| **Sprint 1** | Nền tảng Multi-Tenant DB, Auth JWT, RBAC 5 Role, Bộ đếm chứng từ & Trang giới thiệu GSAP | 6 | 29 SP |
| **Sprint 2** | Website công khai, Cổng Quản trị `/admin`, Đa doanh nghiệp & Danh mục gốc / BOM | 6 | 26 SP |
| **Sprint 3** | Báo giá 2 chiều, Xuất PDF/Excel, Lệnh sản xuất, `WorkerHome` & Quản lý Kho vật tư | 8 | 32 SP |
| **Sprint 4** | Hóa đơn Mua/Bán, Cấp mã CQT, Cổng Thuế mô phỏng, Sổ quỹ & Gán thanh toán công nợ | 7 | 30 SP |
| **Sprint 5** | Đối soát Sao kê CSV/XLSX, Dashboard 3 Tab, 7 Sổ kế toán – Thuế & Khóa kỳ | 7 | 29 SP |
| **Sprint 6** | Đồng bộ Odoo 16 Đa công ty, Round-Robin Queue, Swagger, Docker & Kiểm thử E2E 5 Role | 6 | 18 SP |
| **Tổng cộng** | | **40** | **164 SP** |
