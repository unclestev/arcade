// The pack. Stats are 1..5 (speed, accel, handling, weight, off-road); looks are read by dogmodel.js.
// coat: base, under (chest/belly), and a pattern: solid | saddle | mask | husky | corgi | brindle | patch
// ears: flop (labs, retrievers) | drop (long) | up | bat | rose (half-folded) | puff
export const DOGS = [
  { id: 'golden', name: 'Golden Retriever', nick: 'Biscuit', kart: '#2f6fb3', trim: '#f4d35e', s: [3, 3, 4, 3, 3],
    coat: ['#d99a4a', '#edc384', 'solid'], ears: 'flop', earC: '#c07f34', size: 1.0, bulk: 1.0, muzzle: 1.0, tail: 'plume', fluff: 1 },
  { id: 'shepherd', name: 'German Shepherd', nick: 'Ranger', kart: '#3d5a3a', trim: '#e8dcc0', s: [4, 3, 3, 4, 3],
    coat: ['#b57a3f', '#d2a263', 'saddle', '#241d1a'], ears: 'up', earC: '#3a2c22', size: 1.06, bulk: 1.0, muzzle: 1.15, tail: 'plume' },
  { id: 'frenchie', name: 'French Bulldog', nick: 'Gus', kart: '#c8553d', trim: '#ffffff', s: [2, 5, 4, 2, 2],
    coat: ['#9b948c', '#d8d2c8', 'patch', '#e9e4da'], ears: 'bat', earC: '#8b847d', size: .8, bulk: 1.18, muzzle: .35, tail: 'nub', wide: 1.12 },
  { id: 'dachshund', name: 'Dachshund', nick: 'Pretzel', kart: '#7a4fa3', trim: '#ffd166', s: [2, 5, 5, 1, 2],
    coat: ['#8a3f1e', '#b4652f', 'solid'], ears: 'drop', earC: '#6d2f15', size: .76, bulk: .8, muzzle: 1.3, tail: 'whip' },
  { id: 'husky', name: 'Siberian Husky', nick: 'Koda', kart: '#2b8ea6', trim: '#f2f7fa', s: [4, 3, 3, 3, 4],
    coat: ['#59636d', '#f3f3f0', 'husky'], ears: 'up', earC: '#454e57', size: 1.0, bulk: .98, muzzle: 1.0, tail: 'curl', eye: '#7cc4ee', fluff: 1 },
  { id: 'corgi', name: 'Corgi', nick: 'Waffles', kart: '#e0a526', trim: '#6b2d1a', s: [2, 5, 4, 1, 3],
    coat: ['#d0833a', '#fbf4e8', 'corgi'], ears: 'bat', earC: '#c07430', size: .8, bulk: 1.02, muzzle: .85, tail: 'nub' },
  { id: 'poodle', name: 'Poodle', nick: 'Duchess', kart: '#d65f8c', trim: '#fdf0f5', s: [3, 4, 4, 2, 2],
    coat: ['#f1e7da', '#f8f1e7', 'solid'], ears: 'puff', earC: '#e6d8c6', size: .96, bulk: .84, muzzle: 1.12, tail: 'pom', curly: 1 },
  { id: 'pitbull', name: 'Pit Bull', nick: 'Tank', kart: '#33405c', trim: '#ff7f50', s: [4, 3, 2, 4, 3],
    coat: ['#6f7f8f', '#e6e8ea', 'patch', '#eef0f1'], ears: 'rose', earC: '#5f6e7d', size: .97, bulk: 1.16, muzzle: .78, tail: 'whip', wide: 1.12 },
  { id: 'yellowlab', name: 'Yellow Lab', nick: 'Sunny', kart: '#3f9b57', trim: '#fff3c4', s: [3, 3, 3, 4, 4],
    coat: ['#e8cd95', '#f6e6c2', 'solid'], ears: 'flop', earC: '#d6b472', size: 1.0, bulk: 1.05, muzzle: .98, tail: 'otter' },
  { id: 'blacklab', name: 'Black Lab', nick: 'Shadow', kart: '#d9a21b', trim: '#20242a', s: [4, 3, 3, 3, 4],
    coat: ['#1d1d21', '#2a2a30', 'solid'], ears: 'flop', earC: '#141417', size: 1.0, bulk: 1.05, muzzle: .98, tail: 'otter' },
  { id: 'smokelab', name: 'Smoke Lab', nick: 'Ash', kart: '#b8433b', trim: '#e9ecef', s: [3, 4, 3, 3, 4],
    coat: ['#5d6066', '#73777e', 'solid'], ears: 'flop', earC: '#4b4e54', size: 1.0, bulk: 1.05, muzzle: .98, tail: 'otter', eye: '#c79a4a' },
  { id: 'mutt', name: 'Brindle Mutt', nick: 'Tiger', note: 'Husky, German Shepherd, Staffie and Pit Bull', kart: '#4a9c8c', trim: '#f6b042', s: [4, 4, 4, 2, 3],
    coat: ['#96673c', '#b98b5a', 'brindle', '#2c1f18'], ears: 'rose', earC: '#3a2a20', size: .96, bulk: .82, muzzle: .96, tail: 'whip', lean: 1 },
  { id: 'mastiff', name: 'English Mastiff', nick: 'Moose', kart: '#6a4a34', trim: '#f0c98b', s: [5, 1, 2, 5, 4],
    coat: ['#d1a566', '#ddb87f', 'mask', '#2b2320'], ears: 'flop', earC: '#2b2320', size: 1.24, bulk: 1.24, muzzle: .72, tail: 'otter', wide: 1.14, jowl: 1 },
  { id: 'boxer', name: 'Boxer', nick: 'Rocky', kart: '#33548c', trim: '#c9402f', s: [4, 4, 3, 3, 2],
    coat: ['#8a4f2c', '#f0ebe0', 'mask', '#1d1614'], ears: 'flop', earC: '#6d3c20', size: 1.02, bulk: 1.0, muzzle: .6, tail: 'nub', wide: 1.05, jowl: 1 },
  // earned with medals (js/progress.js)
  { id: 'bulldog', name: 'American Bulldog', nick: 'Diesel', kart: '#7d2432', trim: '#e9d9a8', s: [4, 2, 2, 5, 3],
    coat: ['#eeeae2', '#f6f2ea', 'patch', '#8a5a36'], ears: 'rose', earC: '#8a5a36', size: 1.06, bulk: 1.2, muzzle: .7, tail: 'whip', wide: 1.14, jowl: 1 },
];
export const dogIndex = id => Math.max(0, DOGS.findIndex(d => d.id === id));
