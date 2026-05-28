require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 60 * 24 // 1 day
    }
}));

// We'll stub out MongoDB connection gracefully so it doesn't crash if omitted
if (process.env.MONGODB_URI) {
    mongoose.connect(process.env.MONGODB_URI)
        .then(() => console.log('MongoDB connected'))
        .catch(err => console.error('MongoDB connection error:', err));
} else {
    console.warn('⚠️ MONGODB_URI is not set. The app requires a database to fully function.');
}

// Ensure the required views exist or return generic placeholders if not done building yet
app.get('/', (req, res) => {
    res.redirect('/dashboard');
});

// Import and mount routes safely
try {
    app.use('/dashboard', require('./routes/dashboardRoutes'));
    app.use('/api/coach', require('./routes/coachRoutes'));
    app.use('/api/plan', require('./routes/planRoutes'));
    app.use('/api/nutrition', require('./routes/nutritionRoutes'));
    app.use('/api/analysis', require('./routes/analysisRoutes'));
    app.use('/api/workout', require('./routes/workoutRoutes'));
} catch (e) {
    console.warn('Warning: Some routes are missing, mounting incomplete.', e);
}

// Starting point
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});
