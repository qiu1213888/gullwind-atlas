// The festival errand chain: five linked tasks across the whole valley.
// Each stage names its target on the map; collecting stages spawn pickups.
import { landmark } from './world.js';

export const SHELLS = [
  { x: 3190, y: 1120 }, { x: 3260, y: 1420 },
  { x: 3150, y: 1680 }, { x: 3070, y: 1240 },
];
export const CRYSTALS = [
  { x: 2020, y: 620 }, { x: 2240, y: 600 }, { x: 2360, y: 830 },
  { x: 2410, y: 1080 }, { x: 1930, y: 760 },
];

export const STAGES = [
  {
    title: 'A Parcel for the Light',
    text: 'Collect the festival parcel from the Bramblewick post table.',
    target: { x: 770, y: 1690 }, place: 'Bramblewick Village', kind: 'interact',
    verb: 'Take the parcel', reward: 0,
    done: 'Parcel in your satchel. The buggy by the well is yours — press E beside it.',
  },
  {
    title: 'A Parcel for the Light',
    text: 'Drive the parcel east to the keeper at Gullwind Lighthouse.',
    target: { x: 3160, y: 900 }, place: 'Gullwind Lighthouse', kind: 'interact',
    verb: 'Deliver the parcel', reward: 40,
    done: 'Keeper Maren beams: “Tide-glass for the festival lanterns, if you would!”',
  },
  {
    title: 'Tide-Glass for the Lanterns',
    text: 'Gather 4 pieces of tide-glass along the shore south of the light.',
    place: 'the Gullwind shore', kind: 'collect', items: SHELLS, itemName: 'tide-glass',
    reward: 0, done: 'Four pieces glow in your satchel. Pinewatch Tower next.',
  },
  {
    title: 'Tide-Glass for the Lanterns',
    text: 'Carry the tide-glass to Alchemist Rue at Pinewatch Tower.',
    target: { x: 1260, y: 700 }, place: 'Pinewatch Tower', kind: 'interact',
    verb: 'Hand over the tide-glass', reward: 55,
    done: 'Rue trades you a charm: “Ember crystals from Cinderpeak will light them.”',
  },
  {
    title: 'Ember Crystals',
    text: 'Gather 5 ember crystals on the Cinderpeak slopes and falls path.',
    place: 'Cinderpeak Lookout', kind: 'collect', items: CRYSTALS, itemName: 'ember crystal',
    reward: 0, done: 'The crystals hum warmly. Home to Bramblewick for the festival!',
  },
  {
    title: 'Light the Festival',
    text: 'Return to the festival bell in Bramblewick Village and ring in dusk.',
    target: { x: 700, y: 1800 }, place: 'Bramblewick Village', kind: 'interact',
    verb: 'Ring the festival bell', reward: 80,
    done: 'Lanterns bloom over Bramblewick. The valley is yours to roam.',
  },
];

export function stageTarget(stage, collected) {
  if (!stage) return null;
  if (stage.kind === 'collect') {
    const left = stage.items.filter((_, i) => !collected.has(i));
    return left[0] || stage.items[0];
  }
  return stage.target;
}

export const NPCS = [
  { name: 'Postmistress Wren', x: 745, y: 1660, home: [745, 1660], color: '#c95d7a', line: 'Parcel for the light, dear. Mind the bridge geese.' },
  { name: 'Keeper Maren', x: 3135, y: 925, home: [3135, 925], color: '#3e6f9e', line: 'The light turns, the gulls gossip. All is well.' },
  { name: 'Alchemist Rue', x: 1235, y: 725, home: [1235, 725], color: '#6a4f9e', line: 'Tide-glass and ember make a lantern that never sulks.' },
  { name: 'Farmer Tobin', x: 1180, y: 2085, home: [1180, 2085], color: '#7a9e43', line: 'Borrow the bicycle any time. Bell works, brakes mostly.' },
  { name: 'Fisher Alba', x: 3010, y: 1910, home: [3010, 1910], color: '#d08a3e', line: 'Saffron Quay sells the best plum jam in the valley.' },
  { name: 'Miller Bram', x: 1470, y: 1515, home: [1470, 1515], color: '#8a6a4a', line: 'Stonearch Bridge has stood four hundred years. Give or take.' },
  { name: 'Child Pip', x: 655, y: 1835, home: [655, 1835], color: '#e0b13e', line: 'I counted nine sheep and one very suspicious cloud.' },
  { name: 'Shepherd Noor', x: 950, y: 1960, home: [950, 1960], color: '#4f9e8a', line: 'The flock knows every road better than the map does.' },
];

export const VEHICLES = [
  { id: 'buggy', name: 'Post Buggy', x: 815, y: 1785, angle: -0.4, color: '#c23b2e', topSpeed: 430, accel: 300 },
  { id: 'bicycle', name: 'Farm Bicycle', x: 1125, y: 2165, angle: 0.5, color: '#2e7a8c', topSpeed: 265, accel: 210 },
];

export function placeName(x, y) {
  let best = null, bd = 460;
  for (const l of [landmark('village'), landmark('farm'), landmark('bridge'), landmark('tower'),
    landmark('peak'), landmark('falls'), landmark('lighthouse'), landmark('port'), landmark('lake')]) {
    const d = Math.hypot(l.x - x, l.y - y);
    if (d < bd) { bd = d; best = l.name; }
  }
  return best || 'the Gullwind valley';
}
