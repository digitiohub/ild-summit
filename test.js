// Run: npm test — exercises validation + the full register → login → list → export flow on a temp DB.
process.env.DB_FILE = ':memory:';
process.env.ADMIN_PASSWORD = 'secret';
const assert = require('node:assert');
const { server, validate } = require('./server');

const good = { name: 'Dr. A Rao', email: 'A@x.com', mobile: '+91 98765 43210', speciality: 'Consulting Physician', city: 'Pune' };
assert.equal(validate(good).value.mobile, '9876543210');
assert.equal(validate(good).value.email, 'a@x.com');
assert.ok(validate({ ...good, mobile: '12345' }).error);
assert.ok(validate({ ...good, email: 'nope' }).error);
assert.ok(validate({ ...good, speciality: 'Surgeon' }).error);
assert.ok(validate({ ...good, city: '' }).error);

server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}`;
  const post = (p, body, headers = {}) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  try {
    assert.equal((await post('/api/register', good)).status, 201);
    assert.equal((await post('/api/register', { ...good, email: 'x' })).status, 400);
    assert.equal((await post('/api/register', { ...good, name: '=HYPERLINK("x")' })).status, 201);
    assert.equal((await fetch(base + '/api/admin/registrations')).status, 401);
    assert.equal((await post('/api/login', { password: 'wrong' })).status, 401);
    const login = await post('/api/login', { password: 'secret' });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const rows = await (await fetch(base + '/api/admin/registrations', { headers: { cookie } })).json();
    assert.equal(rows.length, 2);
    const csv = await (await fetch(base + '/api/admin/export.csv', { headers: { cookie } })).text();
    assert.match(csv, /"9876543210"/);
    assert.match(csv, /"'=HYPERLINK/); // formula neutralised
    assert.equal((await fetch(base + '/')).status, 200);
    assert.equal((await fetch(base + '/admin')).status, 200);
    console.log('All tests passed');
  } finally { server.close(); }
});
