import React from 'react';
import { Film, Gamepad2, Heart, Home } from 'lucide-react';

// Lucide has no jar or winding path in this version, so these two are drawn to match it.
const line = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Path = ({ size }) => <svg width={size} height={size} {...line}><circle cx="18" cy="5" r="2" /><circle cx="6" cy="19" r="2" /><path d="M16 5H8.5a3.5 3.5 0 0 0 0 7h7a3.5 3.5 0 0 1 0 7H8" /></svg>;
const Jar = ({ size }) => <svg width={size} height={size} {...line}><path d="M8 3h8M9 3v3M15 3v3M9 6c-2 1-3 2-3 4v9a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-9c0-2-1-3-3-4z" /><path d="m12 11 1 2 2 .3-1.5 1.5.4 2.2-1.9-1-1.9 1 .4-2.2-1.5-1.5 2-.3z" /></svg>;

const tabs = [['home', 'Home', Home], ['watch', 'Watch', Film], ['play', 'Play', Gamepad2], ['dates', 'Dates', Heart], ['journey', 'Journey', Path], ['wishes', 'Wishes', Jar]];

const Navigation = ({ active, go }) => (
  <nav className="nav">
    {tabs.map(([id, label, Icon]) => (
      <button type="button" key={id} aria-current={active === id ? 'page' : undefined} onClick={() => go(id)}>
        <Icon size={22} strokeWidth={1.6} /><span>{label}</span>
      </button>
    ))}
  </nav>
);

export default Navigation;
