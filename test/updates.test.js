'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// 배포할 때 업데이트 소식(updates.html)을 빠뜨리지 않게 버전 번호와 대조한다.
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const page = read('updates.html');

test('현재 웹 캐시 버전이 업데이트 소식에 반영돼 있다', () => {
  const v = read('sw.js').match(/CACHE_VERSION = '([^']+)'/)[1];
  assert.ok(page.includes(`data-cache="${v}"`),
    `updates.html에 웹 변경 내용을 적고 data-cache="${v}"로 바꾸세요 (사용자에게 보이는 변화가 없으면 data-cache만)`);
});

// 확장 폴더는 별도 저장소라 없을 수 있다.
const manifest = path.join(root, 'chrome-extension', 'manifest.json');
test('현재 크롬 확장 버전이 업데이트 소식에 있다', { skip: !fs.existsSync(manifest) }, () => {
  const v = JSON.parse(fs.readFileSync(manifest, 'utf8')).version;
  assert.ok(page.includes(`data-ext="${v}"`), `updates.html에 확장 ${v} 항목(data-ext="${v}")을 추가하세요`);
});
