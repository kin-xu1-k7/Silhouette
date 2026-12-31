import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeHtmlEntities,
  escapeAttrValue,
  isValidGithubUsername,
  isValidLeetCodeUsername,
  isValidPinterestUsername,
  readResponseJsonWithLimit,
  readResponseTextWithLimit,
  safeHttpUrl,
  stripHtmlTags,
} from './security.ts';

test('safeHttpUrl allows valid public https urls matching allowlist', () => {
  assert.equal(
    safeHttpUrl('https://i.pinimg.com/736x/ab/cd/ef.jpg', ['i.pinimg.com']),
    'https://i.pinimg.com/736x/ab/cd/ef.jpg'
  );
  assert.equal(
    safeHttpUrl('https://avatars.githubusercontent.com/u/1', ['githubusercontent.com']),
    'https://avatars.githubusercontent.com/u/1'
  );
});

test('safeHttpUrl blocks javascript, data, credentials, private hosts, and disallowed domains', () => {
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(safeHttpUrl('https://user:pass@github.com/a'), null);
  assert.equal(safeHttpUrl('http://127.0.0.1:3000/api/health'), null);
  assert.equal(safeHttpUrl('http://localhost/admin'), null);
  assert.equal(safeHttpUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(safeHttpUrl('https://evil-github.com/repo', ['github.com']), null);
});

test('username validators accept expected handles and reject traversal or injection', () => {
  assert.equal(isValidGithubUsername('kin-xu1-k7'), true);
  assert.equal(isValidGithubUsername('-bad'), false);
  assert.equal(isValidGithubUsername('../etc'), false);
  assert.equal(isValidLeetCodeUsername('kinsu_u'), true);
  assert.equal(isValidLeetCodeUsername('bad/user'), false);
  assert.equal(isValidPinterestUsername('kinxuk'), true);
  assert.equal(isValidPinterestUsername('bad?x=1'), false);
});

test('decodeHtmlEntities and stripHtmlTags handle CDATA, numeric entities, and markup', () => {
  const raw = '<![CDATA[<p>Hello &amp; &#39;World&#39; &#x21;</p>]]>';
  assert.equal(stripHtmlTags(raw), "Hello & 'World' !");
  assert.equal(decodeHtmlEntities('a &lt; b &gt; c'), 'a < b > c');
  assert.equal(escapeAttrValue('https://x.com/?a="1"&b=<2>'), 'https://x.com/?a=&quot;1&quot;&amp;b=&lt;2&gt;');
});

test('readResponseTextWithLimit enforces streaming cap and supports truncation', async () => {
  const big = new Response('a'.repeat(500));
  await assert.rejects(
    () => readResponseTextWithLimit(big, 100),
    /exceeded size limit/
  );

  const trunc = new Response('abcdefghij');
  assert.equal(await readResponseTextWithLimit(trunc, 4, { truncate: true }), 'abcd');

  const jsonRes = new Response(JSON.stringify({ ok: true }));
  assert.deepEqual(await readResponseJsonWithLimit(jsonRes, 100), { ok: true });
});
