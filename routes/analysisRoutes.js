const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const geminiService = require('../services/geminiService');

router.get('/form', authMiddleware, (req, res) => {
    res.render('form-analysis', { analysis: null });
});

router.post('/form', authMiddleware, upload.single('photo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.render('form-analysis', { analysis: null, error: "Please upload an image" });
        }
        const exerciseName = req.body.exerciseName || "Unknown Exercise";
        const base64Image = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;
        
        const analysis = await geminiService.analyzeWorkoutForm(base64Image, mimeType, exerciseName);
        
        res.render('form-analysis', {
             analysis,
             imageSrc: `data:${mimeType};base64,${base64Image}`,
             error: null
        });
    } catch (e) {
        console.error(e);
        res.render('form-analysis', { analysis: null, error: "Analysis failed. Ensure valid image and Gemini Key." });
    }
});

module.exports = router;
