import React, { useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { people } from '../../lib/people';

/*
  Play tab: shows the Duo Arcade (public/arcade) inside the app.
  Paste the Realtime Database URL below: Firebase console > Build > Realtime Database, top of the Data tab.
*/
const RTDB_URL = 'https://our-story-app-330dd-default-rtdb.europe-west1.firebasedatabase.app';

// One shared room for the two of you. Must match the room name in database.rules.json.
const ROOM = 'ourstory';

const PlayTab = () => {
  const { currentUser } = useAuth();
  const frame = useRef(null);
  const { me, isZeyad } = people(currentUser);
  const ready = !RTDB_URL.includes('PASTE');

  const src = '/arcade/lobby.html?' +
    new URLSearchParams({ u: RTDB_URL, r: ROOM, n: me, p: currentUser.uid, c: isZeyad ? 'blue' : 'pink' }).toString();

  useEffect(() => {
    let alive = true;
    // Send a fresh Firebase login token into the arcade page. The arcade adds it to every database call.
    const sendToken = async (forceRefresh) => {
      const win = frame.current?.contentWindow;
      if (!alive || !win) return;
      try {
        const token = await currentUser.getIdToken(!!forceRefresh);
        win.postMessage({ type: 'duo-auth', token }, window.location.origin);
      } catch (e) {
        console.warn('Arcade token failed', e);
      }
    };
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'duo-need-auth') sendToken(!!e.data.expired);
    };
    window.addEventListener('message', onMessage);
    const timer = setInterval(() => sendToken(false), 30 * 60 * 1000); // tokens last 1 hour
    return () => {
      alive = false;
      window.removeEventListener('message', onMessage);
      clearInterval(timer);
    };
  }, [currentUser]);

  if (!ready) {
    return (
      <div className="index p-5 mt-3">
        <p className="title">The arcade needs one more step</p>
        <p className="meta mt-1">Create the Realtime Database in Firebase and paste its address into PlayTab.jsx. SETUP.md has the steps.</p>
      </div>
    );
  }

  return <iframe ref={frame} title="Play" src={src} allow="autoplay" className="play-frame" />;
};

export default PlayTab;
