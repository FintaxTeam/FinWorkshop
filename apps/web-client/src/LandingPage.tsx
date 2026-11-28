import { useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Calculator, Check, ChevronDown, ClipboardCheck, Factory, FileText, Package, Receipt, RotateCcw, Wallet } from 'lucide-react';

const screens = [
  {
    label: 'Điều hành',
    title: 'Dòng tiền và việc cần xử lý',
    copy: 'Xem báo giá chờ duyệt, lệnh sản xuất đang chạy và công nợ đến hạn trên bàn làm việc theo vai trò.',
    source: '/media/finworkshop-dashboard.png',
    alt: 'Bàn làm việc FinWorkshop với các chỉ số dòng tiền và công nợ',
    height: 2113,
  },
  {
    label: 'Sản xuất & kho',
    title: 'Từ định mức BOM đến lệnh xưởng',
    copy: 'Chuyển báo giá đã chốt thành lệnh sản xuất và theo dõi vật tư thực xuất, giờ công và thành phẩm.',
    source: '/media/finworkshop-production.png',
    alt: 'Danh sách lệnh sản xuất và công đoạn trong FinWorkshop',
    height: 1000,
  },
  {
    label: 'Kế toán',
    title: 'Đối chiếu chứng từ và thuế',
    copy: 'Quản lý hóa đơn mua bán, gán phiếu thu chi từng đợt, tra cứu mã CQT và đồng bộ với Odoo 16.',
    source: '/media/finworkshop-invoices.png',
    alt: 'Danh sách hóa đơn và công nợ trong FinWorkshop',
    height: 1024,
  },
];

const modules = [
  {
    title: 'Định mức & báo giá',
    copy: 'Tính giá dự kiến từ vật tư, nhân công và chi phí máy. Lưu phiên bản và theo dõi phê duyệt.',
    to: '/giai-phap/san-xuat',
    icon: FileText,
  },
  {
    title: 'Lệnh sản xuất',
    copy: 'Phân công công đoạn, ghi nhận giờ công và nghiệm thu thành phẩm nhập kho.',
    to: '/giai-phap/san-xuat',
    icon: Factory,
  },
  {
    title: 'Tồn kho theo lệnh',
    copy: 'Đối chiếu định mức với vật tư đã xuất, đã trả và phần hao hụt theo từng lệnh.',
    to: '/san-pham',
    icon: Package,
  },
  {
    title: 'Hóa đơn & mã CQT',
    copy: 'Theo dõi hóa đơn mua bán, tra cứu mã CQT mô phỏng và gán thanh toán từng đợt.',
    to: '/giai-phap/ke-toan',
    icon: Receipt,
  },
  {
    title: 'Dòng tiền & Odoo 16',
    copy: 'Nhập sao kê CSV/XLSX, đối soát thu chi, khóa kỳ và đồng bộ sổ cái.',
    to: '/giai-phap/ke-toan',
    icon: Wallet,
  },
];

const workflow = [
  {
    title: 'Báo giá từ định mức BOM',
    copy: 'Tách rõ vật tư, giờ công và hao hụt trước khi gửi báo giá cho khách.',
    to: '/giai-phap/san-xuat',
    icon: FileText,
  },
  {
    title: 'Chuyển thành lệnh xưởng',
    copy: 'Tạo lệnh sản xuất từ báo giá đã chốt và theo dõi tiến độ từng công đoạn.',
    to: '/giai-phap/san-xuat',
    icon: Factory,
  },
  {
    title: 'Kiểm soát vật tư và giá thành',
    copy: 'Gắn vật tư xuất dùng, trả lại và hao hụt với mã lệnh để tính giá thành từng đơn.',
    to: '/san-pham',
    icon: Package,
  },
  {
    title: 'Đối chiếu hóa đơn và công nợ',
    copy: 'Gán từng khoản thanh toán, tra cứu mã CQT mô phỏng và đối chiếu sao kê ngân hàng.',
    to: '/giai-phap/ke-toan',
    icon: Receipt,
  },
];

const questions = [
  [
    'Có thể trải nghiệm trước khi tạo doanh nghiệp không?',
    'Có. Trang Trải nghiệm sản phẩm cho phép chọn vai trò Chủ xưởng, Kế toán, Thủ kho hoặc Thợ xưởng và đăng nhập trực tiếp bằng dữ liệu mẫu.',
  ],
  [
    'FinWorkshop dành cho những mô hình xưởng nào?',
    'Hệ thống phục vụ xưởng cơ khí, nội thất, gia công theo đơn và doanh nghiệp sản xuất nhỏ cần kết nối báo giá, định mức BOM, lệnh sản xuất, kho và tài chính.',
  ],
  [
    'Dữ liệu Excel và Odoo 16 được xử lý thế nào?',
    'FinWorkshop hỗ trợ nhập sao kê CSV/XLSX, xuất sổ sách ra Excel và đồng bộ đối tác, hóa đơn và bút toán với Odoo 16.',
  ],
  [
    'Phiên bản trình diễn đã kết nối ngân hàng và thuế thật chưa?',
    'Phiên bản trình diễn sử dụng Cổng tra cứu hóa đơn mô phỏng. Các thao tác ký số, kết nối ngân hàng và nộp tờ khai thuế thật nằm ngoài phạm vi bản trình diễn.',
  ],
];

const financeSteps = [
  { title: 'Tính chi phí', detail: 'Vật tư, nhân công và chi phí sản xuất', icon: Calculator },
  { title: 'Đối chiếu chứng từ', detail: 'Xem chứng từ gốc và nhật ký khi kiểm toán', icon: ClipboardCheck },
  { title: 'Lập sổ và rà soát thuế', detail: 'Hóa đơn, mã CQT và sổ kế toán', icon: Receipt },
];

function FinanceFlow() {
  const [replay, setReplay] = useState(0);

  return (
    <figure className="fw-home-hero-figure fw-finance-flow" aria-labelledby="fw-finance-flow-title">
      <svg className="fw-finance-flow-grid" viewBox="0 0 520 350" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M294 350V55h226M339 350V55m45 295V55m45 295V55m45 295V55M294 100h226m-226 45h226m-226 45h226m-226 45h226m-226 45h226m-226 45h226" />
          <circle cx="520" cy="225" r="163" />
          <circle cx="520" cy="225" r="126" />
          <circle cx="520" cy="225" r="90" />
          <path d="M297 263h50l43-43h130M337 350v-38l47-47h136" />
          <circle cx="390" cy="220" r="4" />
        </g>
      </svg>
      <figcaption className="fw-finance-flow-heading">
        <h2 id="fw-finance-flow-title">Đường đi của số liệu</h2>
        <button className="fw-finance-replay" onClick={() => setReplay((value) => value + 1)} type="button" aria-label="Phát lại đường đi của số liệu">
          <RotateCcw size={15} aria-hidden="true"/> Phát lại
        </button>
      </figcaption>
      <ol key={replay} className="fw-finance-steps">
        {financeSteps.map(({ title, detail, icon: Icon }) => (
          <li key={title} className="fw-finance-step">
            <span className="fw-finance-step-icon"><Icon size={20} strokeWidth={1.6} aria-hidden="true"/></span>
            <div>
              <p className="fw-finance-step-title">{title}</p>
              <p className="fw-finance-step-detail">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function ScreenGallery() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = screens[active];

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[
      event.key as 'ArrowUp' | 'ArrowLeft' | 'ArrowDown' | 'ArrowRight'
    ];
    let next = index;
    if (direction) next = (index + direction + screens.length) % screens.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = screens.length - 1;
    else return;
    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <section className="fw-home-section" aria-labelledby="fw-home-screens">
      <div className="fw-container">
        <div className="fw-home-heading">
          <div>
            <h2 id="fw-home-screens">Giao diện theo vai trò</h2>
          </div>
          <Link className="fw-btn fw-btn-secondary" to="/demo">Mở bản dùng thử <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
        <div className="fw-home-gallery">
          <div className="fw-home-tabs" role="tablist" aria-label="Màn hình sản phẩm" aria-orientation="vertical">
            {screens.map((screen, index) => (
              <button
                key={screen.label}
                type="button"
                role="tab"
                id={'fw-home-screen-' + index}
                aria-selected={active === index}
                aria-controls="fw-home-screen-preview"
                tabIndex={active === index ? 0 : -1}
                ref={(element) => { tabRefs.current[index] = element; }}
                onClick={() => setActive(index)}
                onKeyDown={(event) => navigateTabs(event, index)}
              >
                <span className="fw-home-tab-label">{screen.label} <ArrowUpRight size={16} aria-hidden="true" /></span>
                <strong>{screen.title}</strong>
                <span className="fw-home-tab-copy">{screen.copy}</span>
              </button>
            ))}
          </div>
          <div
            id="fw-home-screen-preview"
            className="fw-home-gallery-panel"
            role="tabpanel"
            aria-labelledby={'fw-home-screen-' + active}
            tabIndex={0}
          >
            <div className="fw-home-gallery-image">
              <img key={selected.source} src={selected.source} width="1440" height={selected.height} alt={selected.alt} loading="lazy" />
            </div>
            <div className="fw-home-gallery-caption">
              <span>{selected.title}</span>
              <Link className="fw-text-link" to="/demo">Thao tác trực tiếp <ArrowUpRight size={14} aria-hidden="true" /></Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export default function LandingPage() {
  const [faq, setFaq] = useState<number | null>(0);

  return (
    <div className="fw-home">
      <section className="fw-home-hero" aria-labelledby="fw-home-title">
        <div className="fw-container fw-home-hero-grid">
          <div className="fw-home-hero-copy">
            <p className="fw-eyebrow"><span /> Dành cho doanh nghiệp nhỏ và xưởng sản xuất</p>
            <h1 id="fw-home-title">Từ chi phí<br /><span>đến hồ sơ thuế</span></h1>
            <p className="fw-home-hero-summary">Tính giá thành từng đơn, đối chiếu hóa đơn với thu chi và kiểm tra số liệu thuế.</p>
            <div className="fw-action-row">
              <Link className="fw-btn fw-btn-primary" to="/demo">Trải nghiệm sản phẩm <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link className="fw-btn fw-btn-secondary" to="/san-pham">Xem phân hệ <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          </div>

          <FinanceFlow />
        </div>
      </section>

      <section className="fw-home-intro">
        <div className="fw-container fw-home-intro-grid">
          <h2>Đối chiếu theo từng đơn hàng</h2>
          <p>Xem chi phí, hóa đơn và phiếu thu của cùng một đơn để kiểm tra công nợ trước khi chốt sổ.</p>
        </div>
      </section>

      <ScreenGallery />

      <section className="fw-home-section fw-home-modules" aria-labelledby="fw-home-modules">
        <div className="fw-container">
          <div className="fw-home-heading">
            <div>
              <p className="fw-eyebrow"><span /> Chức năng sản phẩm</p>
              <h2 id="fw-home-modules">Năm phân hệ cốt lõi</h2>
            </div>
            <Link className="fw-text-link" to="/san-pham">Tất cả phân hệ <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <ul className="fw-home-module-grid">
            {modules.map(({ title, copy, to, icon: Icon }) => (
              <li key={title}>
                <Link to={to} className="fw-home-module">
                  <div className="fw-home-module-icon"><Icon size={21} strokeWidth={1.65} aria-hidden="true" /><ArrowUpRight size={16} aria-hidden="true" /></div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fw-home-section" aria-labelledby="fw-home-workflow">
        <div className="fw-container">
          <div className="fw-home-heading">
            <div>
              <p className="fw-eyebrow"><span /> Quy trình liên kết</p>
              <h2 id="fw-home-workflow">Theo dấu hồ sơ từ báo giá đến tất toán</h2>
            </div>
          </div>
          <ol className="fw-home-workflow">
            {workflow.map(({ title, copy, to, icon: Icon }, index) => (
              <li key={title}>
                <div className="fw-home-step-head">
                  <span className="fw-home-step-icon"><Icon size={21} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span aria-hidden="true">0{index + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link className="fw-text-link" to={to}>Tìm hiểu quy trình <ArrowUpRight size={14} aria-hidden="true" /></Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="fw-home-section fw-home-finance" aria-labelledby="fw-home-finance">
        <div className="fw-container fw-home-finance-grid">
          <div className="fw-home-finance-image">
            <img src={screens[2].source} alt={screens[2].alt} width="1440" height={screens[2].height} loading="lazy" />
          </div>
          <div className="fw-home-finance-copy">
            <p className="fw-eyebrow"><span /> Tài chính và đối soát</p>
            <h2 id="fw-home-finance">Từ hóa đơn đến sổ cái</h2>
            <p>Quản lý hóa đơn mua vào, bán ra và các đợt thanh toán. Tra cứu mã CQT trên cổng mô phỏng và đồng bộ chứng từ với Odoo 16.</p>
            <ul>
              <li><Check size={16} aria-hidden="true" /> Phân quyền Chủ xưởng, Kế toán, Thủ kho và Thợ xưởng</li>
              <li><Check size={16} aria-hidden="true" /> Đối chiếu công nợ với hóa đơn và phiếu thu chi</li>
              <li><Check size={16} aria-hidden="true" /> Khóa kỳ kế toán và lưu nhật ký thao tác</li>
            </ul>
            <div className="fw-action-row">
              <Link className="fw-btn fw-btn-primary" to="/demo">Thử ngay dữ liệu mẫu <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link className="fw-text-link" to="/giai-phap/ke-toan">Xem giải pháp kế toán <ArrowUpRight size={14} aria-hidden="true" /></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="fw-home-section" aria-labelledby="fw-home-faq">
        <div className="fw-container fw-home-faq">
          <div>
            <h2 id="fw-home-faq">Câu hỏi thường gặp</h2>
            <Link className="fw-text-link" to="/tai-lieu">Đọc hướng dẫn sử dụng <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="fw-home-faq-list">
            {questions.map(([question, answer], index) => (
              <div key={question}>
                <h3>
                  <button
                    type="button"
                    id={'fw-faq-' + index}
                    aria-expanded={faq === index}
                    aria-controls={'fw-answer-' + index}
                    onClick={() => setFaq(faq === index ? null : index)}
                  >
                    {question}<ChevronDown size={18} aria-hidden="true" />
                  </button>
                </h3>
                <div id={'fw-answer-' + index} aria-labelledby={'fw-faq-' + index} hidden={faq !== index}>
                  <p>{answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
