const express = require('express');
const router = express.Router();
const User = require('../models/user');
const Authmiddleware = require('../middleware/auth');

// Let users save their favorite events
router.post('/favorites/add/:eventId', Authmiddleware, async (req, res) => {
    try {
        const { eventId } = req.params;
        const userId = req.user.id;

        const user = await User.findByIdAndUpdate(
            userId,
            { $addToSet: { favorites: eventId } },
            { new: true }
        );

        res.json({ success: true, message: 'Added to favorites', user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Time to unfavorite an event
router.post('/favorites/remove/:eventId', Authmiddleware, async (req, res) => {
    try {
        const { eventId } = req.params;
        const userId = req.user.id;

        const user = await User.findByIdAndUpdate(
            userId,
            { $pull: { favorites: eventId } },
            { new: true }
        );

        res.json({ success: true, message: 'Removed from favorites', user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Show the user their favorite events
router.get('/favorites', Authmiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId).populate('favorites');
        
        res.json({ 
            success: true, 
            favorites: user.favorites || [] 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Let users mark their favorite teams
router.post('/teams/favorite/:team', Authmiddleware, async (req, res) => {
    try {
        const { team } = req.params;
        const userId = req.user.id;

        const user = await User.findByIdAndUpdate(
            userId,
            { $addToSet: { favoriteTeams: team } },
            { new: true }
        );

        res.json({ success: true, message: 'Favorite team added', user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Show all the teams this user is rooting for
router.get('/teams/favorites', Authmiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);
        
        res.json({ 
            success: true, 
            favoriteTeams: user.favoriteTeams || [] 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
