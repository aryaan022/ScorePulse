const express = require('express');
const router = express.Router();
const Event = require('../models/event');

// Let users search for events with powerful filters
router.get('/', async (req, res) => {
    try {
        const { 
            search = '', 
            sport = '', 
            status = '', 
            sort = '-startTime',
            page = 1,
            limit = 10
        } = req.query;

        let query = {};

        // Search through event names, teams, and venues
        if (search) {
            query.$or = [
                { eventName: { $regex: search, $options: 'i' } },
                { 'team1.name': { $regex: search, $options: 'i' } },
                { 'team2.name': { $regex: search, $options: 'i' } },
                { venue: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        // Filter by sport type if specified
        if (sport) query.sport = sport;

        // Filter by event status - what's happening now?
        if (status) query.status = status;

        // Break results into pages for easy browsing
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Run the search and fetch the results
        const events = await Event.find(query)
            .sort(sort)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Event.countDocuments(query);

        res.json({
            success: true,
            data: events,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: total,
                pages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// What sports are being tracked?
router.get('/sports/all', async (req, res) => {
    try {
        const sports = await Event.distinct('sport');
        res.json({ success: true, sports });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Show all the teams we're following
router.get('/teams/all', async (req, res) => {
    try {
        const teams = await Event.aggregate([
            {
                $group: {
                    _id: null,
                    teams: { $addToSet: '$team1.name' }
                }
            },
            {
                $project: {
                    _id: 0,
                    teams: 1
                }
            }
        ]);
        
        res.json({ 
            success: true, 
            teams: teams[0]?.teams || [] 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
