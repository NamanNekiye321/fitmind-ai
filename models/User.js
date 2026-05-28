const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // hashed
    age: { type: Number },
    weight: { type: Number }, // in kg/lbs based on preference
    height: { type: Number }, // in cm/inches
    fitnessGoal: { type: String, enum: ['lose fat', 'build muscle', 'endurance', 'general fitness'], default: 'general fitness' },
    fitnessLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    dietaryPreference: { type: String, default: 'none' },
    equipment: { type: String, default: 'none' }, // 'none', 'dumbbells', 'full gym', etc.
    injuries: { type: String, default: 'none' },
    profilePhoto: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
