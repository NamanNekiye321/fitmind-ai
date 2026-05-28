const mongoose = require('mongoose');

const fitnessPlanSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    goal: String,
    weeks: { type: Number, default: 4 },
    plan: mongoose.Schema.Types.Mixed, // Storing the generated JSON
    generatedBy: { type: String, default: 'gemini' },
    isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('FitnessPlan', fitnessPlanSchema);
