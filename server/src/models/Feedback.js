const mongoose = require('mongoose');

const MEALS = ['breakfast', 'lunch', 'dinner'];

const schema = new mongoose.Schema({
  meal: { type: String, required: true, enum: MEALS },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: Number.isInteger,
  },
  comment: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

module.exports = { Feedback: mongoose.model('Feedback', schema), MEALS };
