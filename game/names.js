// Ники соперников: каждую гонку новые, без повторов и без ника самого игрока. До 11 знаков, чтобы влезали в список и над машиной
const L = `Vortex NightFox Zer0 Kaiser Ghosty Drifta Blaze Raptor Nova Venom Joker Falcon Turbo88 Shadow Neon Viper Rocket Loki Cobra Maverick
Storm Phoenix Jinx Rogue Hunter Ace Diesel Titan Yakuza Samurai Ronin Kitsune Akira Tokyo13 Midnight Redline Apex Boost V12 Slider
xKiller ProGamer NoBrakes Skyline GTR34 Supra Havoc Chaos Reaper Wolf Tiger Panther Lynx Shark Orca Hawk Onyx Cyber Pixel Glitch
Bandit Bullet Magnum Ranger Spartan Viking Thor Odin Zeus Hades Apollo Ares Draco Cipher Matrix Quantum Pulse Echo Frost Icey
Lava Inferno Napalm Tornado Thunder Flash Bolt Sonic Dash Rush Speedy Nitro King Prince Duke Boss99 Legend OG_Drift MadMax Snake
Speedster Asphalt Burnout Hyper Omega Alpha Delta Sigma Zeta Kilo Bravo Tango Sierra Oscar Luna Stella Ruby Jade Amber Roxy
Lexa Mia_GG Kira Nyx Raven Scarlet Vega Aura Pixie Zoe`.split(/\s+/);
export const nicks = (n, me = '') => {
  const A = L.filter(x => x.toLowerCase() !== me.toLowerCase());
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (A.length - i));
    [A[i], A[j]] = [A[j], A[i]];
  }
  return A.slice(0, n);
};
