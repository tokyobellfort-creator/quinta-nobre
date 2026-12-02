// Quinta Nobre - endpoint seguro para registrar vendas no Discord.
// Requer Node.js 18+ e a variável DISCORD_WEBHOOK_URL no ambiente do servidor.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const WEBHOOK = process.env.DISCORD_WEBHOOK_URL;
const MAX_BODY = 20 * 1024;
const money = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(n) || 0);
const safe = (v, max=120) => String(v ?? '').replace(/[<>@`]/g, '').slice(0, max) || 'Não informado';
function send(res, status, data, headers={}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(data));
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/sales') {
    if (!WEBHOOK) return send(res, 503, { error: 'Integração Discord não configurada no servidor.' });
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > MAX_BODY) req.destroy(); });
    req.on('end', async () => {
      try {
        const sale = JSON.parse(body);
        const fields = [
          ['Vendedor', sale.seller],
          ['Produto', sale.product],
          ['Quantidade', sale.quantity],
          ['Valor unitário', sale.unitPrice],
          ['Comissão', sale.commissionPercent]
        ];
        const lines = fields
          .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
          .map(([label, value]) => `${label}: ${safe(value, 180)}`);
        if (!lines.length) return send(res, 400, { error: 'Preencha ao menos uma informação da calculadora.' });
        const content = ['QUINTA NOBRE — REGISTRO DE VENDA', ...lines].join('\n').slice(0, 1900);
        const discord = await fetch(WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content, allowed_mentions: { parse: [] } })
        });
        if (!discord.ok) return send(res, 502, { error: 'O Discord recusou o registro. Verifique o webhook.' });
        return send(res, 200, { ok: true });
      } catch (error) { return send(res, 400, { error: 'Não foi possível processar os dados da venda.' }); }
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Método não permitido.' }, { Allow: 'GET, HEAD, POST' });
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  const requested = pathname === '/' ? '/index.html' : pathname;
  const file = path.resolve(ROOT, '.' + requested);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
  const ext = path.extname(file);
  const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml' };
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
});
server.listen(PORT, () => console.log(`Quinta Nobre online na porta ${PORT}`));
