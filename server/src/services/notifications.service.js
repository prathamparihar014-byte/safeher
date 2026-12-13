import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';

let mailTransporter = null;
if (env.smtp.host && env.smtp.user && env.smtp.pass) {
  mailTransporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

const pushEnabled = Boolean(env.vapid.publicKey && env.vapid.privateKey);
if (pushEnabled) {
  webpush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
}

export function buildWhatsAppShareUrl({ userName, trackingUrl }) {
  const text = encodeURIComponent(
    `SOS ALERT from ${userName} via SafeHer! Track live location here: ${trackingUrl}`
  );
  return `https://wa.me/?text=${text}`;
}

export async function notifyTrustedContacts({ alert, user, contacts, trackingUrl }) {
  const results = [];

  for (const contact of contacts) {
    const channels = ['in_app'];

    // Web Push
    if (pushEnabled) {
      try {
        const subs = await PushSubscription.find({ user: contact._id });
        for (const sub of subs) {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            JSON.stringify({
              title: `SOS Alert from ${user.name}!`,
              body: `Trigger: ${alert.triggerType}. Tap to view live location & stream.`,
              url: `/guardian?alert=${alert._id}`,
              alertId: String(alert._id),
            })
          );
        }
        if (subs.length > 0) channels.push('push');
      } catch {
        // Ignore stale subscriptions
      }
    }

    // Email
    if (mailTransporter && contact.email) {
      try {
        await mailTransporter.sendMail({
          from: env.smtp.from,
          to: contact.email,
          subject: `URGENT SOS Alert from ${user.name} (SafeHer)`,
          text: `${user.name} triggered an SOS (${alert.triggerType}). Live tracking link: ${trackingUrl}`,
          html: `<p><strong>${user.name}</strong> triggered an SOS alert (<em>${alert.triggerType}</em>).</p><p><a href="${trackingUrl}">Open Live Tracking Link</a></p>`,
        });
        channels.push('email');
      } catch {
        // Non-blocking email failure
      }
    }

    // Optional Twilio SMS behind env flag
    if (env.twilio.enabled && contact.phone && env.twilio.accountSid && env.twilio.authToken) {
      channels.push('sms_queued');
    }

    results.push({
      user: contact._id,
      name: contact.name,
      channels,
    });
  }

  return results;
}
