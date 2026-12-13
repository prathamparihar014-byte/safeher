import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { TrustedLink } = await import('../src/models/TrustedLink.js');
const { Alert } = await import('../src/models/Alert.js');
const { Evidence } = await import('../src/models/Evidence.js');
const { Journey } = await import('../src/models/Journey.js');
const { Report } = await import('../src/models/Report.js');
const { Place } = await import('../src/models/Place.js');
const { checkOverdueJourneys } = await import('../src/controllers/journeys.controller.js');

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
  await Promise.all([
    User.deleteMany({}),
    TrustedLink.deleteMany({}),
    Alert.deleteMany({}),
    Evidence.deleteMany({}),
    Journey.deleteMany({}),
    Report.deleteMany({}),
    Place.deleteMany({}),
  ]);
});

test('SOS lifecycle, live location, public tracking token expiry, guardian respond, and evidence upload', async () => {
  const girl = request.agent(app);
  await girl.post('/api/auth/register').send({
    name: 'Kavya',
    email: 'kavya@example.com',
    password: 'Password123!',
    role: 'user',
  });

  const guardian = request.agent(app);
  await guardian.post('/api/auth/register').send({
    name: 'Didi',
    email: 'didi@example.com',
    password: 'Password123!',
    role: 'trusted',
  });

  // Pair & approve
  const codeRes = await girl.post('/api/trusted/code');
  const redeemRes = await guardian.post('/api/trusted/redeem').send({ code: codeRes.body.code });
  await girl.patch(`/api/trusted/${redeemRes.body.link.id}/respond`).send({ decision: 'approved' });

  // Trigger SOS
  const sosRes = await girl.post('/api/alerts/sos').send({
    triggerType: 'button',
    lat: 23.0225,
    lng: 72.5714,
    batteryLevel: 82,
  });
  assert.equal(sosRes.status, 201);
  const alertId = sosRes.body.alert._id;
  const trackingToken = sosRes.body.trackingToken;
  assert.ok(trackingToken);

  // Add location point
  const locRes = await girl.post(`/api/alerts/${alertId}/location`).send({
    lat: 23.0235,
    lng: 72.5724,
    batteryLevel: 81,
  });
  assert.equal(locRes.status, 200);

  // Upload photo evidence
  const evRes = await girl
    .post(`/api/evidence/${alertId}`)
    .attach('file', Buffer.from('fake-jpeg-bytes'), { filename: 'snap.jpg', contentType: 'image/jpeg' });
  assert.equal(evRes.status, 201);
  assert.equal(evRes.body.evidence.type, 'photo');

  // Public tracking works without login while active
  const pubRes = await request(app).get(`/api/alerts/track/${trackingToken}`);
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.body.tracking.userName, 'Kavya');
  assert.equal(pubRes.body.tracking.locations.length, 2);

  // Guardian marks responded
  const respRes = await guardian.post(`/api/alerts/${alertId}/respond`);
  assert.equal(respRes.status, 200);

  // Girl marks safe -> ends alert & expires tracking token
  const safeRes = await girl.post(`/api/alerts/${alertId}/safe`);
  assert.equal(safeRes.status, 200);
  assert.equal(safeRes.body.alert.status, 'resolved');

  const pubExpired = await request(app).get(`/api/alerts/track/${trackingToken}`);
  assert.equal(pubExpired.status, 404);
});

test('Safe journey overdue auto-triggers SOS', async () => {
  const girl = request.agent(app);
  const reg = await girl.post('/api/auth/register').send({
    name: 'Riya',
    email: 'riya@example.com',
    password: 'Password123!',
    role: 'user',
  });

  const jRes = await girl.post('/api/journeys').send({
    destination: 'Home',
    durationMinutes: 10,
  });
  assert.equal(jRes.status, 201);

  // Simulate overdue journey
  await Journey.updateOne(
    { _id: jRes.body.journey._id },
    { $set: { expectedArrivalAt: new Date(Date.now() - 60000) } }
  );

  await checkOverdueJourneys();

  const updated = await Journey.findById(jRes.body.journey._id);
  assert.equal(updated.status, 'sos_triggered');
  assert.ok(updated.alert);

  const alerts = await Alert.find({ user: reg.body.user.id });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].triggerType, 'journey');
});

test('Unsafe area reports, proximity check, safe route, and admin verification', async () => {
  const user = request.agent(app);
  await user.post('/api/auth/register').send({
    name: 'Neha',
    email: 'neha@example.com',
    password: 'Password123!',
    role: 'user',
  });

  // Create admin directly in DB & login
  const bcrypt = (await import('bcryptjs')).default;
  await User.create({
    name: 'Admin User',
    email: 'admin@safeher.app',
    passwordHash: await bcrypt.hash('AdminPass123!', 10),
    role: 'admin',
  });
  const admin = request.agent(app);
  await admin.post('/api/auth/login').send({
    identifier: 'admin@safeher.app',
    password: 'AdminPass123!',
  });

  // Submit anonymous unsafe area report
  const repRes = await user.post('/api/reports').send({
    category: 'poor_lighting',
    description: 'Dark alley near station',
    lat: 23.025,
    lng: 72.575,
    anonymous: true,
  });
  assert.equal(repRes.status, 201);
  assert.equal(repRes.body.report.anonymous, true);

  // Admin verifies report
  const verRes = await admin.patch(`/api/admin/reports/${repRes.body.report._id}`).send({
    status: 'verified',
  });
  assert.equal(verRes.status, 200);
  assert.equal(verRes.body.report.status, 'verified');

  // Proximity check warns user inside 350m
  const proxRes = await user.get('/api/reports/proximity?lat=23.0251&lng=72.5751');
  assert.equal(proxRes.status, 200);
  assert.equal(proxRes.body.inUnsafeZone, true);

  // Safe route detours around verified unsafe report
  const routeRes = await user.get('/api/routes/safe?fromLat=23.020&fromLng=72.570&toLat=23.030&toLng=72.580');
  assert.equal(routeRes.status, 200);
  assert.ok(routeRes.body.route.coordinates.length > 2);

  // Admin analytics
  const anaRes = await admin.get('/api/admin/analytics');
  assert.equal(anaRes.status, 200);
  assert.equal(anaRes.body.analytics.hotspots.length, 1);
});
