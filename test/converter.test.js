'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { convert, cleanOcr } = require('../src/converter.js');

// 골든 케이스 (CLAUDE.md / CONVERSION_RULES.md의 기준 예시)
// HWP에서 공백은 표시되지 않고 항 구분 용도이므로, 출력은 사용자 원본 골든과
// "표시상 동일"하다. 여기서는 변환기의 정규화된 출력을 스냅샷으로 고정한다.
test('골든 예시 변환', () => {
  const input =
    '$$\\lambda(t) = \\lambda_0 + A_1 \\sin\\left(\\frac{2\\pi}{24}(t - \\phi_1)\\right) + A_2 \\sin\\left(\\frac{2\\pi}{12}(t - \\phi_2)\\right)$$';
  const expected =
    'lambda (t) `=` lambda _{0} `+` A _{1} sin LEFT( {2 pi} over {24} (t `-` phi _{1}) RIGHT) `+` A _{2} sin LEFT( {2 pi} over {12} (t `-` phi _{2}) RIGHT)';
  assert.strictEqual(convert(input), expected);
});

test('분수: \\frac{a}{b} → {a} over {b}', () => {
  assert.strictEqual(convert('\\frac{a}{b}'), '{a} over {b}');
  assert.strictEqual(convert('\\frac{2\\pi}{24}'), '{2 pi} over {24}');
});

test('첨자: 단일/그룹, 여러 자리 숫자는 묶음', () => {
  assert.strictEqual(convert('x^2'), 'x ^{2}');
  assert.strictEqual(convert('y_{ij}'), 'y _{i j}');
  assert.strictEqual(convert('x_{12}^{34}'), 'x _{12} ^{34}');
});

test('제곱근 / n제곱근', () => {
  assert.strictEqual(convert('\\sqrt{2}'), 'sqrt {2}');
  assert.strictEqual(convert('\\sqrt[3]{x+1}'), '^{3} sqrt {x `+` 1}');
});

test('합/적분/극한', () => {
  assert.strictEqual(convert('\\sum_{i=1}^{n}'), 'sum _{i `=` 1} ^{n}');
  assert.strictEqual(convert('\\int_0^1'), 'int _{0} ^{1}');
  assert.strictEqual(convert('\\lim_{x \\to 0}'), 'lim _{x rarrow 0}');
});

test('그리스 문자는 이름 그대로 (대소문자 유지)', () => {
  assert.strictEqual(convert('\\alpha'), 'alpha');
  assert.strictEqual(convert('\\Omega'), 'Omega');
  assert.strictEqual(convert('\\varphi'), 'varphi');
});

test('연산/집합 기호 매핑', () => {
  assert.strictEqual(convert('A \\cup B'), 'A union B');
  assert.strictEqual(convert('A \\cap B'), 'A inter B');
  assert.strictEqual(convert('a \\leq b'), 'a leq b');
  assert.strictEqual(convert('\\infty'), 'inf');
});

test('이항 연산자는 좁은 공백(`)으로 감쌈', () => {
  assert.strictEqual(convert('a - b'), 'a `-` b');
  assert.strictEqual(convert('a + b = c'), 'a `+` b `=` c');
});

test('행렬 / cases 환경', () => {
  assert.strictEqual(
    convert('\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'),
    'pmatrix{ a & b # c & d }'
  );
  assert.strictEqual(
    convert('\\begin{bmatrix} 1 & 2 \\end{bmatrix}'),
    'bmatrix{ 1 & 2 }'
  );
});

test('함수는 그대로, \\left \\right는 LEFT(/RIGHT)로', () => {
  assert.strictEqual(convert('\\sin x'), 'sin x');
  assert.strictEqual(convert('\\left( x \\right)'), 'LEFT( x RIGHT)');
  assert.strictEqual(convert('\\left[ x \\right]'), 'LEFT[ x RIGHT]');
  // \left. 는 빈 구분자(.)를 보존, \right| 의 vert는 키워드와 공백으로 분리한다.
  // (표시상 사용자 골든 'LEFT. {df} over {dx} RIGHT | _{x=a}' 와 동일)
  assert.strictEqual(
    convert('\\left. \\frac{df}{dx} \\right|_{x=a}'),
    'LEFT. {d f} over {d x} RIGHT | _{x `=` a}'
  );
});

test('수식 구분자($$, $, \\[ \\])는 제거', () => {
  assert.strictEqual(convert('$x+1$'), 'x `+` 1');
  assert.strictEqual(convert('$$x+1$$'), 'x `+` 1');
  assert.strictEqual(convert('\\[x+1\\]'), 'x `+` 1');
});

test('빈 입력은 빈 문자열', () => {
  assert.strictEqual(convert(''), '');
  assert.strictEqual(convert('   '), '');
});

test('substack 지원 (matrix로 변환)', () => {
  assert.strictEqual(
    convert('\\sum_{\\substack{i=1\\\\j=2}}^n'),
    'sum _{matrix{i `=` 1 # j `=` 2}} ^{n}'
  );
});

test('overset / underset 지원', () => {
  // 특정 매핑: \overset{!}{=} -> !=
  assert.strictEqual(convert('\\overset{!}{=}'), '!=');
  // 일반 overset
  assert.strictEqual(convert('\\overset{a}{b}'), 'REL b {a} {}');
  // underset + lim
  assert.strictEqual(convert('\\underset{x \\to 0}{\\lim}'), 'lim _{x rarrow 0}');
  // 일반 underset
  assert.strictEqual(convert('\\underset{a}{b}'), 'REL b {} {a}');
});

test('underbrace / overbrace (라벨을 앞, 본문을 뒤로)', () => {
  // 표시상 사용자 골든 'UNDERBRACE {`=`r ^{2}} {x ^{2} `+`y ^{2} `+`z ^{2}}' 와 동일
  assert.strictEqual(
    convert('\\underbrace{x^2 + y^2 + z^2}_{= r^2}'),
    'UNDERBRACE {`=` r ^{2}} {x ^{2} `+` y ^{2} `+` z ^{2}}'
  );
  assert.strictEqual(convert('\\overbrace{a+b}^{n}'), 'OVERBRACE {n} {a `+` b}');
});

test('AI 전용 오타/패턴 대응', () => {
  // \fras typo
  assert.strictEqual(convert('\\fras{1}{2}'), '{1} over {2}');
  // 텍스트 섞임 및 한글 지원
  assert.strictEqual(convert('안녕하세요 $$\\frac{1}{2}$$'), '"안녕하세요" {1} over {2}');
});

test('수식 글꼴 명령: 한글에 없는 글꼴은 글자만 남김 (mathbf만 bold)', () => {
  // 캘리그래픽/이중선체/필기체/세리프 → 글꼴 장식 버리고 글자만 (키워드 노출 금지)
  assert.strictEqual(convert('\\mathcal{D}'), 'D');
  assert.strictEqual(convert('\\mathbb{R}'), 'R');
  assert.strictEqual(convert('\\mathscr{L}'), 'L');
  assert.strictEqual(convert('\\mathfrak{g}'), 'g');
  // 첨자는 보존되어야 한다
  assert.strictEqual(convert('\\mathbb{R}^n'), 'R ^{n}');
  // mathbf 는 한글이 지원하므로 bold 유지
  assert.strictEqual(convert('\\mathbf{x}'), 'bold x');
  // 실제 사용 맥락 (Grok 보고 사례)
  assert.strictEqual(convert('f:\\mathcal{D}\\to\\mathbb{R}'), 'f : D rarrow R');
});

test('\\boxed → {BOX{...}} 변환', () => {
  assert.strictEqual(convert('\\boxed{x}'), '{BOX{x}}');
  assert.strictEqual(
    convert('$$\\boxed{; N^*(t) = \\frac{\\lambda(t)}{\\mu} + \\frac{1}{\\mu}\\sqrt{\\frac{p \\lambda(t) \\mu}{c}} ;}$$'),
    '{BOX{; N ^{*} (t) `=` {lambda (t)} over {mu} `+` {1} over {mu} sqrt {{p lambda (t) mu} over {c}} ;}}'
  );
});

test('손실된 위첨자 별표 복원: ^$, ^_, [A-Z]^(복잡한 본문)', () => {
  // 수식 종료 직전의 빈 위첨자 — 항상 별표 손실로 본다.
  assert.strictEqual(convert('$N^$'), 'N ^{*}');
  // 빈 위첨자 + 아래첨자 — 항상 별표 손실로 본다.
  assert.strictEqual(convert('$N^_0$'), 'N ^{*} _{0}');
  // 대문자 변수 + ^(복잡한 본문) — 별표 손실로 본다.
  assert.strictEqual(convert('$N^(t + \\tau)$'), 'N ^{*} (t `+` tau)');
  // 영문자 1~2자 ^(letter) 패턴은 기존대로 복원.
  assert.strictEqual(convert('$N^(t)$'), 'N ^{*} (t)');
  // 소문자 변수 + ^(복잡한 본문) 은 손대지 않는다 (e^(x+y) 같은 비형식 표기 보호).
  // 별표가 들어가지 않은 채 본문이 위첨자 그룹으로 해석되는 기존 동작 유지.
  assert.strictEqual(convert('$e^(x+y)$'), 'e ^{(} x `+` y)');
});

test('오류 케이스: n in N Rarr n geq 1 특수 띄어쓰기 및 대문자 매핑', () => {
  assert.strictEqual(
    convert('$$n \\in \\mathbb { N } \\Rarr n \\geq 1$$'),
    'n ` IN ` N RARROW n geq 1'
  );
});

// \xrightarrow[bot]{top} 의 [ 앞에 공백이 있으면 대괄호 인식이 깨져
// '[' 가 리터럴 텍스트로 새는 버그가 있었다. 공백 유무 모두 통과해야 한다.
test('xrightarrow: [bot] 앞 공백이 있어도 대괄호를 인식', () => {
  assert.strictEqual(
    convert('\\xrightarrow[MnO_2]{\\Delta}'),
    'REL rarrow {Delta} {M n O _{2}}'
  );
  assert.strictEqual(
    convert('\\xrightarrow [ MnO_2 ] { \\Delta }'),
    'REL rarrow {Delta} {M n O _{2}}'
  );
});

test('논리 함의·양화사: \\implies → RARROW, \\forall → FORALL (명세 표기)', () => {
  assert.strictEqual(convert('\\implies'), 'RARROW');
  assert.strictEqual(convert('x \\iff y'), 'x LRARROW y');
  assert.strictEqual(convert('\\forall x'), 'FORALL x');
});

test('\\text{ s.t. } 앞뒤 공백 유지, := 는 한 기호', () => {
  assert.strictEqual(convert('a \\text{ s.t. } b'), 'a " s.t. " b');
  assert.strictEqual(convert('N := \\max(a,b)'), 'N := max (a , b)');
});

test('\\\\[8pt] 행간 지정은 버리고 줄바꿈 # 만 남김', () => {
  assert.strictEqual(
    convert('\\[\\begin{aligned} a &= b \\\\[8pt] &= c \\end{aligned}\\]'),
    'eqalign{ a & `=` b # & `=` c }'
  );
  assert.strictEqual(convert('a \\\\ [a,b]'), 'a # [ a , b ]');
});

// 이미지 OCR(FormulaNet) 출력 정리 — UniMER 라벨 규약을 표준 LaTeX로
test('cleanOcr: 띄어 쓴 토큰·간격 잡음·감싼 기호 정리', () => {
  assert.strictEqual(cleanOcr('a _ { n } ~ { = } ~ a _ { 1 } r ^ { n ~ { - } ~ 1 }'), 'a_{n}=a_{1}r^{n-1}');
  assert.strictEqual(cleanOcr('a _ { n } \\! = \\! a _ { 1 }'), 'a_{n}=a_{1}');
  assert.strictEqual(cleanOcr('\\Delta ~ { = } ~ b ^ { ~ 2 } - 4 a c'), '\\Delta=b^{2}-4ac');
  assert.strictEqual(cleanOcr('\\frac { 2 \\pi } { 2 4 }'), '\\frac{2\\pi}{24}');
});

test('cleanOcr: 함수 이름·KaTeX 별칭', () => {
  assert.strictEqual(cleanOcr('\\operatorname* { l i m } _ { h \\rarr 0 } f'), '\\lim_{h\\rightarrow0}f');
  assert.strictEqual(cleanOcr('A _ { 1 } \\mathrm { s i n } t'), 'A_{1}\\sin t');
  assert.strictEqual(cleanOcr('2 a b { \\mathrm { c o s } } ~ C'), '2ab\\cos C');
  assert.strictEqual(cleanOcr('\\int _ { - \\infin } ^ { \\infin } f = \\empty'), '\\int_{-\\infty}^{\\infty}f=\\emptyset');
  assert.strictEqual(cleanOcr('\\mathrm { d } x'), '\\mathrm{d}x');
});

test('cleanOcr: 행렬·cases·한 줄 array 감싸기', () => {
  assert.strictEqual(cleanOcr('A = \\left ( \\begin{array} { c c } { a } & { b } \\\\ { c } & { d } \\end{array} \\right )'),
    'A=\\begin{pmatrix}a&b\\\\ c&d\\end{pmatrix}');
  assert.strictEqual(cleanOcr('f ( x ) = \\left \\{ \\begin{array} { l l } { x } & { x \\geq 0 } \\\\ { - x } & { x < 0 } \\end{array} \\right.'),
    'f(x)=\\begin{cases}x&x\\geq0\\\\ -x&x<0\\end{cases}');
  assert.strictEqual(cleanOcr('\\begin{array} { r } { F = m a } \\end{array}'), 'F=ma');
  // 세로줄 있는 첨가행렬은 array 유지
  assert.strictEqual(cleanOcr('\\left [ \\begin{array} { c | c } { 1 } & { 2 } \\end{array} \\right ]'),
    '\\left[\\begin{array}{c|c}{1}&{2}\\end{array}\\right]');
});

test('cleanOcr: 인자 자리의 그룹은 벗기지 않는다', () => {
  assert.strictEqual(cleanOcr('S = { \\frac { n } { 2 } }'), 'S=\\frac{n}{2}');
  assert.strictEqual(cleanOcr('\\frac { 1 } { n } { \\sum _ { i } } x'), '\\frac{1}{n}\\sum_{i}x');
  assert.strictEqual(cleanOcr('\\sqrt { { \\frac { 1 } { n } } }'), '\\sqrt{\\frac{1}{n}}');
  assert.strictEqual(cleanOcr('\\stackrel { ? } { = }'), '\\stackrel{?}{=}');
  assert.strictEqual(cleanOcr('\\text { i f } ~ x > 0'), '\\text{if}~x>0');
});

test('cleanOcr: 생성 폭주 반복 축약', () => {
  assert.strictEqual(cleanOcr('\\int ' + '\\! '.repeat(40) + 'x'), '\\int x');
  assert.strictEqual(cleanOcr('\\int '.repeat(12) + 'x'), '\\int x');
});

test('cleanOcr: 붙어 나온 토큰(`},`)도 중괄호 짝 유지', () => {
  assert.strictEqual(cleanOcr('x _ { 1 }, x _ { 2 }, \\dots, x _ { n }'), 'x_{1},x_{2},\\dots,x_{n}');
});

test('KaTeX 별칭·\\mathrm 글자 사이 공백', () => {
  assert.strictEqual(convert('\\infin'), 'inf');
  assert.strictEqual(convert('\\empty'), 'emptyset');
  assert.strictEqual(convert('a \\lrarr b'), 'a lrarrow b');
  assert.strictEqual(convert('f \\colon X'), 'f : X');
  assert.strictEqual(convert('\\mathrm{s i n} x'), 'sin x');
  assert.strictEqual(convert('\\operatorname*{lim}_{x}'), 'lim _{x}');
  assert.strictEqual(convert('\\mathrm{m\\,s}'), '"m s"');
});

// \tag{..}·\tag*{..} 수식 번호는 번호째 제거
test('\\tag 수식 번호 제거', () => {
  assert.strictEqual(convert('E=mc^2 \\tag{1}'), 'E `=` m c ^{2}');
  assert.strictEqual(convert('\\tag{OMEGA-999} a=b'), 'a `=` b');
  assert.strictEqual(convert('a=b \\tag*{(A_{1})} + c'), 'a `=` b `+` c');
});

// \displaystyle 류는 버리고, 단독 \lvert·\rvert·\big| 는 | 로 변환
test('\\displaystyle 제거·세로줄 명령 변환', () => {
  assert.strictEqual(convert('\\frac{\\displaystyle \\oint_{\\partial\\Omega} F}{\\displaystyle \\sqrt{x}}'),
    '{oint _{partial Omega} F} over {sqrt {x}}');
  assert.strictEqual(convert('\\lvert x\\rvert^2'), '| x | ^{2}');
  assert.strictEqual(convert('\\big| x \\big|'), '| x |');
  assert.strictEqual(convert('a \\mid b'), 'a | b');
});

test('aligned는 eqalign{ }으로 감싸고 BOX 안에서도 유지', () => {
  assert.strictEqual(convert('\\boxed{\\begin{aligned} Z &= 1 \\\\ &= 2\\end{aligned}}'),
    '{BOX{eqalign{ Z & `=` 1 # & `=` 2 }}}');
  assert.strictEqual(convert('\\begin{equation} a=b \\end{equation}'), 'a `=` b');
});

test('aligned 안의 세로줄(절댓값·RIGHT|)은 보존, 행렬 안은 제거', () => {
  assert.strictEqual(convert('\\begin{aligned} |x|^2 &= \\left.f\\right|_{0} \\end{aligned}'),
    'eqalign{ | x | ^{2} & `=` LEFT. f RIGHT | _{0} }');
  assert.ok(!/\|/.test(convert('\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}')));
});

// ── 2026-12 엔진 점검에서 찾은 경계 사례 ─────────────────────────
const cases = (title, list) => test(title, () => {
  for (const [input, expected] of list) assert.strictEqual(convert(input), expected, input);
});

cases('이스케이프 글자는 보이는 글자로 (\\{ 가 묶음 괄호가 되면 사라진다)', [
  ['\\{1, 2\\}', 'lbrace 1 , 2 rbrace'],
  ['$\\$100$', '"$" 100'],
  ['\\#A \\& B \\_', '"#" A "&" B "_"'],
  ['\\|x\\|', 'VERT x VERT'],
  ['\\text{a\\_b \\$5}', '"a_b $5"'],
]);

cases('바닥·천장·꺾쇠 괄호', [
  ['\\left\\lfloor x \\right\\rfloor', 'LEFT LFLOOR x RIGHT RFLOOR'],
  ['\\lceil y \\rceil', 'LCEIL y RCEIL'],
  ['\\langle u \\rangle', '< u >'],
]);

cases('Bmatrix·Vmatrix 는 바깥 괄호를 유지', [
  ['\\begin{Bmatrix} a \\end{Bmatrix}', 'LEFT{ matrix{ a } RIGHT}'],
  ['\\begin{Vmatrix} a \\end{Vmatrix}', 'LEFT VERT matrix{ a } RIGHT VERT'],
  ['\\begin{dcases} a \\\\ b \\end{dcases}', 'cases{ a # b }'],
  ['\\begin{pmatrix*} a \\end{pmatrix*}', 'pmatrix{ a }'],
  ['\\begin{alignedat}{2} x &= 1 \\end{alignedat}', 'eqalign{ x & `=` 1 }'],
]);

cases('한글에 없는 배치·간격 명령은 글자로 새지 않는다', [
  ['\\sum\\limits_{i} a', 'sum _{i} a'],
  ['E \\label{eq:1} \\nonumber', 'E'],
  ['a \\hspace{1em} \\phantom{x} b \\> c', 'a ~ b ~ c'],
  ['\\color{red}{x} \\textcolor{blue}{y} \\mathop{z} \\bm{w}', '{x} y z bold w'],
  ['x \\equiv 1 \\pmod{p}', 'x equiv 1 ~ (mod ~ p)'],
  ['a \\bmod b', 'a mod b'],
]);

cases('빠져 있던 기호', [
  ['a \\leqslant b \\geqslant c', 'a leq b geq c'],
  ['A \\setminus B', 'A ∖ B'],
  ['\\nexists x \\lesssim \\triangleq', '∄ x ≲ ≜'],
  ['\\bigoplus_i \\bigwedge', 'BIGOPLUS _{i} BIGWEDGE'],
  ['a \\not= b \\not\\in A', 'a neq b notin A'],
]);

cases('\\sup·\\inf 는 SUP(위첨자)·inf(무한대) 키워드와 겹치지 않게', [
  ['\\sup_x f', '{rm "sup"} _{x} f'],
  ['\\inf_x f', '{rm "inf"} _{x} f'],
  ['\\argmax_\\theta', '{rm "argmax"} _{theta}'],
]);

cases('underset·overset', [
  ['\\underset{x}{\\arg\\max}', 'arg max _{x}'],
  ['\\underset{x}{\\sup}', '{rm "sup"} _{x}'],
  ['\\overset{?}{=}', 'REL = {?} {}'],
]);

test('구분자 없는 LaTeX: 수식뿐이면 글 섞임이 아니다', () => {
  const { hasMixedProse } = require('../src/converter.js');
  [String.raw`x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}`,
   String.raw`\nabla \cdot \mathbf{u} = 0`,
   String.raw`속력 = \frac{거리}{시간}`,
   String.raw`전체 넓이 = \pi r^2`,
   String.raw`\begin{pmatrix} a & b \\ c & d \end{pmatrix}`,
   String.raw`P(\text{the first one is red}) = \frac{1}{2}`,
  ].forEach((v) => assert.equal(hasMixedProse(v), false, v));
  [String.raw`따라서 \frac{a}{b} 이다`,
   String.raw`여기서 속도는 \frac{dx}{dt} 로 정의된다`,
   String.raw`The solution is \frac{1}{2} for all cases`,
  ].forEach((v) => assert.equal(hasMixedProse(v), true, v));
});
