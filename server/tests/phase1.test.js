import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { TrustedLink } = await import('../src/models/TrustedLink.js');

let mongoServer;
let app;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await TrustedLink.deleteMany({});
});

test('GET /api/health returns ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('Auth register, login, refresh, logout, and RBAC', async () => {
  const userAgent = request.agent(app);

  const reg = await userAgent.post('/api/auth/register').send({
    name: 'Aarohi',
    email: 'aarohi@example.com',
    phone: '+919876543210',
    password: 'Password123!',
    role: 'user',
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.email, 'aarohi@example.com');
  assert.ok(reg.headers['set-cookie']?.some((c) => c.startsWith('accessToken=')));
  assert.ok(reg.headers['set-cookie']?.some((c) => c.startsWith('refreshToken=')));

  const me = await userAgent.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, 'Aarohi');

  const ref = await userAgent.post('/api/auth/refresh');
  assert.equal(ref.status, 200);

  // User cannot call trusted-only endpoint
  const forbidden = await userAgent.post('/api/trusted/redeem').send({ code: '123456' });
  assert.equal(forbidden.status, 403);

  const out = await userAgent.post('/api/auth/logout');
  assert.equal(out.status, 200);

  const meAfterLogout = await userAgent.get('/api/auth/me');
  assert.equal(meAfterLogout.status, 401);
});

test('Profile & encrypted emergency medical info at rest', async () => {
  const userAgent = request.agent(app);
  await userAgent.post('/api/auth/register').send({
    name: 'Meera',
    email: 'meera@example.com',
    password: 'Password123!',
    role: 'user',
  });

  const upd = await userAgent.patch('/api/users/me').send({
    language: 'gu',
    theme: 'dark',
    silentSos: true,
    medicalInfo: {
      bloodGroup: 'O+',
      allergies: 'Penicillin',
      emergencyNotes: 'Asthma inhaler in bag',
    },
  });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.user.medicalInfo.bloodGroup, 'O+');
  assert.equal(upd.body.user.language, 'gu');
  assert.equal(upd.body.user.silentSos, true);

  // Verify raw DB field is encrypted (not plaintext "O+")
  const rawDoc = await User.findOne({ email: 'meera@example.com' }).lean();
  assert.notEqual(rawDoc.medicalInfo.bloodGroup, 'O+');
  assert.ok(rawDoc.medicalInfo.bloodGroup.includes(':'));
});

test('Core pairing flow: generate 6-digit code, redeem, approve, pause, remove, and max 5 limit', async () => {
  const girlAgent = request.agent(app);
  await girlAgent.post('/api/auth/register').send({
    name: 'Diya',
    email: 'diya@example.com',
    password: 'Password123!',
    role: 'user',
  });

  const guardianAgent = request.agent(app);
  await guardianAgent.post('/api/auth/register').send({
    name: 'Mom',
    email: 'mom@example.com',
    password: 'Password123!',
    role: 'trusted',
  });

  // 1. Girl generates 6-digit code
  const codeRes = await girlAgent.post('/api/trusted/code');
  assert.equal(codeRes.status, 200);
  assert.match(codeRes.body.code, /^[0-9]{6}$/);

  // 2. Guardian redeems code -> pending
  const redeemRes = await guardianAgent.post('/api/trusted/redeem').send({
    code: codeRes.body.code,
  });
  assert.equal(redeemRes.status, 201);
  assert.equal(redeemRes.body.link.status, 'pending');
  const linkId = redeemRes.body.link.id;

  // 3. Girl approves request -> approved
  const approveRes = await girlAgent.patch(`/api/trusted/${linkId}/respond`).send({
    decision: 'approved',
    nickname: 'Mom',
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.link.status, 'approved');

  // 4. Girl pauses & resumes
  const pauseRes = await girlAgent.patch(`/api/trusted/${linkId}/pause`);
  assert.equal(pauseRes.status, 200);
  assert.equal(pauseRes.body.link.status, 'paused');

  const resumeRes = await girlAgent.patch(`/api/trusted/${linkId}/pause`);
  assert.equal(resumeRes.status, 200);
  assert.equal(resumeRes.body.link.status, 'approved');

  // 5. Enforce max 5 trusted contacts
  for (let i = 2; i <= 5; i++) {
    const gAgent = request.agent(app);
    await gAgent.post('/api/auth/register').send({
      name: `Guardian ${i}`,
      email: `g${i}@example.com`,
      password: 'Password123!',
      role: 'trusted',
    });
    const c = await girlAgent.post('/api/trusted/code');
    const r = await gAgent.post('/api/trusted/redeem').send({ code: c.body.code });
    const a = await girlAgent.patch(`/api/trusted/${r.body.link.id}/respond`).send({ decision: 'approved' });
    assert.equal(a.status, 200);
  }

  // 6th contact code generation should be blocked
  const sixthCode = await girlAgent.post('/api/trusted/code');
  assert.equal(sixthCode.status, 400);

  // 6. Remove first contact
  const delRes = await girlAgent.delete(`/api/trusted/${linkId}`);
  assert.equal(delRes.status, 200);
});
