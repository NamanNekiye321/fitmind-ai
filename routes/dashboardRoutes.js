const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const User = require('../models/User');
const geminiService = require('../services/geminiService');

router.get('/', authMiddleware, async (req, res) => {
    try {
        let user = null;
        if (process.env.MONGODB_URI) {
            user = await User.findById(req.session.userId);
            if (!user) {
                user = { name: "Guest User", fitnessGoal: "general fitness" };
            }
        } else {
            // mock user
            user = { name: "Guest User", fitnessGoal: "general fitness" };
        }
        
        let briefing = "Stay strong and push towards your goals today!";
        if (user && process.env.GEMINI_API_KEY) {
            briefing = await geminiService.generateDailyBriefing(user);
        }
        
        res.render('dashboard', { user, briefing });
    } catch (e) {
        console.error(e);
        res.render('dashboard', { user: null, briefing: "Welcome!" });
    }
});

module.exports = router;
