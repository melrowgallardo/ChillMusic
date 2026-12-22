// Run against the isolated emulator only, never a live Firebase project.
import assert from 'node:assert/strict';
const url = 'http://127.0.0.1:8787/v1/projects/demo-chillmusic/databases/(default)/documents/';
const path = 'app_config/android';
const payload = JSON.stringify({ fields: { updateEnabled: {booleanValue: true} } });
const admin = { Authorization: 'Bearer owner' };
const segment = v => Buffer.from(JSON.stringify(v)).toString('base64url');
const user = { Authorization: 'Bearer ' + segment({alg:'none', typ:'JWT'}) + '.' +
  segment({sub:'test-user', user_id:'test-user', aud:'demo-chillmusic', iss:'https://securetoken.google.com/demo-chillmusic', iat:Math.floor(Date.now()/1000), exp:Math.floor(Date.now()/1000)+600, firebase:{sign_in_provider:'password'}}) + '.' };
async function check(method, doc, headers, expected) {
  const r = await fetch(url + doc, {method, headers: {'Content-Type':'application/json', ...headers},
    body:method==='PATCH' ? payload : undefined});
  assert.equal(r.status,expected,method + ' ' + doc + ': ' + await r.text());
}
await check('PATCH', path, admin, 200);
for (const headers of [{},user]) {
  await check('GET',path,headers,200);
  await check('GET','app_config',headers,403);
  await check('GET','app_config/other',headers,403);
  await check('PATCH',path,headers,403);
  await check('DELETE',path,headers,403);
}
await check('DELETE',path,admin,200);
for (const headers of [{},user]) await check('PATCH',path,headers,403);
console.log('Firestore emulator: private writes and exact-document reads passed');
