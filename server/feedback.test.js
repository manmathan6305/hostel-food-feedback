const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const mongoose = require('mongoose');

const { app } = require('./src/index');

let mongoServer;
let mongooseConnected = false;

function getMongoMemoryOptions() {
  if (process.env.MONGOMS_SYSTEM_BINARY) {
    return undefined;
  }

  const serverRoot = 'C:\\Program Files\\MongoDB\\Server';
  if (process.platform !== 'win32' || !fs.existsSync(serverRoot)) {
    return undefined;
  }

  const versions = fs
    .readdirSync(serverRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

  for (const dir of versions) {
    const candidate = path.join(serverRoot, dir, 'bin', 'mongod.exe');
    if (!fs.existsSync(candidate)) continue;

    try {
      const output = execFileSync(candidate, ['--version'], { encoding: 'utf8' });
      const match = output.match(/db\s+version\s+v?(\d+\.\d+\.\d+)/i);
      return {
        binary: {
          systemBinary: candidate,
          ...(match ? { version: match[1] } : {}),
        },
      };
    } catch {
      return { binary: { systemBinary: candidate } };
    }
  }

  return undefined;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create(getMongoMemoryOptions());
  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: { os },
  });
  mongooseConnected = true;
}, 120000);

afterAll(async () => {
  if (mongooseConnected) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

beforeEach(async () => {
  const { Feedback } = require('./src/models/Feedback');
  await Feedback.deleteMany({});
});

describe('Feedback API', () => {
  describe('POST /api/feedback', () => {
    test('happy path: saves valid feedback and returns 201', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 5, comment: 'Good food' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.meal).toBe('lunch');
      expect(res.body.data.rating).toBe(5);
      expect(res.body.data.comment).toBe('Good food');
    });

    test('returns 400 for invalid meal', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'brunch', rating: 4, comment: 'ok' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Choose breakfast, lunch, or dinner.');
    });

    test('returns 400 for non-integer rating', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'dinner', rating: 3.5, comment: 'ok' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('returns 400 for rating out of range', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'breakfast', rating: 0, comment: 'ok' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);

      const res2 = await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 6, comment: 'ok' });
      expect(res2.status).toBe(400);
    });

    test('returns 400 for comment over 500 chars', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 3, comment: 'x'.repeat(501) });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('accepts omitted comment', async () => {
      const res = await request(app)
        .post('/api/feedback')
        .send({ meal: 'dinner', rating: 2 });
      expect(res.status).toBe(201);
      expect(res.body.data.comment).toBeUndefined();
    });
  });

  describe('GET /api/feedback', () => {
    test('lists all feedback sorted newest first', async () => {
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'breakfast', rating: 1, comment: 'a' });
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 5, comment: 'b' });
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'dinner', rating: 3, comment: 'c' });

      const res = await request(app).get('/api/feedback');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(3);
      expect(res.body.data[0].meal).toBe('dinner');
      expect(res.body.data[1].meal).toBe('lunch');
      expect(res.body.data[2].meal).toBe('breakfast');
    });

    test('filters by meal query param', async () => {
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'breakfast', rating: 5 });
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 3 });
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'breakfast', rating: 4 });

      const res = await request(app).get('/api/feedback?meal=breakfast');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(2);
      expect(res.body.data.every((f) => f.meal === 'breakfast')).toBe(true);
    });
  });

  describe('GET /api/feedback/stats', () => {
    test('returns average and count when feedback exists', async () => {
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 5 });
      await request(app)
        .post('/api/feedback')
        .send({ meal: 'lunch', rating: 3 });

      const res = await request(app).get('/api/feedback/stats?meal=lunch');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.data.averageRating).toBe('number');
      expect(res.body.data.count).toBe(2);
    });

    test('returns null average and 0 count when no feedback', async () => {
      const res = await request(app).get('/api/feedback/stats?meal=breakfast');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.averageRating).toBeNull();
      expect(res.body.data.count).toBe(0);
    });
  });

  describe('error handling', () => {
    test('returns 404 for unknown routes', async () => {
      const res = await request(app).get('/api/nonexistent');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
