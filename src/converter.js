/*
 * LaTeX → 한글(HWP) 수식 편집기 문법 변환기
 * 
 * Copyright (c) 2026 Shin Mingyu
 * Licensed under Custom License (Non-Commercial & Attribution).
 * See LICENSE file for details.
 *
 * 변환 규칙의 근거는 CONVERSION_RULES.md (한컴 공식 명세 revision 1.2 기반)를 참고.
 * 브라우저(<script src>로 window.LatexToHwp)와 Node(require) 양쪽에서 동작한다.
 */
(function (global) {
  'use strict';

  // ── 매핑 테이블 ────────────────────────────────────────────────

  // 그리스 문자: LaTeX 이름 == 한글 이름 (백슬래시만 제거)
  var GREEK = new Set([
    'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta',
    'theta', 'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'omicron',
    'pi', 'varpi', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'varupsilon',
    'phi', 'varphi', 'chi', 'psi', 'omega',
    'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon',
    'Phi', 'Psi', 'Omega', 'Alpha', 'Beta', 'Epsilon', 'Zeta', 'Eta', 'Iota',
    'Kappa', 'Mu', 'Nu', 'Omicron', 'Rho', 'Tau', 'Chi'
  ]);

  // 자동 로만체 함수 / 예약어 (이름 그대로)
  var FUNCTIONS = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'sinh', 'cosh', 'tanh', 'coth',
    'ln', 'log', 'lg', 'lim', 'Lim', 'max', 'min', 'exp', 'Exp', 'det', 'gcd',
    'mod', 'arcsin', 'arccos', 'arctan', 'arg', 'deg', 'dim', 'ker', 'hom', 'Pr'
  ]);

  // 연산/관계/집합/화살표/기타 기호 매핑
  var SYMBOLS = {
    times: 'times', div: 'div', pm: 'plusminus', mp: 'minusplus', cdot: 'cdot',
    le: 'leq', leq: 'leq', ge: 'geq', geq: 'geq', ne: 'neq', neq: 'neq',
    equiv: 'equiv', approx: 'approx', sim: 'sim', simeq: 'simeq', cong: 'cong',
    propto: 'propto', doteq: 'doteq', prec: 'prec', succ: 'succ', ll: '<<', gg: '>>', lll: 'LLL', ggg: '>>>',
    asymp: 'ASYMP',
    in: '` IN `', ni: 'owns', notin: 'notin', subset: 'subset', supset: 'supset',
    subseteq: 'subseteq', supseteq: 'supseteq', cup: 'union', cap: 'inter',
    bigcup: 'union', bigcap: 'inter', sqcap: 'sqcap', sqcup: 'sqcup',
    sqsubset: 'SQSUBSET', sqsupset: 'SQSUPSET', sqsubseteq: 'SQSUBSETEQ', sqsupseteq: 'SQSUPSETEQ',
    emptyset: 'emptyset', varnothing: 'emptyset', aleph: 'aleph', uplus: 'uplus',
    coprod: 'COPROD',
    oplus: 'oplus', ominus: 'ominus', otimes: 'otimes', odot: 'odot', oslash: 'oslash',
    vee: 'vee', lor: 'vee', wedge: 'wedge', land: 'wedge', circ: 'circ', bullet: 'bullet',
    ast: 'ast', star: 'star', infty: 'inf', partial: 'partial', forall: 'FORALL',
    exists: 'exist', therefore: 'therefore', because: 'because',
    diamond: 'diamond', triangledown: 'TRIANGLED',
    degree: 'DEG', AA: 'ANGSTROM',
    Im: 'IMAG', Re: 'REIMAGE',
    imath: 'IMATH', jmath: 'JMATH', ell: 'ELL', wp: 'WP',
    cdots: 'cdots', ldots: 'ldots', dots: 'ldots', vdots: 'vdots', ddots: 'ddots',
    angle: 'angle', triangle: 'triangle', dagger: 'dagger', ddagger: 'ddagger',
    lnot: 'lnot', neg: 'lnot', top: 'top', bot: 'bot', perp: 'bot', models: 'models',
    vdash: 'vdash', prime: 'prime', nabla: 'nabla', hbar: 'hbar',
    iint: 'dint', iiint: 'tint', iiiint: 'qint',
    // 화살표
    leftarrow: 'larrow', gets: 'larrow', rightarrow: 'rarrow', to: 'rarrow',
    uparrow: 'uparrow', downarrow: 'downarrow', leftrightarrow: 'lrarrow',
    updownarrow: 'udarrow', Leftarrow: 'LARROW', Rightarrow: 'RARROW',
    Uparrow: 'UPARROW', Downarrow: 'DOWNARROW', Leftrightarrow: 'LRARROW',
    Updownarrow: 'UDARROW', mapsto: 'mapsto',
    nwarrow: 'nwarrow', nearrow: 'nearrow', swarrow: 'swarrow', searrow: 'searrow',
    hookleftarrow: 'hookleft', hookrightarrow: 'hookright',
    // Long arrows
    longleftarrow: 'larrow', longrightarrow: 'rarrow', longleftrightarrow: 'lrarrow',
    Longleftarrow: 'LARROW', Longrightarrow: 'RARROW', Longleftrightarrow: 'LRARROW',
    // Shorthand (common in AI outputs)
    larr: 'larrow', rarr: 'rarrow', uarr: 'uparrow', darr: 'downarrow', harr: 'lrarrow',
    Larr: 'LARROW', Rarr: 'RARROW', Uarr: 'UPARROW', Darr: 'DOWNARROW', Harr: 'LRARROW',
    lrarr: 'lrarrow', Lrarr: 'LRARROW', lArr: 'LARROW', rArr: 'RARROW', lrArr: 'LRARROW', hArr: 'LRARROW',
    // KaTeX 별칭 (수식 OCR 모델도 이 이름으로 출력한다)
    infin: 'inf', empty: 'emptyset', colon: ':',
    // 논리 함의 (amsmath) — \Rightarrow 등과 같은 화살표
    implies: 'RARROW', impliedby: 'LARROW', iff: 'LRARROW',
    // 증명 종료 기호·정의 등호 — 한글 수식 명세에 키워드가 없어 유니코드 글자 그대로 쓴다
    blacksquare: '■', square: '□', Box: '□', qed: '■', coloneqq: ':=',
    // 괄호류 단독 사용 (\left·\right 뒤는 readDelim 이 처리)
    lfloor: 'LFLOOR', rfloor: 'RFLOOR', lceil: 'LCEIL', rceil: 'RCEIL',
    langle: '<', rangle: '>', lbrace: 'lbrace', rbrace: 'rbrace', lbrack: '[', rbrack: ']',
    bigoplus: 'BIGOPLUS', bigotimes: 'BIGOTIMES', bigvee: 'BIGVEE', bigwedge: 'BIGWEDGE',
    biguplus: 'BIGUPLUS', bigsqcup: 'BIGSQCUP', idotsint: 'int cdots int',
    leqslant: 'leq', geqslant: 'geq', longmapsto: 'mapsto', bmod: 'mod',
    // 한글 수식에 키워드가 없는 기호 — 유니코드 글자 그대로
    lesssim: '≲', gtrsim: '≳', triangleq: '≜', nexists: '∄', complement: '∁',
    setminus: '∖', smallsetminus: '∖', backslash: '∖', nmid: '∤', parallel: '∥', nparallel: '∦',
    ncong: '≇', nleq: '≰', ngeq: '≱', twoheadrightarrow: '↠', leadsto: '⇝', rightharpoonup: '⇀',
    // `sup` 은 위첨자(SUP), `inf` 는 무한대 키워드라 로만체 글자로 적는다
    sup: '{rm "sup"}', inf: '{rm "inf"}', argmax: '{rm "argmax"}', argmin: '{rm "argmin"}'
  };

  // 이스케이프된 글자 — 맨몸으로 내보내면 한글이 문법 기호(묶음·줄바꿈·정렬·첨자)로 읽는다
  var ESCAPED = { '{': 'lbrace', '}': 'rbrace', '$': '"$"', '#': '"#"', '&': '"&"', '_': '"_"', '%': '%', '|': 'VERT' };

  // 글자 장식 (accent) → 한글 명령
  var ACCENTS = {
    hat: 'hat', widehat: 'hat', check: 'check', tilde: 'tilde', widetilde: 'tilde',
    acute: 'acute', grave: 'grave', dot: 'dot', ddot: 'ddot', bar: 'bar',
    overline: 'bar', vec: 'vec', underline: 'under', overrightarrow: 'dyad'
  };

  // 공백 명령 → 한글 빈칸 (` = 1/4칸, ~ = 정상칸)
  var SPACING = {
    ',': '`', ':': '~', ';': '~', '!': '', ' ': '~', '>': '~', quad: '~', qquad: '~~'
  };

  // 행렬 환경 → 한글 명령
  var MATRIX_ENV = {
    matrix: 'matrix', pmatrix: 'pmatrix', bmatrix: 'bmatrix', Bmatrix: 'matrix',
    vmatrix: 'dmatrix', Vmatrix: 'matrix', smallmatrix: 'matrix'
  };

  // 좁은 공백(`)으로 감쌀 이항 연산자
  var WRAP_OPS = new Set(['+', '-', '=', '<', '>']);

  // ── 토크나이저 ─────────────────────────────────────────────────

  function tokenize(input) {
    var tokens = [];
    var i = 0;
    var n = input.length;
    while (i < n) {
      var c = input[i];
      if (c === '\\') {
        var j = i + 1;
        if (j < n && /[a-zA-Z]/.test(input[j])) {
          while (j < n && /[a-zA-Z]/.test(input[j])) j++;
          tokens.push({ type: 'cmd', value: input.slice(i + 1, j) });
          i = j;
        } else {
          // \\ , \{ , \} , \, , \; , \! , (백슬래시+공백) 등
          tokens.push({ type: 'cmd', value: j < n ? input[j] : '' });
          i = j + 1;
        }
      } else if (c === '{' || c === '}' || c === '_' || c === '^' || c === '&') {
        tokens.push({ type: 'ctrl', value: c });
        i++;
      } else if (/\s/.test(c)) {
        tokens.push({ type: 'space', value: ' ' });
        i++;
      } else if (/[0-9]/.test(c)) {
        // 여러 자리 숫자는 하나의 항으로 묶는다 ({24}, {12} 등)
        var k = i;
        while (k < n && /[0-9.]/.test(input[k])) k++;
        tokens.push({ type: 'char', value: input.slice(i, k) });
        i = k;
      } else if (/[^\x00-\x7F]/.test(c)) {
        // 한글 등 non-ASCII 문자는 최대한 묶어서 하나의 항으로 처리
        var m = i;
        while (m < n && /[^\x00-\x7F]/.test(input[m])) m++;
        tokens.push({ type: 'text', value: input.slice(i, m) });
        i = m;
      } else {
        tokens.push({ type: 'char', value: c });
        i++;
      }
    }
    return tokens;
  }

  // ── 파서 ───────────────────────────────────────────────────────

  function peek(tokens, pos) { return tokens[pos.i]; }

  function skipSpaces(tokens, pos) {
    while (pos.i < tokens.length && tokens[pos.i].type === 'space') pos.i++;
  }

  // 항들을 순서대로 변환해 공백으로 잇는다.
  // (한글 수식에서 공백은 '항 구분'이며 반복/여분 공백은 화면에 안 나타난다.)
  function parseSeq(tokens, pos, stop) {
    var parts = [];
    while (pos.i < tokens.length) {
      var t = tokens[pos.i];
      if (t.type === 'ctrl' && t.value === '}') break;
      if (stop && stop(t)) break;
      var atom = parseAtom(tokens, pos);
      if (atom === null) continue;
      var s = attachScripts(atom.text, tokens, pos);
      if (s !== '') parts.push(s);
    }
    return parts.join(' ');
  }

  // 위/아래 첨자 직전 항에 붙인다. 항상 앞에 공백을 둔다(골든 예시 관례).
  function attachScripts(text, tokens, pos) {
    while (pos.i < tokens.length) {
      var t = tokens[pos.i];
      // `\sum\limits_{i}` — 배치 지정을 건너뛰고 첨자를 본체에 붙인다
      if (t.type === 'cmd' && (t.value === 'limits' || t.value === 'nolimits')) { pos.i++; continue; }
      if (t.type === 'ctrl' && (t.value === '_' || t.value === '^')) {
        pos.i++;
        var arg = readArg(tokens, pos);
        text += ' ' + t.value + '{' + arg + '}';
      } else {
        break;
      }
    }
    return text;
  }

  // {..} 안에 LaTeX cmd 토큰이 없으면 원문 텍스트 반환, 있으면 null (기존 readArg로 폴백).
  // \text{liquid}, \mathrm{eq} 등에서 "liquid", "eq" 같은 HWP 텍스트 모드 출력에 쓴다.
  // mathMode: \mathrm 처럼 수식 모드 글꼴이면 글자 사이 공백(보이지 않음)은 버린다.
  function tryReadRawText(tokens, pos, mathMode) {
    skipSpaces(tokens, pos);
    var saved = pos.i;
    var t = peek(tokens, pos);
    if (!t) return null;
    if (t.type !== 'ctrl' || t.value !== '{') {
      if (t.type === 'char' || t.type === 'text') { pos.i++; return t.value; }
      return null;
    }
    pos.i++;
    var pieces = [];
    var hasCmd = false;
    while (pos.i < tokens.length) {
      var tok = tokens[pos.i];
      if (tok.type === 'ctrl' && tok.value === '}') { pos.i++; break; }
      if (mathMode && tok.type === 'space') { pos.i++; continue; }
      if (tok.type === 'cmd') {
        if (tok.value === ',' || tok.value === ';' || tok.value === ' ' || tok.value === '!') {
          pieces.push(' ');
        } else if ('{}$#&_%'.indexOf(tok.value) >= 0) {
          pieces.push(tok.value);
        } else { hasCmd = true; break; }
      } else if (tok.type === 'ctrl') {
        hasCmd = true; break;
      } else {
        pieces.push(tok.value);
      }
      pos.i++;
    }
    if (hasCmd) { pos.i = saved; return null; }
    // 앞뒤 공백은 의도된 간격(`\text{ s.t. }`)이므로 살린다. 따옴표 안이라 한글도 공백을 유지한다.
    var joined = pieces.join('').replace(/ {2,}/g, ' ');
    return joined.trim() ? joined : '';
  }

  // 인자 하나 읽기: { ... } 그룹이면 내부, 아니면 단일 항.
  function readArg(tokens, pos) {
    skipSpaces(tokens, pos);
    var t = peek(tokens, pos);
    if (!t) return '';
    if (t.type === 'ctrl' && t.value === '{') {
      pos.i++;
      var inner = parseSeq(tokens, pos, null);
      var c = peek(tokens, pos);
      if (c && c.type === 'ctrl' && c.value === '}') pos.i++;
      return inner;
    }
    var atom = parseAtom(tokens, pos);
    return atom === null ? '' : atom.text;
  }

  // \frac12 처럼 중괄호 없이 두 자리 숫자가 붙은 경우: LaTeX 명세상 각 자리가 별도 인수.
  // 토크나이저가 숫자를 한 토큰으로 묶으므로 첫 글자만 소비하고 나머지를 토큰에 돌려놓는다.
  function readArgChar(tokens, pos) {
    skipSpaces(tokens, pos);
    var t = peek(tokens, pos);
    if (!t) return '';
    if (t.type === 'ctrl' && t.value === '{') {
      pos.i++;
      var inner = parseSeq(tokens, pos, null);
      var c = peek(tokens, pos);
      if (c && c.type === 'ctrl' && c.value === '}') pos.i++;
      return inner;
    }
    if (t.value.length > 1) {
      var first = t.value[0];
      tokens[pos.i] = { type: t.type, value: t.value.slice(1) };
      return first;
    }
    var atom = parseAtom(tokens, pos);
    return atom === null ? '' : atom.text;
  }

  // { ... } 안의 글자를 공백 없이 그대로 잇는다 (환경 이름 등에 사용).
  function readRawName(tokens, pos) {
    skipSpaces(tokens, pos);
    var t = peek(tokens, pos);
    if (!t || !(t.type === 'ctrl' && t.value === '{')) return '';
    pos.i++;
    var name = '';
    while (pos.i < tokens.length) {
      var tk = tokens[pos.i];
      if (tk.type === 'ctrl' && tk.value === '}') { pos.i++; break; }
      if (tk.type === 'char' || tk.type === 'cmd' || tk.type === 'text') name += tk.value;
      pos.i++;
    }
    return name;
  }

  function readDelim(tokens, pos) {
    skipSpaces(tokens, pos);
    var t = peek(tokens, pos);
    if (!t) return '';
    pos.i++;
    if (t.type === 'char' || t.type === 'text') {
      return t.value; // ( ) [ ] | 등. '.'(빈 구분자)도 그대로 보존해 LEFT./RIGHT. 출력
    }
    if (t.type === 'cmd') {
      var m = {
        '{': '{', '}': '}', lbrace: '{', rbrace: '}', '|': 'VERT',
        langle: '<', rangle: '>', lfloor: 'LFLOOR', rfloor: 'RFLOOR',
        lceil: 'LCEIL', rceil: 'RCEIL', lbrack: '[', rbrack: ']', vert: '|', Vert: 'VERT',
        lvert: '|', rvert: '|', lVert: 'VERT', rVert: 'VERT'
      };
      return m.hasOwnProperty(t.value) ? m[t.value] : t.value;
    }
    return '';
  }

  // left/right 뒤 구분자. vert(|·VERT)나 LFLOOR 같은 낱말은 키워드에 붙으면 한글이
  // 인식하지 못하므로 공백으로 분리한다. 괄호류·빈 구분자(.)는 키워드에 바로 붙인다.
  function leftRightDelim(tokens, pos) {
    var d = readDelim(tokens, pos);
    if (d === '|' || /^[A-Z]{4,}$/.test(d)) return ' ' + d;
    return d;
  }

  // 단일 항 변환. {text, keyword} 또는 null(공백) 반환.
  function parseAtom(tokens, pos) {
    var t = tokens[pos.i];
    if (!t) return null;

    if (t.type === 'space') { pos.i++; return null; }

    if (t.type === 'ctrl') {
      if (t.value === '{') {
        pos.i++;
        var inner = parseSeq(tokens, pos, null);
        var c = peek(tokens, pos);
        if (c && c.type === 'ctrl' && c.value === '}') pos.i++;
        return { text: '{' + inner + '}', keyword: false };
      }
      if (t.value === '}') { pos.i++; return null; } // 짝 없는 } 무시
      if (t.value === '&') { pos.i++; return { text: '&', keyword: false }; }
      // 짝 없는 _ ^ → 글자로
      pos.i++;
      return { text: t.value, keyword: false };
    }

    if (t.type === 'char') {
      pos.i++;
      // `:=` 는 하나의 기호로 — 사이에 좁은 공백이 끼면 `: =` 로 벌어져 보인다
      if (t.value === ':' && tokens[pos.i] && tokens[pos.i].type === 'char' && tokens[pos.i].value === '=') {
        pos.i++;
        return { text: ':=', keyword: false };
      }
      if (WRAP_OPS.has(t.value)) return { text: '`' + t.value + '`', keyword: false };
      return { text: t.value, keyword: false };
    }

    if (t.type === 'text') {
      pos.i++;
      // 한글 등 텍스트는 따옴표로 감싸서 한 항으로 유지
      return { text: '"' + t.value + '"', keyword: false };
    }

    // cmd
    pos.i++;
    return convertCmd(t.value, tokens, pos);
  }

  function convertCmd(name, tokens, pos) {
    // 줄바꿈
    if (name === '\\') {
      // `\\[8pt]` 같은 행간 지정은 한글 수식에 대응이 없으므로 버린다.
      var save = pos.i;
      skipSpaces(tokens, pos);
      var o = peek(tokens, pos);
      if (o && o.type === 'char' && o.value === '[') {
        var j = pos.i + 1;
        while (j < tokens.length && !(tokens[j].type === 'char' && tokens[j].value === ']')) j++;
        var dim = tokens.slice(pos.i + 1, j).map(function (tk) { return tk.value; }).join('');
        // 길이 단위(`8pt`, `-1.5ex`, `2mm` 등)일 때만 — `\\ [a,b]` 같은 본문 대괄호는 보존
        if (j < tokens.length && /^\s*-?[\d.]+\s*[a-z]{2}\s*$/.test(dim)) pos.i = j + 1;
        else pos.i = save;
      } else {
        pos.i = save;
      }
      return { text: '#', keyword: false };
    }

    if (ESCAPED.hasOwnProperty(name)) return { text: ESCAPED[name], keyword: false };

    // 배치·번호·줄바꿈 힌트 — 한글 수식에 대응이 없어 버린다
    if (name === 'limits' || name === 'nolimits' || name === 'nonumber' || name === 'notag' ||
        name === 'mathstrut' || name === 'strut' || name === 'allowbreak' || name === 'nobreak') return null;
    if (name === 'label' || name === 'color') { readRawName(tokens, pos); return null; }
    if (name === 'phantom' || name === 'vphantom' || name === 'hphantom') { readArg(tokens, pos); return null; }
    if (name === 'hspace' || name === 'vspace') { readRawName(tokens, pos); return { text: '~', keyword: false }; }
    if (name === 'textcolor') { readRawName(tokens, pos); return { text: readArg(tokens, pos), keyword: true }; }
    if (name === 'smash' || name === 'mathrlap' || name === 'mathop' || name === 'mathbin' || name === 'mathrel') {
      return { text: readArg(tokens, pos), keyword: true };
    }
    if (name === 'pmod') return { text: '~ (mod ~ ' + readArg(tokens, pos) + ')', keyword: false };
    if (name === 'pod') return { text: '~ (' + readArg(tokens, pos) + ')', keyword: false };

    // 공백 명령
    if (SPACING.hasOwnProperty(name)) return { text: SPACING[name], keyword: false };

    // 분수
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac' || name === 'fras') {
      var a = readArgChar(tokens, pos);
      var b = readArgChar(tokens, pos);
      return { text: '{' + a + '} over {' + b + '}', keyword: false };
    }

    // substack support (mapping to matrix in HWP)
    if (name === 'substack') {
      var content = readArg(tokens, pos);
      // Remove outer braces if added by readArg
      if (content.startsWith('{') && content.endsWith('}')) {
        content = content.slice(1, -1);
      }
      return { text: 'matrix{' + content + '}', keyword: false };
    }

    // underbrace / overbrace — 한글 문법은 라벨을 앞, 본문을 뒤에 둔다.
    //   \underbrace{본문}_{라벨} → UNDERBRACE {라벨} {본문}
    //   \overbrace{본문}^{라벨}  → OVERBRACE {라벨} {본문}
    if (name === 'underbrace' || name === 'overbrace') {
      var ubBody = readArg(tokens, pos);
      skipSpaces(tokens, pos);
      var ubLabel = '';
      var ubT = peek(tokens, pos);
      if (ubT && ubT.type === 'ctrl' && (ubT.value === '_' || ubT.value === '^')) {
        pos.i++;
        ubLabel = readArg(tokens, pos);
      }
      var ubKw = (name === 'underbrace') ? 'UNDERBRACE' : 'OVERBRACE';
      if (ubLabel !== '') return { text: ubKw + ' {' + ubLabel + '} {' + ubBody + '}', keyword: false };
      return { text: ubKw + ' {' + ubBody + '}', keyword: false };
    }

    // overset / underset / stackrel
    if (name === 'overset' || name === 'stackrel' || name === 'underset') {
      var top = (name === 'underset') ? '' : readArg(tokens, pos);
      var bot = (name === 'underset') ? readArg(tokens, pos) : '';
      var base = readArg(tokens, pos);

      // REL 의 화살표 자리에는 좁은 공백 없이 맨 기호를 둔다
      base = base.replace(/`/g, '');

      // Specific mapping requested by user: \overset{!}{=} -> !=
      if (name === 'overset' && top.trim() === '!' && base.trim() === '=') {
        return { text: '!=', keyword: false };
      }

      var cleanBase = base.replace(/[{}]/g, '').trim();
      var arrowMap = {
        'larrow': 'larrow', 'rarrow': 'rarrow', 'lrarrow': 'lrarrow',
        'LARROW': 'LARROW', 'RARROW': 'RARROW', 'LRARROW': 'LRARROW',
        'udarrow': 'udarrow', 'UDARROW': 'UDARROW', 'exarrow': 'EXARROW', 'EXARROW': 'EXARROW'
      };

      if (arrowMap.hasOwnProperty(cleanBase)) {
        var topArg = (name === 'underset') ? '{}' : '{' + top + '}';
        var botArg = (name === 'underset') ? '{' + bot + '}' : '{}';
        return { text: 'REL ' + arrowMap[cleanBase] + ' ' + topArg + ' ' + botArg, keyword: false };
      }

      if (name === 'underset') {
        // If base is a function like lim, use script notation
        if (/^((lim|Lim|sum|prod|int|max|min|arg|det|gcd|\{rm "(sup|inf|argmax|argmin)"\})( |$))+$/.test(base.trim())) {
          return { text: base + ' _{' + bot + '}', keyword: false };
        }
        return { text: 'REL ' + base + ' {} {' + bot + '}', keyword: false };
      }
      return { text: 'REL ' + base + ' {' + top + '} {}', keyword: false };
    }

    // xarrow support
    if (name === 'xrightarrow' || name === 'xleftarrow' || name === 'xRightarrow' ||
        name === 'xLeftarrow' || name === 'xleftrightarrow' || name === 'xLeftrightarrow' ||
        name === 'xmapsto' || name === 'xrightleftharpoons' || name === 'xleftrightharpoons') {
      var bot = '';
      skipSpaces(tokens, pos);
      var c = peek(tokens, pos);
      if (c && c.type === 'char' && c.value === '[') {
        pos.i++;
        bot = parseSeq(tokens, pos, function (tk) {
          return tk.type === 'char' && tk.value === ']';
        });
        if (peek(tokens, pos) && peek(tokens, pos).value === ']') pos.i++;
      }
      var top = readArg(tokens, pos);
      var arrowMap = {
        xrightarrow: 'rarrow', xleftarrow: 'larrow', xRightarrow: 'RARROW',
        xLeftarrow: 'LARROW', xleftrightarrow: 'lrarrow', xLeftrightarrow: 'LRARROW',
        xmapsto: 'mapsto', xrightleftharpoons: 'EXARROW', xleftrightharpoons: 'EXARROW'
      };
      var hwpArrow = arrowMap[name] || 'rarrow';
      return { text: 'REL ' + hwpArrow + ' {' + top + '} {' + bot + '}', keyword: false };
    }

    // 이항계수 / 조합
    if (name === 'binom' || name === 'dbinom' || name === 'tbinom') {
      var top = readArg(tokens, pos);
      var bot = readArg(tokens, pos);
      return { text: '{' + top + '} CHOOSE {' + bot + '}', keyword: false };
    }

    // 테두리 박스
    if (name === 'boxed') {
      var arg = readArg(tokens, pos);
      return { text: '{BOX{' + arg + '}}', keyword: false };
    }

    // 제곱근 / n제곱근
    if (name === 'sqrt') {
      skipSpaces(tokens, pos);
      var nth = null;
      var c = peek(tokens, pos);
      if (c && c.type === 'char' && c.value === '[') {
        pos.i++; // [
        nth = parseSeq(tokens, pos, function (tk) {
          return tk.type === 'char' && tk.value === ']';
        });
        var close = peek(tokens, pos);
        if (close && close.type === 'char' && close.value === ']') pos.i++;
      }
      var rad = readArg(tokens, pos);
      if (nth) return { text: '^{' + nth + '} sqrt {' + rad + '}', keyword: false };
      return { text: 'sqrt {' + rad + '}', keyword: false };
    }

    // 큰 괄호 — 정책: LEFT( ... RIGHT) (한글 명세 권장, CONVERSION_RULES.md 4절)
    if (name === 'left') return { text: 'LEFT' + leftRightDelim(tokens, pos), keyword: false };
    if (name === 'right') return { text: 'RIGHT' + leftRightDelim(tokens, pos), keyword: false };
    if (name === 'bigl' || name === 'bigr' || name === 'Bigl' || name === 'Bigr' ||
        name === 'biggl' || name === 'biggr' || name === 'Biggl' || name === 'Biggr' ||
        name === 'big' || name === 'Big' || name === 'bigg' || name === 'Bigg' ||
        name === 'bigm' || name === 'Bigm' || name === 'biggm' || name === 'Biggm') {
      return { text: readDelim(tokens, pos), keyword: false };
    }
    // 단독 세로줄: 절댓값·노름 기호(뒤따르는 글자와 붙지 않게 keyword 처리)
    if (name === 'vert' || name === 'lvert' || name === 'rvert' || name === 'mid') {
      return { text: '|', keyword: false };
    }
    if (name === 'Vert' || name === 'lVert' || name === 'rVert') {
      return { text: 'VERT', keyword: false };
    }
    // 한글 수식에는 수식 스타일 명령이 없다 — 글자째 노출되지 않게 버린다.
    if (name === 'displaystyle' || name === 'textstyle' ||
        name === 'scriptstyle' || name === 'scriptscriptstyle') return null;

    // 환경 (행렬, cases 등)
    if (name === 'begin') return parseEnvironment(tokens, pos);
    if (name === 'end') { readRawName(tokens, pos); return null; }

    // 글자 장식
    if (ACCENTS.hasOwnProperty(name)) {
      var arg = readArg(tokens, pos);
      return { text: ACCENTS[name] + ' {' + arg + '}', keyword: false };
    }

    // 로만/볼드/기타 폰트
    if (name === 'mathrm' || name === 'text' || name === 'textrm' || name === 'operatorname') {
      if (name === 'operatorname' && peek(tokens, pos) && peek(tokens, pos).value === '*') pos.i++;
      var mathFont = name === 'mathrm' || name === 'operatorname';
      var rawT = tryReadRawText(tokens, pos, mathFont);
      // \mathrm{s i n}(OCR 출력) → 공백이 빠져 'sin' — 함수 이름이면 함수로
      if (mathFont && rawT !== null && FUNCTIONS.has(rawT)) return { text: rawT, keyword: true };
      if (rawT !== null) return { text: '"' + rawT + '"', keyword: true };
      return { text: readArg(tokens, pos), keyword: true };
    }
    if (name === 'mathbf' || name === 'boldsymbol' || name === 'bold' || name === 'textbf' || name === 'bm') {
      return { text: 'bold ' + readArg(tokens, pos), keyword: true };
    }
    // 캘리그래픽/이중선체(blackboard)/필기체/세리프 등 — 한글 수식엔 전용 글꼴이
    // 없으므로(rm/it/bold/scale만 지원) 글꼴 장식은 버리고 글자(인자)만 남긴다.
    // 이렇게 하지 않으면 mathcal/mathbb 등 키워드가 그대로 노출돼 한글에서 깨진다.
    if (name === 'mathcal' || name === 'mathbb' || name === 'mathscr' ||
        name === 'mathfrak' || name === 'mathsf' || name === 'mathtt' ||
        name === 'mathit' || name === 'mathnormal') {
      return { text: readArg(tokens, pos), keyword: true };
    }

    // 구식 선언형 폰트 명령 (\rm, \bf, \it 등) — 인자 없는 토글이므로 무시
    if (name === 'rm' || name === 'bf' || name === 'it' || name === 'sf' ||
        name === 'tt' || name === 'sl' || name === 'sc') return null;

    // Ignore structural formatting commands in HWP
    if (name === 'hline' || name === 'vline') return null;

    if (name === 'not') {
      skipSpaces(tokens, pos);
      var nx = peek(tokens, pos);
      var neg = nx && (nx.type === 'char' && nx.value === '=' ? 'neq' :
        nx.type === 'cmd' && { 'in': 'notin', equiv: '≢', subset: '⊄', mid: '∤' }[nx.value]);
      if (neg) { pos.i++; return { text: neg, keyword: true }; }
      return { text: 'not', keyword: true };
    }
    if (name === 'over') return { text: 'over', keyword: true };
    if (name === 'atop') return { text: 'atop', keyword: true };

    // 화학 평형 화살표 (rightleftharpoons 등) — EXARROW 템플릿(빈 위/아래 인자) 사용
    if (name === 'rightleftharpoons' || name === 'leftrightharpoons') {
      return { text: 'REL EXARROW {} {}', keyword: false };
    }

    // 함수 / 그리스 / 기호
    if (FUNCTIONS.has(name)) return { text: name, keyword: true };
    if (GREEK.has(name)) return { text: name, keyword: true };
    if (SYMBOLS.hasOwnProperty(name)) return { text: SYMBOLS[name], keyword: true };

    // 미확인 명령: 이름을 보존 (임의로 버리지 않음)
    return { text: name, keyword: true, unknown: true };
  }

  function parseEnvironment(tokens, pos) {
    var env = readRawName(tokens, pos).replace(/\*$/, ''); // 환경 이름 (pmatrix* 등의 * 제거)
    // 열 정렬 스펙 {ccc}·열 쌍 수 {2} 소비
    if (env === 'array' || env === 'alignat' || env === 'alignedat') readArg(tokens, pos);
    var content = parseSeq(tokens, pos, function (t) {
      return t.type === 'cmd' && t.value === 'end';
    });
    // \end{...} 소비
    var e = peek(tokens, pos);
    if (e && e.type === 'cmd' && e.value === 'end') { pos.i++; readRawName(tokens, pos); }

    // HWP matrix doesn't support | or lines, so we clean them
    // (행렬·array 에만 적용 — aligned 안의 절댓값·LEFT|..RIGHT| 는 지우면 안 된다)
    if (MATRIX_ENV.hasOwnProperty(env) || env === 'array') content = content.replace(/\|/g, '');
    content = content.trim();

    if (MATRIX_ENV.hasOwnProperty(env) || env === 'array') {
      var mType = MATRIX_ENV[env] || 'matrix';
      var mtx = mType + '{ ' + content + ' }';
      // 한글에는 중괄호·이중 세로줄 행렬이 없어 LEFT/RIGHT 로 감싼다
      if (env === 'Bmatrix') mtx = 'LEFT{ ' + mtx + ' RIGHT}';
      if (env === 'Vmatrix') mtx = 'LEFT VERT ' + mtx + ' RIGHT VERT';
      return { text: mtx, keyword: false };
    }
    if (env === 'cases' || env === 'dcases') {
      return { text: 'cases{ ' + content + ' }', keyword: false };
    }
    // 정렬 환경(& 정렬점·\\ 줄바꿈)은 eqalign{ } 으로 감싼다. 한글은 맨몸 `&`·`#`를
    // 특히 BOX 안에서 처리하지 못해 첫 줄 뒤를 버리고 빈 네모를 만든다 (실측 2026-11-25).
    if (/^(align|aligned|alignat|alignedat|split|eqnarray|flalign)$/.test(env) && /[&#]/.test(content)) {
      return { text: 'eqalign{ ' + content + ' }', keyword: false };
    }
    // equation / gather 등은 내용만
    return { text: content, keyword: false };
  }

  // ── 진입점 ─────────────────────────────────────────────────────

  function stripDelimiters(s) {
    s = s.trim();
    // 전역적으로 모든 구분자 제거 (텍스트 중간에 섞인 경우 대응)
    s = s.replace(/(\\*)\$/g, function (m, bs) { return bs.length % 2 ? m : bs; });
    // \[ \] \( \) 는 앞의 백슬래시가 짝수 개일 때만 구분자다.
    // `\\[8pt]`(줄바꿈 + 행간)의 `\[` 를 구분자로 오인해 지우면 `8pt]` 가 샌다.
    s = s.replace(/(\\*)\\([\[\]()]) ?/g, function (m, bs) {
      return bs.length % 2 ? m : bs;
    });
    return s.trim();
  }

  // AI 챗봇이 렌더링한 수식(예: ChatGPT 의 수식 박스)을 평문으로 복사하면
  // 위첨자의 별표(*)가 떨어져 나가는 흔한 사고가 있다. `N^*(t)` 가 `N^(t)` 로
  // 들어오면 잃어버린 별표를 복원해 `N^{*}(t)` 로 해석한다. 같은 사고가
  // `$N^*$`, `$N^*_0$`, `$N^*(t + \tau)$` 처럼 다른 위치에서도 발생하므로
  // 여러 패턴을 함께 복원한다 (HWPX 파일에 그대로 저장된 경우 자주 관측됨).
  //
  // 무차별 적용은 위험하다. `e^(x+y)`, `2^(10)`, `f^(n)(x)` 같은 비형식 표기는
  // 정당한 `^(...)` 다. 그래서 다음 두 정책을 분리한다:
  //   - `^$` (수식 종료 직전), `^_` (빈 위첨자 + 아래첨자) 는 LaTeX 문법상
  //     의미가 없으므로 항상 복원한다.
  //   - `^(...)` 의 복원은 (a) 괄호 안이 영문자 1~2글자거나, (b) 직전이 단일
  //     대문자 변수일 때만 적용한다. 대문자 변수( N , M , X 등 )가 `^*` 와
  //     함께 쓰이는 관용은 최적화/통계 표기에서 압도적이라 위양성이 적다.
  // 한계: `f^(n)(x)` 처럼 1자 변수가 미분 인덱스로 쓰인 경우는 별표 손실과
  // 구분이 불가능하므로 함께 잡힌다.
  function recoverLostStarSuperscript(s) {
    s = s.replace(/\^_/g, '^{*}_');
    s = s.replace(/\^(\s*)$/g, '^{*}$1');
    s = s.replace(/\^\(([a-zA-Z]{1,2})\)/g, '^{*}($1)');
    s = s.replace(/([A-Z])\^\(([^()]+)\)/g, function (match, base, inner) {
      if (/^[a-zA-Z]{1,2}$/.test(inner)) return match;
      return base + '^{*}(' + inner + ')';
    });
    return s;
  }

  function cleanup(s) {
    s = s.replace(/[ \t]+/g, ' ').trim();
    // 일반 괄호 `( ... )` 안의 양 끝 공백 제거. 예: `N ^{*} ( t )` → `N ^{*} (t)`.
    // 한컴 수식 편집기에서 `(t)` 가 자연스럽고 `( t )` 는 의도와 다르게 보일 수 있다.
    // `LEFT(` / `RIGHT)` 같은 키워드는 보존해야 하므로, 알파벳 대문자 뒤의 `(` 와
    // 그 짝인 `)` 는 건드리지 않는다.
    s = s.replace(/([^A-Z])\( +/g, '$1(');
    s = s.replace(/^\( +/, '(');
    s = s.replace(/ +\)/g, ')');
    return s;
  }

  // 수식 번호 \tag{..}, \tag*{..}는 한글 수식에 없으므로 번호째 제거한다.
  function stripTags(s) {
    var re = /\\tag\*?\s*\{/g, m;
    while ((m = re.exec(s))) {
      var depth = 1, j = re.lastIndex;
      while (j < s.length && depth > 0) {
        if (s[j] === '\\') j++;
        else if (s[j] === '{') depth++;
        else if (s[j] === '}') depth--;
        j++;
      }
      if (depth > 0) break;
      s = s.slice(0, m.index) + s.slice(j);
      re.lastIndex = m.index;
    }
    return s;
  }

  function convert(latex) {
    if (!latex || !latex.trim()) return '';
    var body = stripTags(stripDelimiters(latex));
    body = recoverLostStarSuperscript(body);
    var tokens = tokenize(body);
    var pos = { i: 0 };
    var out = parseSeq(tokens, pos, null);
    return cleanup(out);
  }

  // ── 수식 OCR 출력 정리 ─────────────────────────────────────────
  // 이미지 인식 모델(FormulaNet)은 UniMER 학습 라벨 규약대로 `a _ { n } ~ { = } ~ 1`
  // 처럼 토큰을 공백으로 띄우고, 화면상의 간격을 `~`·`\!`로, 행렬·cases를
  // `\left ( \begin{array}`로 적는다. 사람이 읽고 고치기 쉬운 표준 LaTeX로 바꾼다.

  var OCR_ALIAS = {
    '\\infin': '\\infty', '\\empty': '\\emptyset', '\\cfrac': '\\frac',
    '\\rarr': '\\rightarrow', '\\larr': '\\leftarrow', '\\lrarr': '\\leftrightarrow', '\\harr': '\\leftrightarrow',
    '\\Rarr': '\\Rightarrow', '\\Larr': '\\Leftarrow', '\\Lrarr': '\\Leftrightarrow', '\\Harr': '\\Leftrightarrow',
    '\\rArr': '\\Rightarrow', '\\lArr': '\\Leftarrow', '\\lrArr': '\\Leftrightarrow', '\\hArr': '\\Leftrightarrow',
    '\\uarr': '\\uparrow', '\\darr': '\\downarrow'
  };
  // 혼자 {}에 싸이면 간격이 사라지는 연산·관계 기호 (`{ = }` → `=`)
  var OCR_BARE_OPS = new Set(['=', '+', '-', '<', '>', ',', '\\sim', '\\neq', '\\leq', '\\geq', '\\approx',
    '\\equiv', '\\cdot', '\\times', '\\pm', '\\mp', '\\to', '\\rightarrow', '\\in', '\\subset', '\\cup', '\\cap']);
  // `{ \frac … }`처럼 통째로 감싼 그룹을 벗겨도 되는 구조 명령
  var OCR_UNIT_CMDS = new Set(['\\frac', '\\dfrac', '\\tfrac', '\\sqrt', '\\binom', '\\sum', '\\prod', '\\int',
    '\\iint', '\\oint', '\\lim', '\\bigcup', '\\bigcap', '\\bar', '\\hat', '\\tilde', '\\vec', '\\dot', '\\ddot',
    '\\overline', '\\mathrm', '\\operatorname']);
  var OCR_TEXT_CMDS = new Set(['\\text', '\\mbox', '\\textrm', '\\textit', '\\textbf']);
  var OCR_MATRIX = { '(|)': 'pmatrix', '[|]': 'bmatrix', '|||': 'vmatrix', '\\||\\|': 'Vmatrix', '\\{|\\}': 'Bmatrix' };

  function ocrParse(toks, pos) {
    var out = [];
    while (pos.i < toks.length) {
      var t = toks[pos.i++];
      if (t === '{') out.push({ g: ocrParse(toks, pos) });
      else if (t === '}') return out;
      else out.push(t);
    }
    return out;
  }

  function isGroup(x) { return x !== null && typeof x === 'object'; }

  // 그룹 안에서 &·\\ 기준으로 칸을 나눴을 때 칸이 { … } 하나뿐이면 벗긴다
  function unwrapCells(items) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var x = items[i];
      var cellStart = i === 0 || items[i - 1] === '&' || items[i - 1] === '\\\\';
      var cellEnd = i === items.length - 1 || items[i + 1] === '&' || items[i + 1] === '\\\\';
      if (isGroup(x) && cellStart && cellEnd) out.push.apply(out, x.g);
      else out.push(x);
    }
    return out;
  }

  // 구조 명령 하나(인자·[]옵션·첨자 포함)로만 이뤄졌는지
  function isUnit(items) {
    if (!items.length || typeof items[0] !== 'string' || !OCR_UNIT_CMDS.has(items[0])) return false;
    var inOpt = false;
    for (var i = 1; i < items.length; i++) {
      var x = items[i];
      if (x === '[') inOpt = true;
      else if (x === ']') inOpt = false;
      else if (!inOpt && !isGroup(x) && x !== '_' && x !== '^' && x !== '*' &&
               items[i - 1] !== '_' && items[i - 1] !== '^') return false;
    }
    return true;
  }

  var OCR_ARITY = { '\\frac': 2, '\\dfrac': 2, '\\tfrac': 2, '\\binom': 2, '\\sqrt': 1, '\\bar': 1, '\\hat': 1,
    '\\tilde': 1, '\\vec': 1, '\\dot': 1, '\\ddot': 1, '\\overline': 1, '\\mathrm': 1, '\\mathbf': 1,
    '\\boldsymbol': 1, '\\operatorname': 1, '\\text': 1, '\\mbox': 1 };

  var OCR_ARG_CMDS = /^\\(operatorname\*?|stackrel|overset|underset|x[a-zA-Z]*arrow|math[a-z]+|text[a-z]*|wide[a-z]+|over[a-z]+|under[a-z]+|color|textcolor|cancel|boxed|phantom|pmod|begin|end)$/;

  // 그룹을 벗겨도 앞 명령의 인자가 바뀌지 않는 자리인지 (`=`, `(`, 글자, 끝난 첨자·분수 뒤 등)
  function isFreeSlot(res) {
    var n = res.length;
    if (!n) return true;
    var prev = res[n - 1];
    if (isGroup(prev)) {
      var k = 0;
      while (k < n && isGroup(res[n - 1 - k])) k++;
      var head = res[n - 1 - k];
      if (k === 1 && (head === '_' || head === '^')) return true;
      if (head === ']') { // \sqrt[3]{x}
        var lb = res.lastIndexOf('[', n - 1 - k);
        return k === 1 && lb > 0 && res[lb - 1] === '\\sqrt';
      }
      return OCR_ARITY[head] === k;
    }
    if (prev === '_' || prev === '^' || prev === ']' || prev === '\\left' || prev === '\\right') return false;
    if (/^\\begin\{/.test(prev)) return false;
    return !OCR_ARITY.hasOwnProperty(prev) && !OCR_ARG_CMDS.test(prev);
  }

  function ocrTransform(items, inText) {
    var out = [];
    var i, x;
    for (i = 0; i < items.length; i++) {
      x = items[i];
      if (isGroup(x)) {
        var textArg = !inText && out.length && OCR_TEXT_CMDS.has(out[out.length - 1]);
        out.push({ g: ocrTransform(x.g, inText || textArg) });
        continue;
      }
      if (x === '\\!') continue;
      if (x === '~') {
        // 글 상자(\text{…}) 앞뒤 띄어쓰기만 살린다 — 나머지는 화면 간격 잡음
        var afterText = out.length > 1 && isGroup(out[out.length - 1]) && OCR_TEXT_CMDS.has(out[out.length - 2]);
        if (inText) out.push(' ');
        else if (afterText || OCR_TEXT_CMDS.has(items[i + 1])) out.push('~');
        continue;
      }
      // 같은 토큰이 끝없이 반복되는 생성 폭주 (`\int \int \int …`)는 하나로
      var run = i;
      while (run + 1 < items.length && items[run + 1] === x) run++;
      if (run - i >= 7) { out.push(x); i = run; continue; }
      out.push(OCR_ALIAS.hasOwnProperty(x) ? OCR_ALIAS[x] : x);
    }

    // \mathrm{s i n}·\operatorname*{l i m} → \sin·\lim (글자만 있을 때)
    for (i = 0; i < out.length - 1; i++) {
      x = out[i];
      var star = out[i + 1] === '*' && x === '\\operatorname';
      var arg = out[i + (star ? 2 : 1)];
      if ((x === '\\mathrm' || x === '\\operatorname' || x === '\\operatorname*') && isGroup(arg) &&
          arg.g.length && arg.g.every(function (c) { return typeof c === 'string' && /^[a-zA-Z]$/.test(c); })) {
        var nm = arg.g.join('');
        if (FUNCTIONS.has(nm) || nm === 'sup' || nm === 'inf') out.splice(i, star ? 3 : 2, '\\' + nm);
        else arg.g = [nm];
      }
    }

    // \begin{array}{r}{한 줄}\end{array} → 한 줄 (라벨 잡음으로 생긴 감싸기)
    for (i = 0; i < out.length; i++) {
      if (out[i] !== '\\begin{array}') continue;
      var end = out.indexOf('\\end{array}', i);
      if (end < 0 || !isGroup(out[i + 1])) continue;
      var body = out.slice(i + 2, end);
      if (body.indexOf('&') >= 0 || body.indexOf('\\\\') >= 0) continue;
      if (body.length === 1 && isGroup(body[0])) body = body[0].g;
      out.splice.apply(out, [i, end - i + 1].concat(body));
    }

    // \left ( \begin{array} … \end{array} \right ) → pmatrix, \left \{ … \right. → cases
    for (i = 0; i < out.length; i++) {
      if (out[i] !== '\\left' || out[i + 2] !== '\\begin{array}' || !isGroup(out[i + 3])) continue;
      var spec = out[i + 3].g.join('');
      var e = out.indexOf('\\end{array}', i);
      if (e < 0 || /\|/.test(spec)) continue;
      var open = out[i + 1], close, len;
      if (out[e + 1] === '\\right.') { close = '.'; len = e + 2 - i; }
      else if (out[e + 1] === '\\right') { close = out[e + 2]; len = e + 3 - i; }
      else continue;
      var env = open === '\\{' && close === '.' ? 'cases' : OCR_MATRIX[open + '|' + close];
      if (!env) continue;
      out.splice.apply(out, [i, len, '\\begin{' + env + '}'].concat(unwrapCells(out.slice(i + 4, e)), ['\\end{' + env + '}']));
    }

    // 감싸기 벗기기: `{ = }` → `=`, `= { \frac{a}{b} }` → `= \frac{a}{b}`
    var res = [];
    for (i = 0; i < out.length; i++) {
      x = out[i];
      if (isGroup(x) && !inText) {
        var op = x.g.length === 1 && OCR_BARE_OPS.has(x.g[0]);
        var fn = x.g.length === 1 && /^\\[a-zA-Z]+$/.test(x.g[0]) && FUNCTIONS.has(x.g[0].slice(1));
        if ((op || fn || isUnit(x.g)) && isFreeSlot(res)) { res.push.apply(res, x.g); continue; }
      }
      res.push(x);
    }
    return res;
  }

  // 토큰을 붙여 쓴다. 명령 이름 뒤에 글자가 오면 공백 하나 (`\pi r`).
  function ocrSerialize(items) {
    var s = '';
    for (var i = 0; i < items.length; i++) {
      var piece = isGroup(items[i]) ? '{' + ocrSerialize(items[i].g) + '}' : items[i];
      if (/\\[a-zA-Z]+$/.test(s) && /^[a-zA-Z]/.test(piece)) s += ' ';
      s += piece;
      // `\\c` 처럼 줄바꿈 뒤에 글자를 바로 붙이면 MathJax가 못 읽는다
      if (piece === '\\\\' && i < items.length - 1) s += ' ';
    }
    return s;
  }

  function cleanOcr(latex) {
    // 토큰은 대개 공백으로 나뉘지만 `},`처럼 붙어 나오기도 하므로 중괄호를 따로 떼어 낸다
    var toks = (latex || '').match(/\\(begin|end)\{[a-zA-Z*]*\}|\\[a-zA-Z]+\*?|\\[^a-zA-Z\s]|[{}_^&\[\]]|[^{}_^&\[\]\\\s]+/g) || [];
    if (!toks.length) return '';
    return ocrSerialize(ocrTransform(ocrParse(toks, { i: 0 }), false)).replace(/ {2,}/g, ' ').trim();
  }

  var api = { convert: convert, cleanOcr: cleanOcr };

  // $$ 같은 구분자 없이 붙여 넣은 LaTeX에 평범한 글이 섞였는지 본다.
  // 수식뿐이면 구분자가 없어도 그대로 변환하면 되므로 알릴 것이 없다.
  function hasMixedProse(text) {
    var s = String(text || '');
    if (/\$|\\\(|\\\[/.test(s)) return false;
    var prev;
    do { prev = s; s = s.replace(/\{[^{}]*\}/g, ' '); } while (s !== prev); // 인자(\text{…} 등) 제외
    s = s.replace(/\\[a-zA-Z]+/g, ' | ');                                   // 명령 이름 제외
    s = s.replace(/[가-힣][가-힣 ]*(?==)|=[ ]*[가-힣][가-힣 ]*(?=$|\n)/g, ' '); // 속력 = …, … = 전체 넓이
    if ((s.match(/[가-힣]{2,}/g) || []).length >= 2) return true;
    return (s.match(/[A-Za-z]{2,}(?:[ ,]+[A-Za-z]{2,}){2,}/g) || [])
      .some(function (run) { return /[A-Za-z]{4}/.test(run); });
  }
  api.hasMixedProse = hasMixedProse;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.LatexToHwp = api;
})(typeof window !== 'undefined' ? window : globalThis);
