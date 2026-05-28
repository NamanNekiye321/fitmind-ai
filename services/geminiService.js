const { GoogleGenerativeAI } = require('@google/generative-ai');

// Fallback chain: tries each model in order until one works
// All must be available on the v1beta endpoint used by @google/generative-ai
const MODELS = [
    process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-2.0-flash-lite',
];

const SYSTEM_INSTRUCTION = `You are FitMind, an elite AI fitness coach. Your goal is to guide the user towards their fitness goals efficiently and safely. Be motivating, precise, and supportive.`;

function getGenAI() {
    const key = process.env.GEMINI_API_KEY;
    if (!key) throw new Error('GEMINI_API_KEY environment variable is missing.');
    return new GoogleGenerativeAI(key);
}

// Wraps a real content call with fallback — pass a fn(model) that does the actual work
async function withFallback(fn) {
    const genAI = getGenAI();
    for (const modelName of MODELS) {
        try {
            const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: SYSTEM_INSTRUCTION });
            console.log(`[Gemini] Trying model: ${modelName}`);
            const result = await fn(model);
            console.log(`[Gemini] Success with model: ${modelName}`);
            return result;
        } catch (e) {
            const msg = String(e?.status || e?.message || '');
            if (msg.includes('503') || msg.includes('overload') || msg.includes('unavailable')) {
                console.warn(`[Gemini] ${modelName} unavailable, trying next...`);
                continue;
            }
            throw e; // non-503 — bubble up immediately
        }
    }
    throw new Error('All Gemini models are currently unavailable. Please try again later.');
}

// For streaming: we can't probe first cheaply, so we try each model directly
async function streamWithFallback(history, userMessage, res) {
    const genAI = getGenAI();
    for (const modelName of MODELS) {
        try {
            console.log(`[Gemini] Trying streaming with: ${modelName}`);
            const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: SYSTEM_INSTRUCTION });
            const chat = model.startChat({
                history: history.map(h => ({
                    role: h.role === 'model' ? 'model' : 'user',
                    parts: h.parts
                }))
            });
            const result = await chat.sendMessageStream(userMessage);
            for await (const chunk of result.stream) {
                const chunkText = chunk.text();
                res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
            }
            res.write('data: [DONE]\n\n');
            res.end();
            return; // success — stop here
        } catch (e) {
            const msg = String(e?.status || e?.message || '');
            if (msg.includes('503') || msg.includes('overload') || msg.includes('unavailable')) {
                console.warn(`[Gemini] ${modelName} unavailable for streaming, trying next...`);
                continue;
            }
            throw e; // non-503 error, bubble up
        }
    }
    // All models failed
    res.write(`data: ${JSON.stringify({ text: "All AI models are currently busy. Please try again in a moment!" })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
}

// ── Helper to clean markdown fences from JSON responses ──────────────────────
function cleanJSON(text) {
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json/, '');
    if (cleaned.startsWith('```'))     cleaned = cleaned.replace(/^```/, '');
    if (cleaned.endsWith('```'))       cleaned = cleaned.replace(/```$/, '');
    return cleaned.trim();
}

// ── Service ───────────────────────────────────────────────────────────────────
const geminiService = {

    generateFitnessPlan: async (userProfile) => {
        try {
            const { goal, level, equipment, daysPerWeek, injuries } = userProfile;
            const prompt = `You are an elite certified personal trainer. Generate a structured ${daysPerWeek}-day fitness plan for a week for:
- Goal: ${goal}
- Level: ${level}
- Equipment: ${equipment}
- Days/week: ${daysPerWeek}
- Injuries: ${injuries}

Respond ONLY in valid JSON format:
{
  "planName": "...",
  "weeklySchedule": {
    "monday": [{ "exercise": "...", "sets": 3, "reps": "8-12", "rest": "60s", "notes": "..." }],
    "tuesday": [], "wednesday": [], "thursday": [], "friday": [], "saturday": [], "sunday": []
  },
  "progressionTips": "...",
  "estimatedCaloriesBurnedPerWeek": 0
}`;
            return await withFallback(async (model) => {
                const result = await model.generateContent(prompt);
                return JSON.parse(cleanJSON(result.response.text()));
            });
        } catch (e) {
            console.error('Gemini generateFitnessPlan error:', e);
            return null;
        }
    },

    streamCoachReply: async (history, userMessage, res) => {
        try {
            await streamWithFallback(history, userMessage, res);
        } catch (e) {
            console.error('Gemini streamCoachReply error:', e);
            res.write(`data: ${JSON.stringify({ text: "I'm having trouble connecting right now. Please try again!" })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
        }
    },

    analyzeMealPhoto: async (imageBase64, mimeType, description) => {
        try {
            const parts = [];
            if (imageBase64) parts.push({ inlineData: { data: imageBase64, mimeType } });
            parts.push({
                text: `Please estimate the calories, protein, carbs, and fats for this meal. ${description ? 'User says: ' + description : ''} Return the response ONLY as a valid JSON object with keys: {"calories": number, "protein": number, "carbs": number, "fats": number, "healthScore": number, "feedback": "string"}`
            });
            return await withFallback(async (model) => {
                const result = await model.generateContent(parts);
                return JSON.parse(cleanJSON(result.response.text()));
            });
        } catch (e) {
            console.error('Gemini analyzeMealPhoto error:', e);
            return null;
        }
    },

    analyzeWorkoutForm: async (imageBase64, mimeType, exerciseName) => {
        try {
            const prompt = `Analyze the workout form shown in this image. The exercise being performed is: ${exerciseName}.
Provide a detailed assessment in valid JSON ONLY:
{
  "overallScore": 85,
  "formRating": "Good",
  "positives": ["straight back", "good depth"],
  "corrections": [{ "issue": "knees caving", "fix": "push knees out", "priority": "high" }],
  "injuryRisk": "low",
  "injuryRiskReason": "...",
  "proTip": "..."
}`;
            return await withFallback(async (model) => {
                const result = await model.generateContent([
                    { inlineData: { data: imageBase64, mimeType } },
                    { text: prompt }
                ]);
                return JSON.parse(cleanJSON(result.response.text()));
            });
        } catch (e) {
            console.error('Gemini analyzeWorkoutForm error:', e);
            return null;
        }
    },

    generateDailyBriefing: async (user) => {
        try {
            const prompt = `Generate a short daily morning briefing for user ${user.name}. Goal: ${user.fitnessGoal}. Give a quick motivational remark, a tip of the day, and tell them to stay strong. Limit to 3 short sentences.`;
            return await withFallback(async (model) => {
                const result = await model.generateContent(prompt);
                return result.response.text();
            });
        } catch (e) {
            return 'Ready to crush it today! Make sure to stay hydrated and keep pushing towards your goals.';
        }
    }
};

module.exports = geminiService;