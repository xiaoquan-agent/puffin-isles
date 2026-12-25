// config.js — world layout, palette, landmarks and the courier quest chain.
'use strict';
window.PI = window.PI || {};

PI.WORLD = {
  islandRadius: 172,
  waterLevel: 0,
  dayLengthSeconds: 300,
  palette: {
    grass: 0x7ecb6f, grassDark: 0x57a95e, sand: 0xf6dfae, rock: 0xb8a89a,
    sakura: 0xf7b8d0, water: 0x3fb6c9, road: 0xf3e3bd, roofRed: 0xe2603f,
    cream: 0xfff6e3, wood: 0xa9744f, leaf: 0x4da35f, pine: 0x2f7d5b
  }
};

// Named places the player can discover. x/z are world units, y comes from the terrain.
PI.LANDMARKS = [
  { id: 'post',     name: 'Post Office',   icon: '✉️', x: 0,    z: 58,   color: '#e2603f' },
  { id: 'harbor',   name: 'Sunny Harbor',  icon: '⚓', x: 104,  z: 78,   color: '#2b7fb8' },
  { id: 'windmill', name: 'Windmill Hill', icon: '🌾', x: -104, z: -18,  color: '#d99a2b' },
  { id: 'castle',   name: 'Castle Hill',   icon: '🏰', x: 2,    z: -112, color: '#7a5fb0' },
  { id: 'sakura',   name: 'Sakura Peak',   icon: '🌸', x: -68,  z: -84,  color: '#e56aa0' },
  { id: 'lighthouse', name: 'Lighthouse',  icon: '🗼', x: 168,  z: -118, color: '#d64545' },
  { id: 'farm',     name: 'Clover Farm',   icon: '🐑', x: -86,  z: 76,   color: '#4da35f' },
  { id: 'market',   name: 'Village Market', icon: '🧺', x: 26,  z: 84,   color: '#c96a2e' }
];
PI.landmarkById = function (id) { return PI.LANDMARKS.find(function (l) { return l.id === id; }); };

// Road network: a ring road plus spokes to every landmark, and the lighthouse bridge.
PI.ROADS = [
  { name: 'Ring Road', loop: true, points: [[0, 92], [58, 78], [96, 34], [104, -34], [72, -88], [8, -104], [-52, -86], [-96, -44], [-104, 18], [-72, 72], [-30, 94]] },
  { name: 'Harbor Road', points: [[8, 66], [48, 74], [82, 78], [104, 78]] },
  { name: 'Castle Road', points: [[0, 50], [-4, 6], [0, -48], [2, -104]] },
  { name: 'Windmill Lane', points: [[-14, 44], [-52, 14], [-84, -8], [-100, -16]] },
  { name: 'Sakura Trail', points: [[-6, -34], [-34, -60], [-60, -80]] },
  { name: 'Farm Lane', points: [[-16, 70], [-50, 76], [-80, 76]] },
  { name: 'Lighthouse Bridge', bridge: true, points: [[104, -34], [128, -70], [150, -98], [164, -114]] }
];

// Six deliveries that tour the whole island: pick up, drive or walk, hand over.
PI.QUESTS = [
  { from: 'post', to: 'harbor', npc: 'Captain Marina', parcel: 'a crate of fresh oranges',
    title: 'Oranges for the harbor', reward: 60 },
  { from: 'harbor', to: 'windmill', npc: 'Miller Bram', parcel: 'a sack of sea salt',
    title: 'Salt for the miller', reward: 80 },
  { from: 'windmill', to: 'castle', npc: 'Guard Pippa', parcel: 'a bag of warm flour',
    title: 'Flour for the castle kitchen', reward: 90 },
  { from: 'castle', to: 'sakura', npc: 'Keeper Yuki', parcel: 'a letter sealed with wax',
    title: 'A letter for Sakura Peak', reward: 110 },
  { from: 'sakura', to: 'lighthouse', npc: 'Keeper Tom', parcel: 'a new lantern wick',
    title: 'Across the bridge to the lighthouse', reward: 140 },
  { from: 'lighthouse', to: 'farm', npc: 'Farmer June', parcel: 'a bottle of lighthouse honey',
    title: 'Honey for Clover Farm', reward: 120 }
];

PI.NPC_LINES = {
  harbor: 'The ferry leaves at dusk — oranges first!',
  windmill: 'Mind the sails, little courier.',
  castle: 'The kitchen thanks you, brave puffin.',
  sakura: 'Petals fall, letters arrive. Perfect.',
  lighthouse: 'You crossed the whole isle for me!',
  farm: 'The sheep send their regards.',
  post: 'Another parcel? The isles never rest.'
};
