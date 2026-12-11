'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// 새 페이지가 검색에서 조용히 빠지지 않도록 sitemap·canonical·noindex를 검사한다.
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'));

test('모든 공개 페이지가 검색엔진에 노출 가능하다', () => {
  const sitemap = read('sitemap.xml');
  for (const f of pages) {
    const url = 'https://hwip.dshs.dev/' + (f === 'index.html' ? '' : f.replace('.html', ''));
    const html = read(f);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${f}: sitemap에 없음`);
    assert.ok(html.includes(`<link rel="canonical" href="${url}"`), `${f}: canonical 불일치`);
    assert.ok(!/noindex/i.test(html), `${f}: noindex`);
    assert.match(html, /<title>.+<\/title>/, `${f}: title 없음`);
    // 네이버 사이트 간단 체크 기준: 설명 80자 이하
    const desc = [...html.matchAll(/<meta (?:name="description"|property="og:description") content="([^"]*)"/g)];
    assert.ok(desc.length > 0, `${f}: description 없음`);
    for (const [, d] of desc) assert.ok(d.length <= 80, `${f}: description ${d.length}자`);
  }
});

test('IndexNow 키 파일 내용은 파일 이름과 같다', () => {
  const keys = fs.readdirSync(root).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  assert.strictEqual(keys.length, 1);
  assert.strictEqual(read(keys[0]), keys[0].replace('.txt', ''));
});
