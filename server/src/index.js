require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Feedback, MEALS } = require('./models/Feedback');

const app = express();

app.use(cors());
app.use(express.json());

function validateMealFilter(req, res, next) {
  const { meal } = req.query;

  if (meal !== undefined && !MEALS.includes(meal)) {
    return res.status(400).json({
      success: false,
      message: 'Meal filter must be breakfast, lunch, or dinner.',
    });
  }

  res.locals.mealFilter = meal === undefined ? {} : { meal };
  return next();
}

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({ ok: connected });
});

app.post('/api/feedback', async (req, res, next) => {
  const { meal, rating, comment } = req.body ?? {};

  if (!MEALS.includes(meal)) {
    return res.status(400).json({
      success: false,
      message: 'Choose breakfast, lunch, or dinner.',
    });
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({
      success: false,
      message: 'Rating must be an integer from 1 to 5.',
    });
  }

  if (
    comment !== undefined &&
    (typeof comment !== 'string' || comment.trim().length > 500)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Comment must be text up to 500 characters.',
    });
  }

  try {
    const data = await Feedback.create({ meal, rating, comment });
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/feedback/stats', validateMealFilter, async (req, res, next) => {
  try {
    const [stats] = await Feedback.aggregate([
      { $match: res.locals.mealFilter },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
      { $project: { _id: 0, averageRating: 1, count: 1 } },
    ]);

    return res.json({
      success: true,
      data: stats ?? { averageRating: null, count: 0 },
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/api/feedback', validateMealFilter, async (req, res, next) => {
  try {
    const data = await Feedback.find(res.locals.mealFilter)
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

app.use((req, res) => {
  return res.status(404).json({ success: false, message: 'Not found.' });
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request body is too large.',
    });
  }

  if (error.type === 'entity.parse.failed' || error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid feedback request.',
    });
  }

  console.error(error);
  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
  });
});

module.exports = { app, start, Feedback, MEALS };

async function start() {
  const uri = process.env.MONGODB_URI?.trim();
  const port = Number(process.env.PORT || 5000);

  if (!uri) {
    throw new Error('Set MONGODB_URI in server/.env.');
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log('MongoDB connected');

  const server = app.listen(port, (error) => {
    if (!error) {
      console.log(`Server listening on ${port}`);
    }
  });

  server.once('error', async (error) => {
    console.error('Server failed to listen:', error.code || error.message);
    process.exitCode = 1;

    try {
      await mongoose.disconnect();
    } catch {
      console.error('Failed to close the MongoDB connection.');
    }
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Server startup failed:', error.message);
    process.exitCode = 1;
  });
}