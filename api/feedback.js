/*
 * 의견 보내기 API
 * POST /api/feedback  { message, contact?, context?, page?, website? }  → { ok: true }
 * Google Chat 스페이스 웹훅(환경변수 FEEDBACK_WEBHOOK_URL)으로 전달한다.
 * 같은 오리진(사이트 폼)에서만 쓰므로 CORS 헤더는 설정하지 않는다.
 */
const MAX = { message: 2000, contact: 200, context: 3000, page: 200 };
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT_PER_WINDOW = 5;
const hits = new Map(); // 인스턴스 메모리 기준의 가벼운 남용 방지

function clip(v, n) {
  return typeof v === 'string' ? v.trim().slice(0, n) : '';
}

function tooMany(key) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= LIMIT_PER_WINDOW) { hits.set(key, list); return true; }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 500) hits.clear();
  return false;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  // 봇이 채우는 숨은 칸: 채워져 있으면 성공한 척 버린다.
  if (body.website) return res.status(200).json({ ok: true });

  const message = clip(body.message, MAX.message);
  if (message.length < 2) return res.status(400).json({ error: '의견을 입력해 주세요.' });

  const webhook = process.env.FEEDBACK_WEBHOOK_URL;
  if (!webhook) return res.status(503).json({ error: '의견 접수가 아직 준비되지 않았습니다.' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return res.status(429).json({ error: '잠시 후 다시 보내 주세요.' });

  const contact = clip(body.contact, MAX.contact);
  const context = clip(body.context, MAX.context);
  const page = clip(body.page, MAX.page);

  const lines = ['*휩 의견 도착*', message];
  if (contact) lines.push('', '연락처: ' + contact);
  if (page) lines.push('페이지: ' + page);
  if (context) lines.push('', '```', context.replace(/```/g, "'''"), '```');

  try {
    const r = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ text: lines.join('\n') }),
    });
    if (!r.ok) throw new Error('webhook ' + r.status);
  } catch (e) {
    return res.status(502).json({ error: '전송하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
  }
  return res.status(200).json({ ok: true });
};
