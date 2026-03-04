import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Lobby from './pages/Lobby';
import Game from './pages/Game';
import GMView from './pages/GMView';
import Admin from './pages/Admin';

export default function App() {
  return (
    <div className="min-h-screen bg-midnight text-white">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lobby/:code" element={<Lobby />} />
        <Route path="/game/:code" element={<Game />} />
        <Route path="/game/:code/gm" element={<GMView />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </div>
  );
}
