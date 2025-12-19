const Event = require('../models/event');
const FollowedEvent = require('../models/followedEvent');
const User = require('../models/user');

// Let's create a brand new event - time to add some action!
const createEvent = async (req, res) => {
    try {
        const { eventName, sport, team1, team2, startTime, venue, description } = req.body;
        const userId = req.user.userId;

        const event = new Event({
            eventName,
            sport,
            team1: { name: team1, score: 0 },
            team2: { name: team2, score: 0 },
            startTime,
            venue,
            description,
            createdBy: userId
        });

        const savedEvent = await event.save();

        // Shout it from the rooftops! Tell everyone about this new event
        const io = req.app.get('io');
        io.emit('new_event', savedEvent);

        res.status(201).json({
            message: "Event created successfully",
            event: savedEvent
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Event creation failed" });
    }
};

// Time to fetch all the exciting events happening
const getAllEvents = async (req, res) => {
    try {
        const { status, sport } = req.query;
        let filter = {};

        if (status) filter.status = status;
        if (sport) filter.sport = sport;

        const events = await Event.find(filter)
            .populate('createdBy', 'userName')
            .sort({ startTime: -1 });

        res.status(200).json({
            message: "Events fetched successfully",
            events
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to fetch events" });
    }
};

// Zoom in and grab the details for a specific event
const getEventById = async (req, res) => {
    try {
        const { eventId } = req.params;

        const event = await Event.findById(eventId)
            .populate('createdBy', 'userName email');

        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        res.status(200).json({
            message: "Event fetched successfully",
            event
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to fetch event" });
    }
};

// Someone scored! Let's update the scoreboard real quick
const updateScore = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { team, points, action } = req.body;

        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        if (team === 'team1') {
            event.team1.score += points;
        } else if (team === 'team2') {
            event.team2.score += points;
        }

        // Save this moment in history - gotta keep track of the action!
        event.eventHistory.push({
            timestamp: new Date(),
            action,
            team: team === 'team1' ? event.team1.name : event.team2.name,
            details: `${points} points added`
        });

        event.updatedAt = new Date();
        const updatedEvent = await event.save();

        // Blast the updated score to everyone watching - they'll love it!
        const io = req.app.get('io');
        io.to(`event_${eventId}`).emit('score_update', {
            eventId,
            team1: updatedEvent.team1,
            team2: updatedEvent.team2,
            eventHistory: updatedEvent.eventHistory
        });

        res.status(200).json({
            message: "Score updated successfully",
            event: updatedEvent
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to update score" });
    }
};

// The event status is changing - let's keep it fresh and current
const updateEventStatus = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { status } = req.body;

        const event = await Event.findByIdAndUpdate(
            eventId,
            { status, updatedAt: new Date() },
            { new: true }
        );

        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        // Let everyone know what's happening with this event
        const io = req.app.get('io');
        io.to(`event_${eventId}`).emit('event_status_update', {
            eventId,
            status: event.status
        });

        res.status(200).json({
            message: "Event status updated successfully",
            event
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to update event status" });
    }
};

// Every great moment needs a story - let's write it down!
const addEventHistory = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { action, team, details } = req.body;

        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        event.eventHistory.push({
            timestamp: new Date(),
            action,
            team,
            details
        });

        const updatedEvent = await event.save();

        // Share this exciting moment with all the fans watching!
        const io = req.app.get('io');
        io.to(`event_${eventId}`).emit('event_history_update', {
            eventId,
            eventHistory: updatedEvent.eventHistory
        });

        res.status(200).json({
            message: "Event history added successfully",
            event: updatedEvent
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to add event history" });
    }
};

// User wants to follow an event - let's add them to the fan club!
const followEvent = async (req, res) => {
    try {
        const { eventId } = req.params;
        const userId = req.user.userId;

        // First, make sure this event is real
        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ error: "Event not found" });
        }

        // Make sure they're not already a fan
        const existingFollow = await FollowedEvent.findOne({ userId, eventId });
        if (existingFollow) {
            return res.status(400).json({ error: "Already following this event" });
        }

        const followedEvent = new FollowedEvent({
            userId,
            eventId
        });

        await followedEvent.save();

        // Update follower count
        event.followersCount += 1;
        await event.save();

        // Broadcast follower count update
        const io = req.app.get('io');
        io.to(`event_${eventId}`).emit('followers_update', {
            eventId,
            followersCount: event.followersCount
        });

        res.status(201).json({
            message: "Event followed successfully",
            followedEvent
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to follow event" });
    }
};

// Time to say goodbye - user's leaving the fan club
const unfollowEvent = async (req, res) => {
    try {
        const { eventId } = req.params;
        const userId = req.user.userId;

        const followedEvent = await FollowedEvent.findOneAndDelete({ userId, eventId });

        if (!followedEvent) {
            return res.status(404).json({ error: "Not following this event" });
        }

        // Update follower count
        const event = await Event.findById(eventId);
        if (event) {
            event.followersCount = Math.max(0, event.followersCount - 1);
            await event.save();

            // Broadcast follower count update
            const io = req.app.get('io');
            io.to(`event_${eventId}`).emit('followers_update', {
                eventId,
                followersCount: event.followersCount
            });
        }

        res.status(200).json({
            message: "Event unfollowed successfully"
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to unfollow event" });
    }
};

// Let's find all the events this user is keeping an eye on
const getUserFollowedEvents = async (req, res) => {
    try {
        const userId = req.user.userId;

        const followedEvents = await FollowedEvent.find({ userId })
            .populate('eventId')
            .sort({ followedAt: -1 });

        // Filter out null events (in case events were deleted)
        const events = followedEvents
            .map(fe => fe.eventId)
            .filter(event => event !== null);

        res.status(200).json({
            message: "Followed events fetched successfully",
            events
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to fetch followed events" });
    }
};

// Is this user already part of this event's fan club?
const isFollowingEvent = async (req, res) => {
    try {
        const { eventId } = req.params;
        const userId = req.user.userId;

        const followedEvent = await FollowedEvent.findOne({ userId, eventId });

        res.status(200).json({
            isFollowing: !!followedEvent
        });
    } catch (err) {
        console.log(err);
        res.status(500).json({ error: "Failed to check follow status" });
    }
};

module.exports = {
    createEvent,
    getAllEvents,
    getEventById,
    updateScore,
    updateEventStatus,
    addEventHistory,
    followEvent,
    unfollowEvent,
    getUserFollowedEvents,
    isFollowingEvent
};
