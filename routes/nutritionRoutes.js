const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const geminiService = require('../services/geminiService');
const MealLog = require('../models/MealLog');

router.get('/', authMiddleware, async (req, res) => {
    try {
        let mealLog = null;
        if (process.env.MONGODB_URI) {
            // Get today's meal log
            const startOfDay = new Date();
            startOfDay.setHours(0,0,0,0);
            mealLog = await MealLog.findOne({ userId: req.session.userId, date: { $gte: startOfDay } });
        }
        res.render('nutrition', { mealLog });
    } catch (e) {
        res.render('nutrition', { mealLog: null });
    }
});

router.post('/analyze', authMiddleware, upload.single('photo'), async (req, res) => {
    try {
        const description = req.body.description || '';
        let base64Image = null;
        let mimeType = null;
        
        if (req.file) {
            base64Image = req.file.buffer.toString('base64');
            mimeType = req.file.mimetype;
        }

        const stats = await geminiService.analyzeMealPhoto(base64Image, mimeType, description);
        
        if (process.env.MONGODB_URI && stats) {
            const startOfDay = new Date();
            startOfDay.setHours(0,0,0,0);
            let log = await MealLog.findOne({ userId: req.session.userId, date: { $gte: startOfDay } });
            if (!log) {
                log = new MealLog({ userId: req.session.userId, meals: [], totalCalories: 0 });
            }
            log.meals.push({
                name: description || "Analyzed Meal",
                calories: stats.calories || 0,
                protein: stats.protein || 0,
                carbs: stats.carbs || 0,
                fats: stats.fats || 0,
                geminiAnalysis: stats
            });
            log.totalCalories += (stats.calories || 0);
            await log.save();
        }
        
        res.redirect('/api/nutrition');
    } catch (e) {
        console.error(e);
        res.status(500).send("Error analyzing meal");
    }
});

module.exports = router;
