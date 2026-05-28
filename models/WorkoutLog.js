const mongoose = require('mongoose');

const workoutLogSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    exercises: [{
        name: String,
        sets: Number,
        reps: String,
        weight: String,
        rpe: Number,
        notes: String
    }],
    duration: Number, // minutes
    caloriesBurned: Number,
    mood: String,
    aiRecommendation: String
}, { timestamps: true });

module.exports = mongoose.model('WorkoutLog', workoutLogSchema);
