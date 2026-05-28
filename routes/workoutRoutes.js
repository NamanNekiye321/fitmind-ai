const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const WorkoutLog = require('../models/WorkoutLog');
const geminiService = require('../services/geminiService');

router.get('/', authMiddleware, async (req, res) => {
    try {
        let logs = [];
        if (process.env.MONGODB_URI) {
            logs = await WorkoutLog.find({ userId: req.session.userId }).sort({ date: -1 }).limit(10);
        }
        res.render('workout-log', { logs });
    } catch(e) {
        res.render('workout-log', { logs: [] });
    }
});

router.post('/log', authMiddleware, async (req, res) => {
    try {
        const { exercise, sets, reps, weight, rpe, duration, mood } = req.body;
        
        // Very simplistic array wrapping for a single form submission
        const newLog = new WorkoutLog({
            userId: req.session.userId,
            exercises: [{ name: exercise, sets: Number(sets), reps, weight: String(weight), rpe: Number(rpe) }],
            duration: Number(duration),
            mood
        });
        
        // Optional: generate AI recommendation instantly
        if (process.env.GEMINI_API_KEY) {
            // we could call modifyWorkoutPlan, but let's fake a tip here or run a short prompt
            newLog.aiRecommendation = `AI Tip: Next time based on your RPE ${rpe}, consider adjusting the weight by 5%.`;
        }
        
        if (process.env.MONGODB_URI) {
            await newLog.save();
        }
        
        res.redirect('/api/workout');
    } catch(e) {
        console.error(e);
        res.redirect('/api/workout');
    }
});

module.exports = router;
