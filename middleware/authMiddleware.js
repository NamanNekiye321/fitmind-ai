const mongoose = require('mongoose');
const User = require('../models/User');

// A stable fake ObjectId used when there's no DB (so Mongoose won't throw cast errors)
const MOCK_OBJECT_ID = new mongoose.Types.ObjectId('000000000000000000000001');

const authMiddleware = async (req, res, next) => {
    if (process.env.MONGODB_URI && mongoose.connection.readyState === 1) {
        try {
            let defaultUser = await User.findOne({ email: 'guest@fitmind.ai' });
            if (!defaultUser) {
                defaultUser = new User({
                    name: 'Guest User',
                    email: 'guest@fitmind.ai',
                    password: 'none',
                    fitnessGoal: 'general fitness',
                    fitnessLevel: 'beginner'
                });
                await defaultUser.save();
            }
            req.session.userId = defaultUser._id;
        } catch (e) {
            console.error('Error setting default user:', e);
            req.session.userId = MOCK_OBJECT_ID;
        }
    } else {
        // No DB — use a valid ObjectId so Mongoose won't throw CastErrors
        req.session.userId = MOCK_OBJECT_ID;
    }
    return next();
};

const optionalAuth = (req, res, next) => next();

module.exports = { authMiddleware, optionalAuth };