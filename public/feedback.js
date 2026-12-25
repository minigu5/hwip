/* 의견 보내기: [data-feedback] 요소를 누르면 모달 폼을 열고 /api/feedback으로 전송한다.
   JS가 없으면 링크(about#contact)로 이동한다. 변환기 화면에서는 현재 입력·결과를 함께 보낼 수 있다. */
(function () {
  var overlay;

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.fb-overlay{position:fixed;inset:0;background:var(--scrim,rgba(15,27,61,.45));display:flex;align-items:center;justify-content:center;z-index:1100;padding:24px;opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s}' +
      '.fb-overlay.show{opacity:1;visibility:visible}' +
      '.fb-box{width:100%;max-width:480px;max-height:calc(100vh - 48px);overflow-y:auto;background:var(--sheet,var(--surface,#fff));color:var(--ink,#0f1b3d);border-radius:20px;box-shadow:0 24px 60px rgba(15,27,61,.28);padding:26px 26px 22px}' +
      '.fb-box h2{margin:0 0 6px;font-size:21px;font-weight:800;letter-spacing:-.015em}' +
      '.fb-box p{margin:0 0 14px;font-size:14.5px;line-height:1.6;color:var(--ink-2,#5b6b8c)}' +
      '.fb-box textarea,.fb-box input[type=text]{width:100%;box-sizing:border-box;font:inherit;font-size:15px;color:inherit;background:var(--bg,transparent);border:1px solid var(--line,#dce6fb);border-radius:10px;padding:10px 12px;margin-bottom:10px}' +
      '.fb-box textarea{min-height:120px;resize:vertical}' +
      '.fb-box textarea:focus,.fb-box input:focus{outline:2px solid var(--accent,#2f6df6);outline-offset:0}' +
      '.fb-check{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;color:var(--ink-2,#5b6b8c);margin-bottom:10px;line-height:1.5}' +
      '.fb-check input{margin-top:3px}' +
      '.fb-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
      '.fb-msg{min-height:20px;font-size:14px;margin-bottom:6px}' +
      '.fb-msg.err{color:#d93025}.fb-msg.ok{color:#188038}' +
      '.fb-actions{display:flex;gap:8px;justify-content:flex-end}' +
      '.fb-actions button{min-height:44px;padding:0 18px;font:inherit;font-size:15px;font-weight:700;border-radius:10px;cursor:pointer;border:1px solid var(--line,#dce6fb);background:transparent;color:inherit}' +
      '.fb-actions button.fb-send{background:var(--accent,#2f6df6);border-color:transparent;color:#fff}' +
      '.fb-actions button:disabled{opacity:.6;cursor:default}';
    document.head.appendChild(s);
  }

  function build() {
    css();
    overlay = document.createElement('div');
    overlay.className = 'fb-overlay';
    overlay.innerHTML =
      '<form class="fb-box" role="dialog" aria-modal="true" aria-labelledby="fbTitle" novalidate>' +
      '<h2 id="fbTitle">의견 보내기</h2>' +
      '<p>잘못 변환되는 수식, 필요한 기능, 불편한 점을 알려 주세요. 개발자에게 바로 전달됩니다.</p>' +
      '<textarea name="message" maxlength="2000" placeholder="내용을 적어 주세요" required></textarea>' +
      '<input type="text" name="contact" maxlength="200" placeholder="답장받을 이메일 (선택)" autocomplete="email" />' +
      '<label class="fb-check" id="fbCtxRow" hidden><input type="checkbox" name="withCtx" checked /><span>지금 입력한 LaTeX와 변환 결과를 함께 보내기</span></label>' +
      '<input class="fb-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
      '<div class="fb-msg" role="status" aria-live="polite"></div>' +
      '<div class="fb-actions"><button type="button" class="fb-cancel">닫기</button><button type="submit" class="fb-send">보내기</button></div>' +
      '</form>';
    document.body.appendChild(overlay);
    var form = overlay.querySelector('form');
    form.addEventListener('submit', submit);
    overlay.querySelector('.fb-cancel').addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('show')) close(); });
  }

  function context() {
    var i = document.getElementById('input');
    var o = document.getElementById('output');
    var inp = i && i.value ? i.value.trim() : '';
    if (!inp) return '';
    var out = o ? (o.textContent || '').trim() : '';
    return '입력:\n' + inp.slice(0, 1400) + (out ? '\n\n결과:\n' + out.slice(0, 1400) : '');
  }

  function open(preset) {
    if (!overlay) build();
    var form = overlay.querySelector('form');
    var msg = form.querySelector('.fb-msg');
    msg.textContent = ''; msg.className = 'fb-msg';
    form.querySelector('.fb-send').disabled = false;
    form.querySelector('#fbCtxRow').hidden = !context();
    if (preset && !form.message.value) form.message.value = preset;
    overlay.classList.add('show');
    setTimeout(function () { form.message.focus(); }, 50);
  }

  function close() { overlay.classList.remove('show'); }

  function submit(e) {
    e.preventDefault();
    var f = e.target, msg = f.querySelector('.fb-msg'), btn = f.querySelector('.fb-send');
    if (f.message.value.trim().length < 2) { msg.className = 'fb-msg err'; msg.textContent = '의견을 입력해 주세요.'; return; }
    btn.disabled = true; msg.className = 'fb-msg'; msg.textContent = '보내는 중…';
    fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: f.message.value,
        contact: f.contact.value,
        website: f.website.value,
        page: location.pathname,
        context: f.withCtx.checked && !f.querySelector('#fbCtxRow').hidden ? context() : ''
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
    }).then(function (x) {
      if (!x.ok) throw new Error(x.d.error || '전송하지 못했습니다.');
      msg.className = 'fb-msg ok'; msg.textContent = '보냈습니다. 고맙습니다!';
      f.message.value = '';
      setTimeout(close, 1200);
    }).catch(function (err) {
      btn.disabled = false; msg.className = 'fb-msg err'; msg.textContent = err.message || '전송하지 못했습니다.';
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-feedback]');
    if (!t) return;
    e.preventDefault();
    open(t.getAttribute('data-feedback') === 'convert' ? '변환 결과가 이상합니다.' : '');
  });
})();
