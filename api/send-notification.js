// api/send-notification.js - UPDATED FOR FCM V1 API
import { initializeApp, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { getAuth } from 'firebase-admin/auth';

// Initialize Firebase Admin (only once)
let adminApp;
try {
  if (!adminApp) {
    // Service account credentials from environment variables
    const serviceAccount = {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
    };

    adminApp = initializeApp({
      credential: cert(serviceAccount)
    });
  }
} catch (error) {
  console.log('Admin already initialized or error:', error.message);
}

export default async function handler(req, res) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Only a signed-in user of this app may send. Set ALLOWED_UIDS
  // (comma separated) in Vercel to limit it to the two of you.
  try {
    const idToken = (req.headers.authorization || '').replace('Bearer ', '');
    const { uid } = await getAuth(adminApp).verifyIdToken(idToken);
    const allowed = process.env.ALLOWED_UIDS?.split(',').map((id) => id.trim());
    if (allowed && !allowed.includes(uid)) throw new Error('not allowed');
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { token, title, body, type } = req.body;

    // Validate input
    if (!token || !title || !body) {
      return res.status(400).json({ 
        error: 'Missing required fields: token, title, body' 
      });
    }

    console.log('📤 Sending FCM V1 notification:', { title, body, type });

    // Send using Firebase Admin SDK
    const message = {
      token: token,
      notification: {
        title: title,
        body: body
      },
      data: {
        type: type || 'general',
        timestamp: Date.now().toString()
      },
      webpush: {
        notification: {
          icon: '/web-app-manifest-192x192.png',
          requireInteraction: true,
          vibrate: [200, 100, 200]
        },
        fcmOptions: {
          link: 'https://our-story-app-silk.vercel.app'
        }
      },
      android: {
        priority: 'high',
        notification: {
          sound: 'default',
          channelId: 'our_story_notifications',
          icon: 'heart_icon',
          color: '#6B1D2E'
        }
      }
    };

    const messaging = getMessaging(adminApp);
    const response = await messaging.send(message);

    console.log('✅ FCM notification sent successfully:', response);
    return res.status(200).json({ 
      success: true, 
      messageId: response 
    });

  } catch (error) {
    console.error('❌ Server error:', error);
    return res.status(500).json({ success: false, error: 'Could not send' });
  }
}
