const mongoose = require('mongoose');

const mealLogSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    meals: [{
        name: String,
        description: String,
        photo: String, // path to uploaded file
        calories: Number,
        protein: Number,
        carbs: Number,
        fats: Number,
        geminiAnalysis: mongoose.Schema.Types.Mixed
    }],
    totalCalories: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('MealLog', mealLogSchema);
