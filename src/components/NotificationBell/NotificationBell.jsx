import React, { useCallback, useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { db, messaging, VAPID_KEY } from '../../firebase/config';
import { useAuth } from '../../contexts/AuthContext';
import { people } from '../../lib/people';
import { Empty, Sheet } from '../ui';

const supported = () => 'Notification' in window && !!messaging;

const NotificationBell = () => {
  const { currentUser } = useAuth();
  const { me } = people(currentUser);
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState(() => (supported() ? Notification.permission : 'unsupported'));

  useEffect(() => onSnapshot(
    query(collection(db, 'notifications'), where('to', '==', me), orderBy('createdAt', 'desc'), limit(10)),
    (s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    console.error,
  ), [me]);

  const register = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
      await setDoc(doc(db, 'fcmTokens', currentUser.uid), { token, user: me, updatedAt: serverTimestamp() });
    } catch (error) {
      console.error('Could not set up notifications:', error);
    }
  }, [currentUser, me]);

  useEffect(() => { if (permission === 'granted') register(); }, [permission, register]);

  const unread = list.filter((n) => !n.read);
  const read = (n) => updateDoc(doc(db, 'notifications', n.id), { read: true }).catch(console.error);

  return (
    <>
      <button type="button" className="icon-btn relative" aria-label={`Notifications, ${unread.length} unread`} onClick={() => setOpen(true)}>
        <Bell size={22} strokeWidth={1.6} />
        {unread.length > 0 && <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-berry" />}
      </button>
      {open && (
        <Sheet title="Notifications" onClose={() => setOpen(false)}>
          {permission === 'default' && <button type="button" className="btn w-full mb-3" onClick={async () => setPermission(await Notification.requestPermission())}>Turn on notifications</button>}
          {unread.length > 0 && <button type="button" className="btn-quiet mb-3" onClick={() => unread.forEach(read)}>Mark all read</button>}
          <div className="grid gap-2">
            {list.map((n) => (
              <button type="button" key={n.id} className={`index text-left p-3 ${n.read ? 'opacity-70' : ''}`} onClick={() => read(n)}>
                <span className="title flex items-center gap-2">{!n.read && <i className="w-2 h-2 rounded-full bg-berry" aria-label="Unread" />}{n.title}</span>
                <span className="meta block">{n.body}</span>
              </button>
            ))}
          </div>
          {!list.length && <Empty>Nothing yet.</Empty>}
        </Sheet>
      )}
    </>
  );
};

export default NotificationBell;
