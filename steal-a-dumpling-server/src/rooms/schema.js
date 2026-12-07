import { Schema, MapSchema, defineTypes } from '@colyseus/schema';

export class PlayerState extends Schema {
  constructor() {
    super();
    this.userId = '';
    this.name = '';
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.ry = 0;
    this.anim = 'idle';
    this.avatar = '{}'; // JSON of Legion.SDK.avatar.getEquipped()
    this.props = '{}';  // JSON of Legion.SDK.avatar.getProportions()
    this.plot = -1;
    this.carried = '[]'; // JSON [{ type, luck, size }]
    this.pad = '[]';     // JSON [{ type, luck }] eggs waiting on the drop pad
    this.stage = 'idle'; // shredding | launch | growing | ready | hatching | idle
    this.eggType = '';
    this.eggLuck = 1;
    this.pets = '[]';    // JSON [{ id, cash }], the pets shown in the pen (and earning)
    this.cash = 0;
    this.income = 0;     // $ per second
    this.speed = 0;
    this.allPets = '[]';  // JSON [{ uid, id, cash, egg }] every pet the player owns (pets panel)
    this.trail = '';      // the trail streaming behind the player
    this.emote = '';      // 'emoteId:n' - a new value plays that emote on this player for everyone
    this.tread = 1;       // treadmill level, 1..6
    this.frame = 1;       // frame level, 1..6 (its own upgrade board)
    this.boxes = '[]';    // JSON [{ id, type, zone, lx, lz, size, left }] dumpling boxes growing in the frame
    this.meta = '{}';     // JSON: passes, potions, slots, index, rebirths, timers (see progress.metaOf)
  }
}
defineTypes(PlayerState, {
  userId: 'string',
  name: 'string',
  x: 'float32',
  y: 'float32',
  z: 'float32',
  ry: 'float32',
  anim: 'string',
  avatar: 'string',
  props: 'string',
  plot: 'int8',
  carried: 'string',
  pad: 'string',
  stage: 'string',
  eggType: 'string',
  eggLuck: 'float32',
  pets: 'string',
  cash: 'number',
  income: 'number',
  speed: 'number',
  allPets: 'string',
  meta: 'string',
  trail: 'string',
  emote: 'string',
  tread: 'uint8',
  frame: 'uint8',
  boxes: 'string',
});

export class TreeState extends Schema {
  constructor(hp = 0) {
    super();
    this.hp = hp;
    this.back = 0; // seconds until a hatched egg's nest grows a new egg (0 while one stands there)
  }
}
defineTypes(TreeState, { hp: 'number', back: 'number' });

export class GroundEgg extends Schema {
  constructor({ type, luck, size = 1, x, z, ox = x, oz = z, pet = '', src = '' }) {
    super();
    this.type = type;
    this.pet = pet; // JSON of the pet that hatched (an item from a hatched giant egg), or ''
    this.luck = luck;
    this.size = size; // bigger trees drop bigger eggs
    this.x = x;
    this.z = z;
    this.ox = ox; // where it flew from
    this.oz = oz;
    this.src = src; // 'steamer': came out of the Dumpling Steamer (stays longer, jumps out of its top)
  }
}
defineTypes(GroundEgg, { type: 'string', pet: 'string', luck: 'float32', size: 'float32', x: 'float32', z: 'float32', ox: 'float32', oz: 'float32', src: 'string' });

export class AnimalState extends Schema {
  constructor(type, x, z) {
    super();
    this.type = type;
    this.x = x;
    this.z = z;
    this.ry = 0;
    this.mood = 'idle';  // idle | alert | chase | return
    this.target = '';    // sessionId being chased
    this.carrying = '';  // egg type taken from a player
  }
}
defineTypes(AnimalState, {
  type: 'string', x: 'float32', z: 'float32', ry: 'float32', mood: 'string', target: 'string', carrying: 'string',
});

export class StartingPlaceState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
    this.trees = new MapSchema();
    this.eggs = new MapSchema();
    this.animals = new MapSchema();
    this.weather = 'day';   // day | night (changes every WEATHER.switchMs)
    this.weatherLeft = 0;   // seconds until it changes
    this.curfew = 0;        // before a change: 1 = everyone stops and is sent home, 2 = the wall closes the track
    this.steamerLeft = 0;   // seconds until the Dumpling Steamer's next batch
    this.steamerReady = 0;  // dumplings from its last batch still lying there
  }
}
defineTypes(StartingPlaceState, {
  players: { map: PlayerState },
  trees: { map: TreeState },
  eggs: { map: GroundEgg },
  animals: { map: AnimalState },
  weather: 'string',
  weatherLeft: 'uint16',
  curfew: 'uint8',
  steamerLeft: 'uint16',
  steamerReady: 'uint8',
});
