const fs = require('node:fs');
const tls = require('node:tls');

const { FW_SMTP_CAPTURE, FW_SMTP_CERT, FW_SMTP_KEY, FW_SMTP_HOST = '127.0.0.1', FW_SMTP_PORT = 2465 } = process.env;
const cert = fs.readFileSync(FW_SMTP_CERT);
const key = fs.readFileSync(FW_SMTP_KEY);

tls.createServer({ key, cert }, (socket) => {
  socket.setEncoding('utf8');
  const reply = (text) => socket.write(text + '\r\n');
  reply('220 FinWorkshop test SMTP');
  let buffer = '';
  let data = null;
  let recipients = [];
  let authorized = false;

  socket.on('data', (chunk) => {
    buffer += chunk;
    for (let end = buffer.indexOf('\r\n'); end !== -1; end = buffer.indexOf('\r\n')) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (data !== null) {
        if (line === '.') {
          fs.appendFileSync(FW_SMTP_CAPTURE, JSON.stringify({ recipients, text: data.join('\n') }) + '\n');
          data = null;
          recipients = [];
          reply('250 accepted');
        } else data.push(line);
      } else if (/^EHLO /i.test(line)) reply('250-FinWorkshop test SMTP\r\n250 AUTH PLAIN');
      else if (/^AUTH PLAIN /i.test(line)) { authorized = true; reply('235 authorized'); }
      else if (line === 'QUIT') { reply('221 bye'); socket.end(); }
      else if (!authorized) reply('530 auth required');
      else if (/^MAIL FROM:/i.test(line)) reply('250 sender accepted');
      else if (/^RCPT TO:/i.test(line)) { recipients.push(line); reply('250 recipient accepted'); }
      else if (line === 'DATA') { data = []; reply('354 send data'); }
      else reply('502 unsupported command');
    }
  });
}).listen({ host: FW_SMTP_HOST, port: Number(FW_SMTP_PORT) });
