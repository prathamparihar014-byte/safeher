import { Journey } from '../models/Journey.js';
import { User } from '../models/User.js';
import { createSosAlertForUser } from './alerts.controller.js';

export async function startJourney(req, res, next) {
  try {
    const { destination, durationMinutes } = req.body;
    await Journey.updateMany(
      { user: req.user._id, status: 'active' },
      { $set: { status: 'cancelled' } }
    );

    const startedAt = new Date();
    const expectedArrivalAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);

    const journey = await Journey.create({
      user: req.user._id,
      destination,
      durationMinutes,
      startedAt,
      expectedArrivalAt,
      status: 'active',
    });

    return res.status(201).json({ success: true, journey });
  } catch (err) {
    next(err);
  }
}

export async function getActiveJourney(req, res, next) {
  try {
    const journey = await Journey.findOne({ user: req.user._id, status: 'active' }).sort({
      createdAt: -1,
    });
    return res.json({ success: true, journey });
  } catch (err) {
    next(err);
  }
}

export async function checkInJourney(req, res, next) {
  try {
    const { id } = req.params;
    const journey = await Journey.findOne({ _id: id, user: req.user._id, status: 'active' });
    if (!journey) {
      return res.status(404).json({ success: false, message: 'Active journey not found' });
    }
    journey.status = 'checked_in';
    journey.checkedInAt = new Date();
    await journey.save();
    return res.json({ success: true, journey });
  } catch (err) {
    next(err);
  }
}

export async function cancelJourney(req, res, next) {
  try {
    const { id } = req.params;
    const journey = await Journey.findOne({ _id: id, user: req.user._id, status: 'active' });
    if (!journey) {
      return res.status(404).json({ success: false, message: 'Active journey not found' });
    }
    journey.status = 'cancelled';
    await journey.save();
    return res.json({ success: true, journey });
  } catch (err) {
    next(err);
  }
}

export async function checkOverdueJourneys() {
  try {
    const overdue = await Journey.find({
      status: 'active',
      expectedArrivalAt: { $lte: new Date() },
    });

    for (const journey of overdue) {
      const user = await User.findById(journey.user);
      if (!user || user.isBlocked) {
        journey.status = 'cancelled';
        await journey.save();
        continue;
      }

      const sosResult = await createSosAlertForUser({
        user,
        triggerType: 'journey',
        silent: user.silentSos,
      });

      journey.status = 'sos_triggered';
      journey.alert = sosResult.alert._id;
      await journey.save();
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Overdue journey check error:', err.message);
    }
  }
}
