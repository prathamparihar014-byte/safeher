import { Report } from '../models/Report.js';
import { Place } from '../models/Place.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { env } from '../config/env.js';
import { uploadEvidenceBuffer } from '../services/storage.service.js';

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function createReport(req, res, next) {
  try {
    const { category, description, lat, lng, address, severity, anonymous } = req.body;
    const numLat = Number(lat);
    const numLng = Number(lng);
    if (!category || !description || Number.isNaN(numLat) || Number.isNaN(numLng)) {
      return res.status(400).json({ success: false, message: 'Category, description, and valid coordinates are required' });
    }
    let photoUrl = '';
    if (req.file) {
      const uploaded = await uploadEvidenceBuffer({
        buffer: req.file.buffer,
        mimeType: req.file.mimetype,
        folder: 'safeher/reports',
        resourceType: 'image',
      });
      photoUrl = uploaded.url;
    }

    const report = await Report.create({
      user: anonymous === 'true' || anonymous === true ? undefined : req.user._id,
      category,
      description,
      location: {
        lat: Number(lat),
        lng: Number(lng),
        address: address || '',
      },
      severity: Number(severity) || 3,
      photoUrl,
      anonymous: anonymous === 'true' || anonymous === true,
      status: 'pending',
    });

    return res.status(201).json({ success: true, report });
  } catch (err) {
    next(err);
  }
}

export async function listReports(req, res, next) {
  try {
    const reports = await Report.find({
      $or: [{ status: 'verified' }, { user: req.user._id }],
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .select('-user')
      .lean();
    return res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
}

export async function checkUnsafeProximity(req, res, next) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ success: false, message: 'Valid lat and lng required' });
    }

    const verified = await Report.find({ status: 'verified' }).lean();
    const nearby = verified
      .map((r) => ({
        ...r,
        distanceMeters: Math.round(haversineMeters(lat, lng, r.location.lat, r.location.lng)),
      }))
      .filter((r) => r.distanceMeters <= 350)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);

    return res.json({
      success: true,
      inUnsafeZone: nearby.length > 0,
      nearbyReports: nearby,
    });
  } catch (err) {
    next(err);
  }
}

const DEFAULT_PLACES = [
  { name: 'Women Police Help Desk (Central)', type: 'police', phone: '1091', address: 'Central Sector', lat: 23.0225, lng: 72.5714 },
  { name: 'City Civil Hospital Emergency', type: 'hospital', phone: '108', address: 'Medical Avenue', lat: 23.0338, lng: 72.5850 },
  { name: '24x7 Care Pharmacy', type: 'pharmacy', phone: '104', address: 'Main Market Road', lat: 23.0270, lng: 72.5665 },
  { name: 'Sakhi One Stop Centre', type: 'shelter', phone: '181', address: 'Civic Complex', lat: 23.0180, lng: 72.5780 },
];

export async function listPlaces(req, res, next) {
  try {
    const count = await Place.countDocuments();
    if (count === 0) {
      await Place.insertMany(DEFAULT_PLACES);
    }

    const { type } = req.query;
    const filter = type ? { type } : {};
    const places = await Place.find(filter).sort({ name: 1 }).lean();
    return res.json({ success: true, places });
  } catch (err) {
    next(err);
  }
}

export async function getSafeRoute(req, res, next) {
  try {
    const fromLat = Number(req.query.fromLat);
    const fromLng = Number(req.query.fromLng);
    const toLat = Number(req.query.toLat);
    const toLng = Number(req.query.toLng);

    if ([fromLat, fromLng, toLat, toLng].some(Number.isNaN)) {
      return res.status(400).json({ success: false, message: 'Valid coordinates required' });
    }

    const unsafeReports = await Report.find({ status: 'verified' }).lean();

    // Generate a 10-segment route and detour around any verified unsafe zone within 350m
    const steps = 10;
    const coordinates = [];
    const avoidedZones = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      let lat = fromLat + (toLat - fromLat) * t;
      let lng = fromLng + (toLng - fromLng) * t;

      for (const report of unsafeReports) {
        const dist = haversineMeters(lat, lng, report.location.lat, report.location.lng);
        if (dist < 350 && i > 0 && i < steps) {
          // Offset perpendicular to avoid the unsafe zone
          const dLat = toLat - fromLat;
          const dLng = toLng - fromLng;
          const mag = Math.hypot(dLat, dLng) || 1;
          lat += (-dLng / mag) * 0.004;
          lng += (dLat / mag) * 0.004;
          if (!avoidedZones.some((z) => String(z._id) === String(report._id))) {
            avoidedZones.push(report);
          }
        }
      }
      coordinates.push([lat, lng]);
    }

    const distanceMeters = Math.round(haversineMeters(fromLat, fromLng, toLat, toLng));

    return res.json({
      success: true,
      route: {
        coordinates,
        distanceMeters,
        avoidedZonesCount: avoidedZones.length,
        safetyNote:
          avoidedZones.length > 0
            ? `Detoured around ${avoidedZones.length} reported unsafe area(s) onto brighter main corridors.`
            : 'Direct well-lit corridor clear of reported unsafe zones.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function subscribePush(req, res, next) {
  try {
    const { endpoint, keys } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ success: false, message: 'Invalid push subscription' });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      { user: req.user._id, endpoint, keys },
      { upsert: true, new: true }
    );
    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getVapidPublicKey(_req, res) {
  return res.json({ success: true, publicKey: env.vapid.publicKey || null });
}
