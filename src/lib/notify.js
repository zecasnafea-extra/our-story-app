import { addDoc, collection, getDocs, limit, query, serverTimestamp, where } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { people } from './people';

// Tell the other person. Never throws: a failed notification must not look like a failed save.
export const notify = async (title, body, type = 'general') => {
  try {
    const user = auth.currentUser;
    const { me, partner } = people(user);
    await addDoc(collection(db, 'notifications'), { to: partner, from: me, title, body, type, read: false, createdAt: serverTimestamp() });
    const found = await getDocs(query(collection(db, 'fcmTokens'), where('user', '==', partner), limit(1)));
    if (found.empty) return;
    await fetch('/api/send-notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ token: found.docs[0].data().token, title, body, type }),
    });
  } catch (error) {
    console.error('Notification not sent:', error);
  }
};
