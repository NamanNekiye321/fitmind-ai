const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const geminiService = require('../services/geminiService');
const FitnessPlan = require('../models/FitnessPlan');
const User = require('../models/User');

router.get('/', authMiddleware, async (req, res) => {
    try {
        let plan = null;
        if (process.env.MONGODB_URI) {
            plan = await FitnessPlan.findOne({ userId: req.session.userId, isActive: true });
        }
        res.render('plan-generator', { plan });
    } catch (e) {
        res.render('plan-generator', { plan: null });
    }
});

router.post('/generate', authMiddleware, async (req, res) => {
    try {
        // Collect data from form or DB
        const userProfile = {
            goal: req.body.goal || "lose fat",
            level: req.body.level || "beginner",
            equipment: req.body.equipment || "none",
            daysPerWeek: req.body.daysPerWeek || 3,
            injuries: req.body.injuries || "none"
        };
        
        const planData = await geminiService.generateFitnessPlan(userProfile);
        
        if (process.env.MONGODB_URI && planData) {
            const newPlan = new FitnessPlan({
                userId: req.session.userId,
                goal: userProfile.goal,
                weeks: 4,
                plan: planData
            });
            await newPlan.save();
        }
        
        res.redirect('/api/plan');
    } catch (e) {
        console.error(e);
        res.status(500).send("Error generating plan");
    }
});

module.exports = router;
