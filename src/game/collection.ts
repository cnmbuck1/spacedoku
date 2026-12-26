// Alien collection (Chris, 2026-12-08). Every ten levels a new species of alien hides under the crystals: levels
// 1–10 are Blips, 11–20 the next species, and so on, so clearing each boss (every 10th level) discovers the next one.
// Every alien the player finds is counted toward its species in the gallery. All designs are drawn in code from a
// few original traits (src/render/crystal.ts drawAlien). No DOM here, so it is unit tested.

import type { AlienLook } from '../render/crystal';

export interface Species { name: string; blurb: string; look?: AlienLook }

/** A hundred and forty species, one per block of ten levels (1400 levels). Species 0, Blip, is the original alien. */
export const SPECIES: Species[] = [
  { name: 'Blip', blurb: 'The first alien anyone found. Curious, friendly, always waving.' },
  { name: 'Zuzu', blurb: 'Two eyes, twice the curiosity.', look: { body: ['#E4F2FF', '#8FC4FF', '#3F72B8'], eyes: 2, antenna: 'bobble', tip: '#FFE48A' } },
  { name: 'Pip', blurb: 'Tiny horns, big heart.', look: { body: ['#FFE6F2', '#FF9CCB', '#B4497F'], eyes: 1, antenna: 'horns', tip: '#FFF3C4' } },
  { name: 'Orbo', blurb: 'Wide as a moon and just as calm.', look: { body: ['#FFF2D6', '#FFC86B', '#B27A1E'], eyes: 2, antenna: 'single', tip: '#7DF0FF', wide: 1.22 } },
  { name: 'Trill', blurb: 'Sees in three directions at once.', look: { body: ['#EEE4FF', '#B79BFF', '#6646B8'], eyes: 3, antenna: 'none' } },
  { name: 'Moss', blurb: 'Grows a little every time it naps.', look: { body: ['#E9FFD6', '#A6E07A', '#527F2E'], eyes: 2, antenna: 'curl', tip: '#FFB2D9', spots: true } },
  { name: 'Fizz', blurb: 'Hums when it is happy, which is always.', look: { body: ['#D9FFFB', '#6FE6DA', '#22877F'], eyes: 1, antenna: 'stalks', tip: '#FFFFFF' } },
  { name: 'Ember', blurb: 'Warm to the touch, warmer to friends.', look: { body: ['#FFE4D6', '#FF9466', '#B4472A'], eyes: 2, antenna: 'horns', tip: '#FFE48A', ears: true } },
  { name: 'Nim', blurb: 'Listens with its pointy ears.', look: { body: ['#F1F4F8', '#C3CCD8', '#6D7889'], eyes: 1, antenna: 'none', ears: true } },
  { name: 'Quark', blurb: 'Small, quick and impossible to pin down.', look: { body: ['#FFFBD6', '#F4E36B', '#9C8A1F'], eyes: 3, antenna: 'single', tip: '#FF8FB4' } },
  { name: 'Lumo', blurb: 'Glows softly in the dark.', look: { body: ['#E0FFF1', '#7BF0B9', '#2C9466'], eyes: 2, antenna: 'stalks', tip: '#FFF3C4', spots: true } },
  { name: 'Brix', blurb: 'Sturdy, square-ish and proud of it.', look: { body: ['#F4E7DD', '#C9A48A', '#7A5640'], eyes: 2, antenna: 'horns', tip: '#E8F7FF', wide: 1.18 } },
  { name: 'Vela', blurb: 'Sails between crystals on solar wind.', look: { body: ['#E6EEFF', '#9DB2FF', '#4A5DBF'], eyes: 1, antenna: 'curl', tip: '#7DF0FF', ears: true } },
  { name: 'Mochi', blurb: 'Soft, round and a little sleepy.', look: { body: ['#FFF0F4', '#FFC2D2', '#C1738A'], eyes: 2, antenna: 'none', wide: 1.25, blush: 'rgba(255,110,150,0.5)' } },
  { name: 'Zap', blurb: 'Crackles when it laughs.', look: { body: ['#F2FFD6', '#D6F25C', '#7D9420'], eyes: 3, antenna: 'bobble', tip: '#7DF0FF' } },
  { name: 'Coral', blurb: 'Collects shiny things from every crystal.', look: { body: ['#FFE9E2', '#FF8F7A', '#B4503F'], eyes: 1, antenna: 'stalks', tip: '#FFE48A', spots: true } },
  { name: 'Drift', blurb: 'Floats more than it walks.', look: { body: ['#E4FBFF', '#A9E9F5', '#4F9AAD'], eyes: 2, antenna: 'curl', tip: '#FFFFFF', ears: true } },
  { name: 'Onyx', blurb: 'Rare, dark and secretly very shy.', look: { body: ['#9BA3B5', '#4A5163', '#1E2230'], eyes: 1, antenna: 'horns', tip: '#B79BFF', blush: 'rgba(183,155,255,0.45)' } },
  { name: 'Prism', blurb: 'Every eye a different color of light.', look: { body: ['#F6E6FF', '#E0A6FF', '#8A4CB8'], eyes: 3, antenna: 'stalks', tip: '#7DF0FF', ears: true } },
  { name: 'Nova', blurb: 'The brightest of the crystal aliens, so far.', look: { body: ['#FFFFFF', '#FFE9A8', '#C79A2E'], eyes: 2, antenna: 'bobble', tip: '#FF8FB4', spots: true, ears: true } },
  // Levels 201–300 (the summit): ten more species, Chris 2026-12-08.
  { name: 'Glint', blurb: 'Catches the light and never lets it go.', look: { body: ['#E8FDFF', '#8FE3FF', '#2D7FA6'], eyes: 1, antenna: 'single', tip: '#FFFFFF', spots: true } },
  { name: 'Wisp', blurb: 'Half alien, half daydream.', look: { body: ['#F4F0FF', '#CFC2F5', '#7B6AAE'], eyes: 2, antenna: 'curl', tip: '#B2FFF0', blush: 'rgba(190,150,255,0.45)' } },
  { name: 'Pebble', blurb: 'Patient as a stone, twice as stubborn.', look: { body: ['#EFEDE8', '#B9B2A4', '#6B6457'], eyes: 2, antenna: 'none', wide: 1.2, spots: true } },
  { name: 'Halo', blurb: 'Wears its antenna like a tiny crown.', look: { body: ['#FFF8DE', '#FFE08A', '#B8902A'], eyes: 1, antenna: 'bobble', tip: '#FFFFFF', ears: true } },
  { name: 'Sprout', blurb: 'Plants a seed in every crystal it visits.', look: { body: ['#ECFFE0', '#9BE87A', '#3F8A2B'], eyes: 3, antenna: 'curl', tip: '#FFB2D9' } },
  { name: 'Tidal', blurb: 'Moves in waves, sleeps in pools.', look: { body: ['#DDF6FF', '#5CC8F0', '#1E6E99'], eyes: 2, antenna: 'stalks', tip: '#E8FFF9', wide: 1.15 } },
  { name: 'Flick', blurb: 'Blinks faster than you can see.', look: { body: ['#FFEEDD', '#FFB36B', '#B06420'], eyes: 3, antenna: 'horns', tip: '#7DF0FF', blush: 'rgba(255,140,90,0.45)' } },
  { name: 'Rumble', blurb: 'Big voice, gentle heart.', look: { body: ['#F3E3E8', '#C98A9E', '#7A3F52'], eyes: 2, antenna: 'horns', tip: '#FFE48A', wide: 1.28, ears: true } },
  { name: 'Aurora', blurb: 'Shimmers green, pink and blue by turns.', look: { body: ['#E8FFF6', '#9AF0D0', '#B05FC8'], eyes: 2, antenna: 'stalks', tip: '#FF8FD8', spots: true, ears: true } },
  { name: 'Zenith', blurb: 'Found only at the very top of the climb.', look: { body: ['#FFFFFF', '#D8E6FF', '#5B6FC8'], eyes: 3, antenna: 'bobble', tip: '#FFE48A', ears: true, blush: 'rgba(160,180,255,0.5)' } },
  // Levels 301–600 (Chris 2026-12-13): thirty more, five per planet, with new head-tops (leaf, star, halo, crest,
  // feelers, trio) and extras (stripes, freckles, a forehead crystal, a fang or a tongue) so they look new.
  // Planet Coralis, 301–350: the reef.
  { name: 'Splish', blurb: 'Blows bubbles when it giggles.', look: { body: ['#E2FBFF', '#7FDDF2', '#2A8AA6'], eyes: 2, antenna: 'feelers', tip: '#FFFFFF', freckles: true, mouth: 'tongue' } },
  { name: 'Kelp', blurb: 'Sways with every current, even on land.', look: { body: ['#E6FFE9', '#7CD99A', '#2F7F4E'], eyes: 1, antenna: 'leaf', tip: '#B9F27A', stripes: true } },
  { name: 'Nautli', blurb: 'Carries a little spiral of the sea on its head.', look: { body: ['#FFF1E4', '#FFB98A', '#B5603A'], eyes: 2, antenna: 'curl', tip: '#FFFFFF', stripes: true, mouth: 'fang' } },
  { name: 'Pearl', blurb: 'Shy, shiny and worth the wait.', look: { body: ['#FFFFFF', '#E9E4F7', '#8B84B0'], eyes: 1, antenna: 'halo', tip: '#FFF4D6', gem: '#FFD6EC', blush: 'rgba(255,170,210,0.5)' } },
  { name: 'Finn', blurb: 'Swims through crystal like it is water.', look: { body: ['#E3F0FF', '#86AEF5', '#3554A8'], eyes: 2, antenna: 'crest', tip: '#7DF0FF', wide: 1.15 } },
  // Planet Mossveil, 351–400: the jungle.
  { name: 'Fern', blurb: 'Unfurls a little more each morning.', look: { body: ['#FBFFE0', '#D6E86B', '#7C8A22'], eyes: 3, antenna: 'leaf', tip: '#5FCF6B', wide: 1.18, freckles: true, mouth: 'tongue' } },
  { name: 'Bramble', blurb: 'Prickly outside, soft as moss inside.', look: { body: ['#F3E8F5', '#B98AC4', '#5E3A6E'], eyes: 3, antenna: 'crest', tip: '#A8E36F', mouth: 'fang' } },
  { name: 'Truffle', blurb: 'Smells adventure from three crystals away.', look: { body: ['#F2E6DA', '#B88D68', '#6A4A2F'], eyes: 2, antenna: 'none', wide: 1.24, freckles: true, mouth: 'tongue', ears: true } },
  { name: 'Petal', blurb: 'Blooms bright the moment you find it.', look: { body: ['#FFEFF6', '#FF9FCB', '#B84A7E'], eyes: 1, antenna: 'star', tip: '#FFE48A', blush: 'rgba(255,120,170,0.5)' } },
  { name: 'Thistle', blurb: 'Keeps watch with its three bright eyes.', look: { body: ['#EEE9FF', '#A99CF0', '#4F43A0'], eyes: 3, antenna: 'trio', tip: '#E4FF8A', stripes: true } },
  // Planet Duneva, 401–450: the desert.
  { name: 'Mirage', blurb: 'Now you see it, now you crossed it out.', look: { body: ['#FFF7E0', '#FFD98A', '#B88A2E'], eyes: 2, antenna: 'feelers', tip: '#FF9C6B', stripes: true } },
  { name: 'Pricklet', blurb: 'Hugs carefully.', look: { body: ['#E4FFF6', '#6FD6B0', '#26806A'], eyes: 1, antenna: 'crest', tip: '#FFB2D9', spots: true } },
  { name: 'Scorch', blurb: 'Naps on the hottest crystal it can find.', look: { body: ['#FFE6DC', '#FF8A5C', '#A83D1E'], eyes: 2, antenna: 'horns', tip: '#FFE48A', gem: '#FFE48A', mouth: 'fang' } },
  { name: 'Dusty', blurb: 'Leaves tiny footprints everywhere.', look: { body: ['#F4EEE6', '#CDB89C', '#7D6A50'], eyes: 2, antenna: 'trio', tip: '#7DF0FF', wide: 1.18, ears: true, mouth: 'tongue' } },
  { name: 'Sol', blurb: 'Rises with the twin suns of Duneva.', look: { body: ['#FFFBE0', '#FFE36B', '#C48A12'], eyes: 1, antenna: 'star', tip: '#FFFFFF', blush: 'rgba(255,170,80,0.5)' } },
  // Planet Nebulon, 451–500: the nebula.
  { name: 'Wobble', blurb: 'Made mostly of cosmic jelly.', look: { body: ['#FBE8FF', '#E39BF5', '#8A3AA6'], eyes: 3, antenna: 'feelers', tip: '#7DF0FF', wide: 1.2, mouth: 'tongue' } },
  { name: 'Quasar', blurb: 'Beams light out of both antennae.', look: { body: ['#E6F0FF', '#8FB0FF', '#3446B0'], eyes: 1, antenna: 'trio', tip: '#FFFFFF', gem: '#7DF0FF' } },
  { name: 'Plume', blurb: 'Trails stardust wherever it floats.', look: { body: ['#FFE9F1', '#FF9BBE', '#A83A66'], eyes: 2, antenna: 'leaf', tip: '#FFD6F5', stripes: true, freckles: true } },
  { name: 'Vortex', blurb: 'Spins until it gets dizzy, then spins back.', look: { body: ['#E2FFF8', '#5FE3C8', '#1E7A6A'], eyes: 2, antenna: 'halo', tip: '#FF8FD8', stripes: true, mouth: 'fang' } },
  { name: 'Umbra', blurb: 'Lives in the shadow of a star, and likes it.', look: { body: ['#A9A3C2', '#544B78', '#221C3A'], eyes: 2, antenna: 'star', tip: '#FFE48A', gem: '#B79BFF', blush: 'rgba(183,155,255,0.45)' } },
  // Planet Aurelis, 501–550: the ice lights.
  { name: 'Glacier', blurb: 'Very old, very slow, very wise.', look: { body: ['#F2FCFF', '#BFE9F7', '#5A9EB8'], eyes: 1, antenna: 'crest', tip: '#FFFFFF', wide: 1.26, freckles: true } },
  { name: 'Borea', blurb: 'Brings the northern wind wherever it goes.', look: { body: ['#E8FFF4', '#8AF0C4', '#2A8F6A'], eyes: 2, antenna: 'feelers', tip: '#D6B2FF', gem: '#D6B2FF' } },
  { name: 'Flurry', blurb: 'Never the same shape twice.', look: { body: ['#FFFFFF', '#DCE8FF', '#7A8FC4'], eyes: 3, antenna: 'star', tip: '#BDF7FF', mouth: 'tongue' } },
  { name: 'Ripple', blurb: 'Glows in waves of green and violet.', look: { body: ['#F0EBFF', '#B6A2FF', '#2F9F86'], eyes: 2, antenna: 'trio', tip: '#8AF0C4', stripes: true, ears: true } },
  { name: 'Polaris', blurb: 'Always points the way home.', look: { body: ['#FFFBEA', '#FFF0B3', '#9C8A4A'], eyes: 1, antenna: 'halo', tip: '#BDF7FF', gem: '#7DF0FF', ears: true } },
  // Planet Lumen Prime, 551–600: the starlight at the end of the map.
  { name: 'Lux', blurb: 'Lights up any crystal it sits in.', look: { body: ['#FFFFF2', '#FFF5B8', '#C9A93A'], eyes: 2, antenna: 'star', tip: '#FFFFFF', freckles: true, blush: 'rgba(255,200,120,0.5)' } },
  { name: 'Orbit', blurb: 'Has its own tiny moon.', look: { body: ['#E9EEFF', '#A8B6FF', '#4855B8'], eyes: 1, antenna: 'halo', tip: '#FFE48A', wide: 1.16, mouth: 'fang' } },
  { name: 'Comet', blurb: 'Always in a hurry, always smiling.', look: { body: ['#E4FFFF', '#7DF0FF', '#2A8EA6'], eyes: 2, antenna: 'feelers', tip: '#FFFFFF', stripes: true, mouth: 'tongue' } },
  { name: 'Radiant', blurb: 'Wears a crown of light and a crystal heart.', look: { body: ['#FFF0FA', '#FFB8E6', '#A8488A'], eyes: 3, antenna: 'crest', tip: '#FFE48A', gem: '#FFFFFF', ears: true } },
  { name: 'Infinity', blurb: 'The last alien on the map. Or is it?', look: { body: ['#FFFFFF', '#E6E0FF', '#6A5AD0'], eyes: 3, antenna: 'trio', tip: '#FFE48A', gem: '#7DF0FF', stripes: true, ears: true, blush: 'rgba(200,180,255,0.5)' } },
  // Levels 601–1000 (Chris 2026-12-19): forty more, five per new planet, with new head-tops (crystal shards,
  // propeller, flame, bunny ears, mushroom cap), four eyes, goggles, hair tufts, buck teeth and a glow.
  // Planet Tidelock, 601–650: the rain ocean.
  { name: 'Puddle', blurb: 'Jumps in every puddle. Every single one.', look: { body: ['#E0F4FF', '#7CC4F2', '#2B6FA8'], eyes: 2, antenna: 'bunny', tip: '#BDE8FF', mouth: 'teeth', freckles: true } },
  { name: 'Drizzle', blurb: 'Carries its own little rain cloud.', look: { body: ['#EEF3FA', '#AFC2D9', '#58708F'], eyes: 4, antenna: 'single', tip: '#7DD8FF', wide: 1.12 } },
  { name: 'Snorkel', blurb: 'Never takes its goggles off, even to sleep.', look: { body: ['#E4FFF4', '#6FE0B6', '#22876A'], eyes: 2, antenna: 'propeller', tip: '#FFD36B', visor: '#7DD8FF' } },
  { name: 'Barnacle', blurb: 'Sticks to crystals and refuses to let go.', look: { body: ['#F3EEE6', '#BFAF98', '#6E5F4A'], eyes: 1, antenna: 'shards', tip: '#E8F7FF', spots: true, wide: 1.2 } },
  { name: 'Monsoon', blurb: 'Loud, wet and very happy to see you.', look: { body: ['#E2E8FF', '#7F95F0', '#30409E'], eyes: 3, antenna: 'feelers', tip: '#BDF7FF', tuft: '#BDF7FF', mouth: 'tongue' } },
  // Planet Prismara, 651–700: the glass world.
  { name: 'Facet', blurb: 'Has more sides than you can count.', look: { body: ['#FFFFFF', '#CFF6FF', '#5AA6C2'], eyes: 2, antenna: 'shards', tip: '#FFB8F0', gem: '#FFFFFF' } },
  { name: 'Spectra', blurb: 'Glows a new color every time it giggles.', look: { body: ['#FFF0FA', '#FFB3E0', '#9E4A8E'], eyes: 4, antenna: 'star', tip: '#9FF3FF', glow: 'rgba(255,180,230,0.45)' } },
  { name: 'Lens', blurb: 'Sees everything twice as big.', look: { body: ['#F2F7FF', '#B8CCF5', '#4E64A8'], eyes: 1, antenna: 'none', visor: '#FFE48A', ears: true } },
  { name: 'Bauble', blurb: 'Round, shiny and easy to roll.', look: { body: ['#FFFBE6', '#FFE38A', '#B8902A'], eyes: 2, antenna: 'halo', tip: '#9FF3FF', wide: 1.28, mouth: 'teeth' } },
  { name: 'Glaze', blurb: 'So clear you can almost see through it.', look: { body: ['#F0FFFC', '#A8F0E2', '#3F9E8C'], eyes: 3, antenna: 'propeller', tip: '#FF9CC8', stripes: true } },
  // Planet Cindera, 701–750: the volcano world.
  { name: 'Magma', blurb: 'Warm hugs. Very warm. Maybe too warm.', look: { body: ['#FFE2D6', '#FF7A4F', '#A8321A'], eyes: 2, antenna: 'flame', tip: '#FFB03B', glow: 'rgba(255,120,60,0.45)', mouth: 'fang' } },
  { name: 'Cinder', blurb: 'Small, sooty and always smiling.', look: { body: ['#C9C4C2', '#6F6866', '#2E2A29'], eyes: 2, antenna: 'flame', tip: '#FF6A4A', freckles: true, blush: 'rgba(255,120,80,0.55)' } },
  { name: 'Basalt', blurb: 'Made of cooled lava and good manners.', look: { body: ['#D6D2E0', '#7E7896', '#3A3550'], eyes: 1, antenna: 'shards', tip: '#FF8A4A', wide: 1.24, stripes: true } },
  { name: 'Sizzle', blurb: 'Pops like popcorn when it is excited.', look: { body: ['#FFF3D6', '#FFC45C', '#B8741E'], eyes: 4, antenna: 'bobble', tip: '#FF6A4A', mouth: 'tongue', tuft: '#FF6A4A' } },
  { name: 'Ignis', blurb: 'Keeps the volcano lit at night.', look: { body: ['#FFE6E0', '#FF5E5E', '#9E2030'], eyes: 3, antenna: 'horns', tip: '#FFE48A', gem: '#FFB03B', visor: '#FFB03B' } },
  // Planet Gloomhollow, 751–800: the glowing caves.
  { name: 'Spore', blurb: 'Leaves a trail of tiny lights.', look: { body: ['#E6FFF0', '#7DE6A8', '#2A8A58'], eyes: 2, antenna: 'mushroom', tip: '#B48CFF', glow: 'rgba(125,255,178,0.4)' } },
  { name: 'Gloom', blurb: 'Not sad. Just likes the dark.', look: { body: ['#B8B8D6', '#5C5C8A', '#272744'], eyes: 4, antenna: 'feelers', tip: '#7DFFB2', glow: 'rgba(125,255,178,0.35)' } },
  { name: 'Morel', blurb: 'Wrinkly, wise and a little bit squishy.', look: { body: ['#F4ECDF', '#C7A982', '#6E5434'], eyes: 2, antenna: 'mushroom', tip: '#FF8F6B', wide: 1.2, freckles: true } },
  { name: 'Echo', blurb: 'Repeats whatever you say. Whatever you say.', look: { body: ['#E6F2FF', '#9EC0EA', '#3E6AA0'], eyes: 1, antenna: 'bunny', tip: '#7DFFB2', ears: true } },
  { name: 'Lantern', blurb: 'Lights the way for lost explorers.', look: { body: ['#FFFCE0', '#FFEF8A', '#B8A22A'], eyes: 2, antenna: 'single', tip: '#7DFFB2', glow: 'rgba(255,239,138,0.5)', mouth: 'teeth' } },
  // Planet Vega Station, 801–850: the space station.
  { name: 'Bolt', blurb: 'Fixes anything with a wink and a wrench.', look: { body: ['#ECF0F6', '#AEB9C9', '#55627A'], eyes: 2, antenna: 'propeller', tip: '#FFB03B', visor: '#7DA8FF', mouth: 'teeth' } },
  { name: 'Rivet', blurb: 'Holds the whole station together. Probably.', look: { body: ['#F6EADC', '#D9A46B', '#8A5524'], eyes: 1, antenna: 'single', tip: '#7DF0FF', spots: true, ears: true } },
  { name: 'Glitch', blurb: 'Blinks in tiny squares.', look: { body: ['#E6FFE8', '#7DF08A', '#2A8A3A'], eyes: 4, antenna: 'stalks', tip: '#FFFFFF', stripes: true } },
  { name: 'Radar', blurb: 'Always listening for the next comet.', look: { body: ['#E8EEFF', '#8FA6FF', '#3446B0'], eyes: 3, antenna: 'halo', tip: '#FFE48A', ears: true, mouth: 'fang' } },
  { name: 'Astro', blurb: 'Wears its helmet visor down for style.', look: { body: ['#FFFFFF', '#DDE4F0', '#6E7C99'], eyes: 2, antenna: 'bobble', tip: '#FF6A4A', visor: '#FFB03B', tuft: '#FF6A4A' } },
  // Planet Bloomara, 851–900: the garden planet.
  { name: 'Blossom', blurb: 'Smells like spring in every season.', look: { body: ['#FFEEF6', '#FF9FCB', '#B04A80'], eyes: 2, antenna: 'leaf', tip: '#8AF0A6', tuft: '#FFFFFF', blush: 'rgba(255,120,170,0.55)' } },
  { name: 'Clover', blurb: 'Lucky, and it knows it.', look: { body: ['#ECFFE6', '#8FE08A', '#3A8A34'], eyes: 4, antenna: 'leaf', tip: '#FFE48A', freckles: true } },
  { name: 'Buzzy', blurb: 'Visits every flower twice to be sure.', look: { body: ['#FFF9D6', '#FFD84A', '#9E7A12'], eyes: 2, antenna: 'feelers', tip: '#2E2A29', stripes: true, visor: '#7DD8FF' } },
  { name: 'Tulip', blurb: 'Opens up once it trusts you.', look: { body: ['#FFE8E4', '#FF8F80', '#B04436'], eyes: 1, antenna: 'bunny', tip: '#FFE0E8', mouth: 'teeth' } },
  { name: 'Bramblebee', blurb: 'Half flower, half bee, all heart.', look: { body: ['#F6EDFF', '#C9A2F0', '#6A3EA0'], eyes: 3, antenna: 'mushroom', tip: '#FFD84A', wide: 1.16, mouth: 'tongue' } },
  // Planet Voidreach, 901–950: the quiet dark.
  { name: 'Hush', blurb: 'Speaks only in whispers.', look: { body: ['#B9B0D6', '#5E5290', '#251C48'], eyes: 2, antenna: 'halo', tip: '#D9C7FF', glow: 'rgba(180,140,255,0.4)' } },
  { name: 'Eclipse', blurb: 'Half light, half shadow, all mystery.', look: { body: ['#E6E0F0', '#2E2A3E', '#0E0C18'], eyes: 1, antenna: 'star', tip: '#FFE48A', gem: '#FFE48A', blush: 'rgba(255,200,120,0.4)' } },
  { name: 'Nebby', blurb: 'Curled up in a pocket of stardust.', look: { body: ['#FFE6F6', '#E39BF5', '#7A3AA6'], eyes: 4, antenna: 'curl', tip: '#7DF0FF', tuft: '#7DF0FF', freckles: true } },
  { name: 'Gravity', blurb: 'Everything falls toward it. Gently.', look: { body: ['#DCD6F5', '#7C6FD0', '#2E2470'], eyes: 3, antenna: 'shards', tip: '#B48CFF', wide: 1.26, glow: 'rgba(180,140,255,0.35)' } },
  { name: 'Wormhole', blurb: 'Shows up where you least expect it.', look: { body: ['#E6FFFB', '#5FE3D0', '#1E7A70'], eyes: 2, antenna: 'propeller', tip: '#B48CFF', visor: '#B48CFF', stripes: true } },
  // Planet Crystara, 951–1000: the crystal homeworld.
  { name: 'Geode', blurb: 'Plain outside. Dazzling inside.', look: { body: ['#F0EBE6', '#B5A79A', '#5E5045'], eyes: 2, antenna: 'shards', tip: '#C9A2F0', gem: '#C9A2F0', freckles: true } },
  { name: 'Quartz', blurb: 'Clear as a bell and twice as bright.', look: { body: ['#FFFFFF', '#E6F6FF', '#7AA6C8'], eyes: 4, antenna: 'shards', tip: '#FFFFFF', glow: 'rgba(200,240,255,0.5)' } },
  { name: 'Amethyst', blurb: 'Royal purple from antenna to toes.', look: { body: ['#F4E6FF', '#B98AF0', '#5A2EA0'], eyes: 2, antenna: 'flame', tip: '#E6C8FF', ears: true, gem: '#FFFFFF' } },
  { name: 'Elder', blurb: 'The oldest alien of all. Tells the best stories.', look: { body: ['#F6F2E6', '#D8CFAE', '#7A6E48'], eyes: 3, antenna: 'mushroom', tip: '#7DF0FF', tuft: '#FFFFFF', wide: 1.22, mouth: 'teeth' } },
  { name: 'Crystalien', blurb: 'The first crystal alien. It holds the gate open for you.', look: { body: ['#E8FDFF', '#7DF0FF', '#2A6FA8'], eyes: 2, antenna: 'shards', tip: '#FFE48A', gem: '#FFE48A', glow: 'rgba(125,240,255,0.5)', ears: true, blush: 'rgba(255,170,210,0.5)' } },
  // Levels 1001–1400 (Chris 2026-12-26): forty more, five per new planet, with new head-tops (lollipop, gear, music
  // note, lightning bolt, hanging lamp, pixel blocks, witch hat, crown), sleepy lids, a monocle, a mustache and whiskers.
  // Planet Sugarloom, 1001–1050: the candy world.
  { name: 'Lolli', blurb: 'Sweet on the outside. Sweet on the inside too.', look: { body: ['#FFF0F8', '#FFB3DC', '#B4568E'], eyes: 2, antenna: 'lollipop', tip: '#FF5E8A', blush: 'rgba(255,90,140,0.5)' } },
  { name: 'Gumdrop', blurb: 'Bounces when it lands. Bounces when it leaves.', look: { body: ['#E8FFF0', '#7FE8A8', '#2E8F58'], eyes: 1, antenna: 'none', wide: 1.3, freckles: true, mouth: 'tongue' } },
  { name: 'Cocoa', blurb: 'Rich, round and never in a rush.', look: { body: ['#EBD5C4', '#96664A', '#4E2E1E'], eyes: 2, antenna: 'curl', tip: '#FFE9C9', lids: true, stripes: true } },
  { name: 'Fizzpop', blurb: 'Shake gently.', look: { body: ['#E4FBFF', '#6FD8F5', '#22789A'], eyes: 3, antenna: 'lollipop', tip: '#FFD24A', mouth: 'teeth', spots: true } },
  { name: 'Nougat', blurb: 'Sticks with its friends, literally.', look: { body: ['#FFFDF4', '#F3DFB8', '#A8834E'], eyes: 4, antenna: 'bunny', tip: '#FFB3DC', whiskers: true } },
  // Planet Cogspire, 1051–1100: the clockwork world.
  { name: 'Cogsley', blurb: 'Runs like clockwork, naps like clockwork.', look: { body: ['#FFF0D9', '#E0A458', '#85531C'], eyes: 2, antenna: 'gear', tip: '#C9D3DE', monocle: '#FFE48A' } },
  { name: 'Tock', blurb: 'Always on time. Never says for what.', look: { body: ['#EAF3F6', '#9DB9C4', '#466370'], eyes: 1, antenna: 'gear', tip: '#E8A857', mustache: '#5A3A1E' } },
  { name: 'Piston', blurb: 'Up, down, up, down. Loves elevators.', look: { body: ['#FFE5DE', '#E0715A', '#8A2F20'], eyes: 2, antenna: 'stalks', tip: '#E6EEF5', wide: 1.18, mouth: 'fang' } },
  { name: 'Verdigris', blurb: 'Copper once. Fancy green now.', look: { body: ['#E2FFF6', '#63C9AE', '#22705E'], eyes: 3, antenna: 'crest', tip: '#D98A4A', spots: true, monocle: '#D98A4A' } },
  { name: 'Professor', blurb: 'Has a theory about every crystal.', look: { body: ['#F2ECFF', '#B7A6E0', '#5B4A8A'], eyes: 2, antenna: 'trio', tip: '#E8A857', monocle: '#FFE48A', mustache: '#FFFFFF' } },
  // Planet Harmonia, 1101–1150: the singing world.
  { name: 'Treble', blurb: 'Hits every high note.', look: { body: ['#F0ECFF', '#A99AFF', '#4A3BB0'], eyes: 2, antenna: 'note', tip: '#FFE48A', mouth: 'tongue' } },
  { name: 'Bassline', blurb: 'You feel it before you hear it.', look: { body: ['#D5DAF2', '#5A68B0', '#232B5E'], eyes: 1, antenna: 'note', tip: '#FF8FD8', wide: 1.3, lids: true } },
  { name: 'Riff', blurb: 'Plays the same three notes. They are great notes.', look: { body: ['#FFE6EE', '#FF6F9C', '#9E2650'], eyes: 3, antenna: 'horns', tip: '#D6CEFF', mouth: 'fang' } },
  { name: 'Lullaby', blurb: 'Sings itself to sleep mid-verse.', look: { body: ['#EAF4FF', '#A5CDF5', '#48739E'], eyes: 2, antenna: 'halo', tip: '#FFF0B3', lids: true, blush: 'rgba(255,160,200,0.55)' } },
  { name: 'Maestro', blurb: 'Conducts the whole planet with one antenna.', look: { body: ['#FFFFFF', '#CFC6E8', '#5C5078'], eyes: 2, antenna: 'note', tip: '#FF7A6B', mustache: '#3A2E55' } },
  // Planet Stormcrest, 1151–1200: the thunder world.
  { name: 'Volt', blurb: 'Full charge. All day. Every day.', look: { body: ['#FFFFDC', '#F4EE4A', '#9A9010'], eyes: 2, antenna: 'bolt', tip: '#7DD8FF', mouth: 'teeth' } },
  { name: 'Nimbus', blurb: 'Fluffy until it rumbles.', look: { body: ['#FFFFFF', '#C4CFDF', '#5F6E86'], eyes: 2, antenna: 'none', wide: 1.32, tuft: '#FFFFFF', lids: true } },
  { name: 'Static', blurb: 'Zaps you a little when it waves.', look: { body: ['#E3EEFF', '#7FA8F0', '#2C4E9A'], eyes: 4, antenna: 'bolt', tip: '#F4EE6A' } },
  { name: 'Gusto', blurb: 'Does everything at full wind speed.', look: { body: ['#E0FFF9', '#62DCC4', '#1F7A6C'], eyes: 1, antenna: 'propeller', tip: '#F4EE6A', whiskers: true } },
  { name: 'Tempest', blurb: 'Big storm, tiny voice.', look: { body: ['#D3D0E8', '#6A62A0', '#2B2650'], eyes: 3, antenna: 'bolt', tip: '#F4EE6A', glow: 'rgba(244,238,106,0.35)', ears: true } },
  // Planet Lanternia, 1201–1250: the festival world.
  { name: 'Glowbert', blurb: 'Holds the lamp so you can see the crystals.', look: { body: ['#FFEDE6', '#FF9A80', '#A8402E'], eyes: 2, antenna: 'lamp', tip: '#FFD36B', glow: 'rgba(255,190,100,0.35)' } },
  { name: 'Paperkin', blurb: 'Folds into a very small, very neat square.', look: { body: ['#FFFFFF', '#F6E8D4', '#B08E66'], eyes: 1, antenna: 'crest', tip: '#FF7A6B', whiskers: true } },
  { name: 'Mooncake', blurb: 'Brought snacks for everyone.', look: { body: ['#FFF2D0', '#E8B860', '#8F5F1C'], eyes: 2, antenna: 'star', tip: '#FF7A6B', wide: 1.28, stripes: true, blush: 'rgba(255,100,90,0.5)' } },
  { name: 'Firecracker', blurb: 'Enters every room with a bang.', look: { body: ['#FFE0DC', '#F0483E', '#8A1620'], eyes: 3, antenna: 'flame', tip: '#FFD36B', mouth: 'teeth', freckles: true } },
  { name: 'Wishly', blurb: 'Made of one wish and a lot of light.', look: { body: ['#FFF4FB', '#F5A8D0', '#9A4478'], eyes: 2, antenna: 'lamp', tip: '#9FF3FF', gem: '#FFD36B', lids: true } },
  // Planet Pixelon, 1251–1300: the arcade world.
  { name: 'Bitsy', blurb: 'Eight bits of trouble.', look: { body: ['#E0FFE9', '#45E87F', '#137A3A'], eyes: 2, antenna: 'blocks', tip: '#FFD24A', mouth: 'teeth' } },
  { name: 'Joystick', blurb: 'Leans into every turn.', look: { body: ['#E6E8F2', '#7C85A6', '#30364E'], eyes: 1, antenna: 'single', tip: '#FF4A5E', wide: 1.2, stripes: true } },
  { name: 'Respawn', blurb: 'Gone? Wait three seconds.', look: { body: ['#E0F6FF', '#4AB8FF', '#13528F'], eyes: 4, antenna: 'blocks', tip: '#FF6FCF', visor: '#3DFF8B' } },
  { name: 'Combo', blurb: 'Never does just one of anything.', look: { body: ['#FFE6FA', '#F56FD8', '#8F2478'], eyes: 3, antenna: 'trio', tip: '#3DFF8B', spots: true, ears: true, mouth: 'tongue' } },
  { name: 'Highscore', blurb: 'Its initials are already on the board.', look: { body: ['#FFFBD8', '#FFD83A', '#A07A08'], eyes: 2, antenna: 'crown', tip: '#FF4A5E', visor: '#4AB8FF' } },
  // Planet Spookara, 1301–1350: the haunted moon.
  { name: 'Boo', blurb: 'Practices in the mirror. Scares itself.', look: { body: ['#FFFFFF', '#E6E0F8', '#8478B0'], eyes: 2, antenna: 'none', glow: 'rgba(230,224,255,0.45)', mouth: 'tongue', blush: 'rgba(255,150,190,0.5)' } },
  { name: 'Hexa', blurb: 'Knows one spell. It makes toast.', look: { body: ['#ECFFD8', '#9AD65A', '#47751C'], eyes: 2, antenna: 'witch', tip: '#6A3FB0', mouth: 'teeth', freckles: true } },
  { name: 'Pumpkin', blurb: 'Lit from within, grinning all year.', look: { body: ['#FFE8C8', '#FF9A2E', '#A84E08'], eyes: 3, antenna: 'leaf', tip: '#6FC24A', wide: 1.28, stripes: true, mouth: 'fang' } },
  { name: 'Midnight', blurb: 'Lands on its feet. It has at least four.', look: { body: ['#8E88A8', '#3E3858', '#15112A'], eyes: 2, antenna: 'none', ears: true, whiskers: true, gem: '#FFA63D', blush: 'rgba(255,166,61,0.4)' } },
  { name: 'Baroness', blurb: 'Only visits if you invite it in.', look: { body: ['#F6E9F2', '#C79AB8', '#6A3558'], eyes: 1, antenna: 'witch', tip: '#C22846', monocle: '#FFA63D', mouth: 'fang' } },
  // Planet Omegara, 1351–1400: the star at the edge.
  { name: 'Pulse', blurb: 'Blinks once a second, exactly.', look: { body: ['#F2F8FF', '#A8C8FF', '#3E62B0'], eyes: 1, antenna: 'bolt', tip: '#FFFFFF', glow: 'rgba(168,200,255,0.5)' } },
  { name: 'Magnar', blurb: 'So attractive that spoons follow it around.', look: { body: ['#FFE4E8', '#E85A72', '#7E1830'], eyes: 2, antenna: 'horns', tip: '#DDE8F5', gem: '#DDE8F5', wide: 1.2 } },
  { name: 'Stardust', blurb: 'Everything you know started as this.', look: { body: ['#FBF0FF', '#D3AEFF', '#6E44B0'], eyes: 4, antenna: 'star', tip: '#FFE48A', freckles: true, glow: 'rgba(211,174,255,0.4)' } },
  { name: 'Ancient', blurb: 'Older than the crystals. Still has the receipt.', look: { body: ['#EFF6E8', '#B4C79A', '#5A6E42'], eyes: 3, antenna: 'shards', tip: '#E6F0FF', lids: true, mustache: '#FFFFFF' } },
  { name: 'Omega', blurb: 'Ruler of the farthest star. Very glad you came.', look: { body: ['#FFFFFF', '#E6F0FF', '#5C78C0'], eyes: 2, antenna: 'crown', tip: '#FFD86B', gem: '#7DF0FF', glow: 'rgba(230,240,255,0.55)', ears: true, blush: 'rgba(255,170,210,0.5)' } },
];

// ---- Shiny variants (Chris, 2026-12-13): now and then a found alien is a rare shiny one. ----

/** Chance that a found alien is shiny. Rare: about one board in ten has one. */
export const SHINY_CHANCE = 1 / 80;

const hueOf = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.08) return -1; // grey or white: no real hue
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

/** A species' shiny look: the same shape in gold with a sheen and twinkles (lavender for species already gold). */
export function shinyLook(look: AlienLook | undefined): AlienLook {
  const base: AlienLook = look ?? { body: ['#D8FFE2', '#9FE7B4', '#4E9E71'], eyes: 1, antenna: 'bobble' };
  const h = hueOf(base.body[1]);
  const goldAlready = h >= 35 && h <= 62;
  const body: [string, string, string] = goldAlready ? ['#FFFFFF', '#E3D4FF', '#7F5FD0'] : ['#FFFFFF', '#FFE08A', '#C9861E'];
  return { ...base, body, shiny: true, blush: 'rgba(255,150,190,0.5)' };
}

/**
 * Weekend visitors (Chris, 2026-12-13): one-off aliens that only come for a weekend. Clear that weekend's challenge
 * set to add its visitor to the gallery. They take turns, one per weekend.
 */
export const VISITORS: Species[] = [
  { name: 'Ziggy', blurb: 'Zigzags in, zigzags out. Only here for the weekend.', look: { body: ['#FFF4E0', '#FFB84D', '#B86A12'], eyes: 2, antenna: 'star', tip: '#7DF0FF', stripes: true, mouth: 'tongue', gem: '#7DF0FF' } },
  { name: 'Noodle', blurb: 'Long antennae, longer stories.', look: { body: ['#F0FFE6', '#B2F06B', '#5A9A22'], eyes: 1, antenna: 'feelers', tip: '#FF8FD8', wide: 1.2, freckles: true, gem: '#FF8FD8' } },
  { name: 'Bloop', blurb: 'Says "bloop" and nothing else. Very wise.', look: { body: ['#E6F6FF', '#7FC8FF', '#2A6FB8'], eyes: 3, antenna: 'halo', tip: '#FFE48A', mouth: 'tongue', gem: '#FFE48A' } },
  { name: 'Wink', blurb: 'Knows a secret about every board.', look: { body: ['#FFEAF7', '#FF8FCF', '#A83A7E'], eyes: 1, antenna: 'leaf', tip: '#B2FFF0', blush: 'rgba(255,120,180,0.6)', gem: '#B2FFF0' } },
  { name: 'Sprocket', blurb: 'Built itself out of spare crystal parts.', look: { body: ['#EEF1F5', '#AEB8C6', '#56606E'], eyes: 2, antenna: 'trio', tip: '#FFB547', stripes: true, gem: '#FFB547', ears: true } },
  { name: 'Mango', blurb: 'Sweet, sunny and always on holiday.', look: { body: ['#FFF6DC', '#FFC94D', '#D0631E'], eyes: 2, antenna: 'leaf', tip: '#6FD66B', wide: 1.18, mouth: 'tongue', gem: '#6FD66B' } },
  { name: 'Pogo', blurb: 'Bounces from board to board.', look: { body: ['#E8FFFB', '#6FF0DA', '#1E8F7E'], eyes: 2, antenna: 'bobble', tip: '#FF8FB4', freckles: true, mouth: 'fang', gem: '#FF8FB4' } },
  { name: 'Jinx', blurb: 'Swaps colors when no one is looking.', look: { body: ['#F2E8FF', '#B98AFF', '#2FA6A0'], eyes: 3, antenna: 'crest', tip: '#FFE48A', stripes: true, gem: '#FFE48A' } },
  { name: 'Ollie', blurb: 'Rolls everywhere. Has never walked.', look: { body: ['#FFEDE6', '#FF9F85', '#B4503F'], eyes: 1, antenna: 'none', wide: 1.3, freckles: true, ears: true, gem: '#FFFFFF' } },
  { name: 'Pixel', blurb: 'A little blocky, a lot of fun.', look: { body: ['#E6FFE9', '#5CE07A', '#1E7A35'], eyes: 2, antenna: 'single', tip: '#FFFFFF', stripes: true, mouth: 'fang', gem: '#FFFFFF' } },
  { name: 'Tango', blurb: 'Dances when it finds a friend.', look: { body: ['#FFE6EC', '#FF7A9C', '#A82A4E'], eyes: 2, antenna: 'curl', tip: '#FFE48A', blush: 'rgba(255,200,120,0.55)', gem: '#FFE48A', ears: true } },
  { name: 'Cosmo', blurb: 'Has visited every planet on the map. Twice.', look: { body: ['#EDF0FF', '#9FA8FF', '#3E3A9C'], eyes: 3, antenna: 'star', tip: '#FFE48A', freckles: true, gem: '#7DF0FF', ears: true } },
];

/** Levels per species. */
export const LEVELS_PER_SPECIES = 10;

/** The species hiding in campaign level `number` (1-based). */
export function speciesForLevel(number: number): number {
  return Math.min(SPECIES.length - 1, Math.max(0, Math.floor((number - 1) / LEVELS_PER_SPECIES)));
}

/** Species discovered after clearing up to level `maxLevel`: Blip, plus one per boss cleared. */
export function unlockedCount(maxLevel: number): number {
  return Math.min(SPECIES.length, 1 + Math.floor(Math.max(0, maxLevel) / LEVELS_PER_SPECIES));
}

/** The species a newly cleared level discovers (clearing level 10 discovers species 1), or null. */
export function unlockedBy(levelNumber: number, previousMax: number): number | null {
  if (levelNumber <= previousMax || levelNumber % LEVELS_PER_SPECIES !== 0) return null;
  const k = levelNumber / LEVELS_PER_SPECIES;
  return k < SPECIES.length ? k : null;
}

/** The next species to discover after clearing up to level `maxLevel`: clear its boss level (`level`), and `done` of
 *  the `of` levels leading up to it are already cleared. Null once every species is found. */
export function nextUnlock(maxLevel: number): { species: number; level: number; done: number; of: number } | null {
  const k = unlockedCount(maxLevel);
  if (k >= SPECIES.length) return null;
  const level = k * LEVELS_PER_SPECIES;
  return { species: k, level, done: Math.max(0, Math.min(LEVELS_PER_SPECIES, maxLevel - (level - LEVELS_PER_SPECIES))), of: LEVELS_PER_SPECIES };
}

interface Storage { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const COLLECTION_KEY = 'crystalien.collection.v1';

/** Aliens found per species, saved on the device. */
export class Collection {
  private found: number[] = [];
  private shinies: number[] = [];
  private visitors: number[] = [];

  constructor(private store: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    try {
      const s = JSON.parse(this.store?.getItem(COLLECTION_KEY) ?? 'null');
      const nums = (a: unknown) => (Array.isArray(a) ? a.map((x: unknown) => Math.max(0, Number(x) | 0)) : []);
      this.found = nums(s?.found);
      this.shinies = nums(s?.shiny);
      this.visitors = nums(s?.visitors);
    } catch { /* fresh */ }
  }

  add(species: number, shiny = false) {
    this.found[species] = (this.found[species] ?? 0) + 1;
    if (shiny) this.shinies[species] = (this.shinies[species] ?? 0) + 1;
    this.save();
  }

  /** A weekend visitor joins the collection (one per weekend set cleared). */
  addVisitor(v: number) {
    this.visitors[v] = (this.visitors[v] ?? 0) + 1;
    this.save();
  }

  private save() {
    try { this.store?.setItem(COLLECTION_KEY, JSON.stringify({ found: this.found, shiny: this.shinies, visitors: this.visitors })); } catch { /* private mode */ }
  }

  count(species: number) { return this.found[species] ?? 0; }
  shinyCount(species: number) { return this.shinies[species] ?? 0; }
  visitorCount(v: number) { return this.visitors[v] ?? 0; }
  get shinyTotal() { return this.shinies.reduce((a, b) => a + (b ?? 0), 0); }
  get total() { return this.found.reduce((a, b) => a + (b ?? 0), 0); }
}
