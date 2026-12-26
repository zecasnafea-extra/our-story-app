import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Auth from './components/Auth/Auth';
import Navigation from './components/Navigation/Navigation';
import NotificationBell from './components/NotificationBell/NotificationBell';
import Home from './components/Pages/Home';
import Watch from './components/Pages/Watch';
import Dates from './components/Pages/Dates';
import Journey from './components/Pages/Journey';
import Wishes from './components/Pages/Wishes';
import Cycle from './components/Pages/Cycle';

const pages = {
  home: ['Our Story', Home], watch: ['Watch & Play', Watch], dates: ['Dates', Dates],
  journey: ['Journey', Journey], wishes: ['Wish jar', Wishes], cycle: ['Cycle', Cycle],
};

const AppContent = () => {
  const { currentUser } = useAuth();
  const [tab, setTab] = useState('home');
  if (!currentUser) return <Auth />;
  const [title, Page] = pages[tab];
  const go = (next) => { setTab(next); window.scrollTo(0, 0); };
  return (
    <>
      <header className="topbar">
        <div>
          <h1>{title}</h1>
          <div id="header-actions" className="flex gap-2" />
          <NotificationBell />
        </div>
      </header>
      <main className="page"><Page go={go} /></main>
      <Navigation active={tab} go={go} />
    </>
  );
};

const App = () => <AuthProvider><AppContent /></AuthProvider>;

export default App;
