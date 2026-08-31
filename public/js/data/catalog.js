/**
 * FixitLIB catalogue taxonomy.
 *
 * This is app configuration, not content: the trades a job can be filed
 * under, the places people work, and the ways they get paid. Servicemen,
 * reviews and conversations all live in Firestore and are created by real
 * users — none of it is shipped in the bundle.
 *
 * `npm run seed` writes CATEGORIES to Firestore so the trades exist before
 * the first serviceman registers.
 */

/** Indicative LRD per USD. Overridden at boot by FIXITLIB_FX_RATE. */
export const RATE_LRD_PER_USD = 192

export const COUNTIES = [
  'Montserrado',
  'Margibi',
  'Bong',
  'Nimba',
  'Grand Bassa',
  'Bomi',
  'Grand Cape Mount',
  'Lofa',
  'Maryland',
  'Grand Gedeh',
  'Sinoe',
  'River Cess',
  'Gbarpolu',
  'Grand Kru',
  'River Gee',
]

/** Communities people actually give directions by. */
export const AREAS = [
  'Sinkor',
  'Old Road',
  'Congo Town',
  'Paynesville',
  'ELWA Junction',
  'Red Light',
  'Duala',
  'Bushrod Island',
  'New Kru Town',
  'Logan Town',
  'Gardnersville',
  'Barnersville',
  'Jacob Town',
  'Chocolate City',
  'Mamba Point',
  'Central Monrovia',
  'Waterside',
  'Brewerville',
  'Virginia',
  'Caldwell',
  'Johnsonville',
  'Kakata',
  'Buchanan',
  'Gbarnga',
  'Ganta',
  'Zwedru',
  'Voinjama',
  'Harper',
  'Robertsport',
  'Tubmanburg',
]

export const LANGUAGES = [
  'English',
  'Liberian Kolokwa',
  'Bassa',
  'Kpelle',
  'Mandingo',
  'Vai',
  'Gio',
  'Lorma',
  'Krahn',
  'Grebo',
]

/**
 * Trades weighted for Liberia: generators and solar carry the load when the
 * grid is down, and welding covers the burglar-proof on most homes.
 */
export const CATEGORIES = [
  { id: 'generator', name: 'Generator Repair', icon: 'bolt', hue: 42, tagline: 'Servicing, rewinding, installation', baseRateLRD: 2200, urgent: true },
  { id: 'electrical', name: 'Electrical', icon: 'plug', hue: 260, tagline: 'Wiring, breakers, meter work', baseRateLRD: 1800, urgent: true },
  { id: 'solar', name: 'Solar & Inverter', icon: 'sun', hue: 32, tagline: 'Panels, batteries, inverters', baseRateLRD: 2600 },
  { id: 'plumbing', name: 'Plumbing', icon: 'droplet', hue: 200, tagline: 'Leaks, pumps, water tanks', baseRateLRD: 1600, urgent: true },
  { id: 'ac', name: 'AC & Fridge', icon: 'snow', hue: 190, tagline: 'Gassing, servicing, mounting', baseRateLRD: 2000 },
  { id: 'carpentry', name: 'Carpentry', icon: 'hammer', hue: 24, tagline: 'Doors, wardrobes, furniture', baseRateLRD: 1400 },
  { id: 'welding', name: 'Welding & Gates', icon: 'sparks', hue: 12, tagline: 'Burglar-proof, gates, rails', baseRateLRD: 1900 },
  { id: 'masonry', name: 'Masonry & Tiling', icon: 'brick', hue: 8, tagline: 'Block work, plaster, tiles', baseRateLRD: 1500 },
  { id: 'painting', name: 'Painting', icon: 'roller', hue: 280, tagline: 'Interior, exterior, finishing', baseRateLRD: 1200 },
  { id: 'roofing', name: 'Roofing', icon: 'home', hue: 210, tagline: 'Zinc, leaks, ceiling boards', baseRateLRD: 1700 },
  { id: 'cleaning', name: 'Cleaning', icon: 'spray', hue: 160, tagline: 'Homes, offices, move-out', baseRateLRD: 900 },
  { id: 'pest', name: 'Pest Control', icon: 'bug', hue: 100, tagline: 'Fumigation, termites, rodents', baseRateLRD: 1600 },
  { id: 'auto', name: 'Auto & Pehn-Pehn', icon: 'car', hue: 220, tagline: 'Mechanics, bikes, roadside', baseRateLRD: 1800, urgent: true },
  { id: 'devices', name: 'Phone & Laptop', icon: 'phone', hue: 300, tagline: 'Screens, boards, data recovery', baseRateLRD: 1500 },
  { id: 'cctv', name: 'CCTV & Satellite', icon: 'camera', hue: 250, tagline: 'Cameras, DSTV, networking', baseRateLRD: 2400 },
  { id: 'moving', name: 'Moving & Hauling', icon: 'truck', hue: 340, tagline: 'Pickups, loading, delivery', baseRateLRD: 1300 },
]

export const PAYMENT_METHODS = [
  { id: 'momo-mtn', name: 'MTN Mobile Money', short: 'MoMo', hue: 45 },
  { id: 'momo-orange', name: 'Orange Money', short: 'Orange', hue: 24 },
  { id: 'cash', name: 'Cash on completion', short: 'Cash', hue: 150 },
]
