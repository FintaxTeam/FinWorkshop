import 'dotenv/config';
import { verifySmtp } from './mailer.js';

const result = await verifySmtp();
if (result.ok) {
  console.log('Đã xác thực kết nối SMTP qua TLS.');
} else {
  console.error(result.reason === 'SMTP_NOT_CONFIGURED'
    ? 'Cần cấu hình SMTP_USER và SMTP_PASS.'
    : `Xác minh kết nối SMTP thất bại (${result.reason}).`);
  process.exitCode = 1;
}
