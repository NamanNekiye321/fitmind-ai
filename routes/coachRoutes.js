const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const { authMiddleware } = require('../middleware/authMiddleware');
const ChatSession = require('../models/ChatSession');
const geminiService = require('../services/geminiService');

// Helper: check if we have a real MongoDB connection + valid ObjectId
function hasDB() {
    return process.env.MONGODB_URI && mongoose.connection.readyState === 1;
}

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === String(id);
}

// GET /api/coach  — render the coach page
router.get('/', authMiddleware, async (req, res) => {
    try {
        let history = [];
        if (hasDB() && isValidObjectId(req.session.userId)) {
            let session = await ChatSession.findOne({ userId: req.session.userId }).sort({ createdAt: -1 });
            if (!session) {
                session = new ChatSession({ userId: req.session.userId, messages: [] });
                await session.save();
            }
            history = session.messages;
        }
        res.render('coach', { history });
    } catch (e) {
        console.error('Coach GET error:', e);
        res.render('coach', { history: [] });
    }
});

// POST /api/coach/chat  — stream a reply from Gemini
router.post('/chat', authMiddleware, async (req, res) => {
    const { message } = req.body;

    if (!message || !message.trim()) {
        return res.status(400).json({ error: 'Message is required' });
    }

    // --- SSE headers ---
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.(); // flush immediately so browser gets headers

    try {
        let chatSession = null;

        // Load / create DB session only when we have a real connection + valid id
        if (hasDB() && isValidObjectId(req.session.userId)) {
            chatSession = await ChatSession.findOne({ userId: req.session.userId }).sort({ createdAt: -1 });
            if (!chatSession) {
                chatSession = new ChatSession({ userId: req.session.userId, messages: [] });
            }
            chatSession.messages.push({ role: 'user', parts: [{ text: message }] });
            await chatSession.save();
        }

        const history = chatSession ? chatSession.messages.slice(0, -1) : []; // history before current msg

        // Collect full AI text so we can save it after streaming
        let fullAIText = '';

        const originalWrite = res.write.bind(res);
        res.write = (chunk) => {
            // Intercept to accumulate AI text
            if (typeof chunk === 'string' && chunk.startsWith('data: ')) {
                const dataStr = chunk.slice(6).trim();
                if (dataStr !== '[DONE]') {
                    try {
                        const parsed = JSON.parse(dataStr);
                        if (parsed.text) fullAIText += parsed.text;
                    } catch (_) {}
                }
            }
            return originalWrite(chunk);
        };

        await geminiService.streamCoachReply(history, message, res);

        // Save AI response to DB after streaming completes
        if (chatSession && fullAIText) {
            chatSession.messages.push({ role: 'model', parts: [{ text: fullAIText }] });
            await chatSession.save();
        }

    } catch (e) {
        console.error('Coach POST error:', e);
        res.write(`data: ${JSON.stringify({ text: "Sorry, I ran into an error. Please try again!" })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
    }
});

// DELETE /api/coach/clear  — wipe chat history
router.delete('/clear', authMiddleware, async (req, res) => {
    try {
        if (hasDB() && isValidObjectId(req.session.userId)) {
            await ChatSession.deleteMany({ userId: req.session.userId });
        }
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to clear history' });
    }
});

module.exports = router;