// Look-and-feel lookup tables (not editable in the CMS).
// Class names are written out in full so Tailwind can find them.

// Vehicle feature icons: the CMS stores the short key, the page shows the icon.
export const featureIcons = {
  ac:        { fa: 'fa-solid fa-snowflake',        color: 'text-brand-sky' },
  tv:        { fa: 'fa-solid fa-tv',               color: 'text-brand-sky' },
  luggage:   { fa: 'fa-solid fa-suitcase-rolling', color: 'text-brand-sky' },
  wifi:      { fa: 'fa-solid fa-wifi',             color: 'text-brand-sky' },
  seat:      { fa: 'fa-solid fa-chair',            color: 'text-brand-sky' },
  route:     { fa: 'fa-solid fa-route',            color: 'text-brand-sky' },
  bolt:      { fa: 'fa-solid fa-bolt',             color: 'text-brand-sky' },
  plane:     { fa: 'fa-solid fa-plane-arrival',    color: 'text-brand-sky' },
  briefcase: { fa: 'fa-solid fa-briefcase',        color: 'text-brand-sky' },
  driver:    { fa: 'fa-solid fa-user-tie',         color: 'text-brand-sky' },
  party:     { fa: 'fa-solid fa-champagne-glasses', color: 'text-brand-sky' },
  music:     { fa: 'fa-solid fa-music',            color: 'text-brand-sky' },
  star:      { fa: 'fa-solid fa-star',             color: 'text-brand-sky' },
  shield:    { fa: 'fa-solid fa-shield-halved',    color: 'text-brand-sky' },
  ring:      { fa: 'fa-solid fa-ring',             color: 'text-brand-sky' },
  heart:     { fa: 'fa-solid fa-heart',            color: 'text-brand-red' },
  check:     { fa: 'fa-solid fa-circle-check',     color: 'text-brand-sky' },
};

// Small icon at the bottom-left of a tour card.
export const tourIcons = {
  car:   { fa: 'fa-solid fa-car',         color: 'text-emerald-400' },
  van:   { fa: 'fa-solid fa-van-shuttle', color: 'text-emerald-400' },
  bus:   { fa: 'fa-solid fa-bus',         color: 'text-emerald-400' },
  sun:   { fa: 'fa-solid fa-sun',         color: 'text-amber-400' },
  star:  { fa: 'fa-solid fa-star',        color: 'text-amber-400' },
  check: { fa: 'fa-solid fa-circle-check', color: 'text-emerald-400' },
};

// Coloured badge on the top-left of vehicle cards.
export const vehicleBadgeColors = {
  navy:  'bg-brand-navy/90 backdrop-blur-md text-white font-bold',
  sky:   'bg-sky-600/90 backdrop-blur-md text-white font-bold',
  green: 'bg-emerald-600/90 backdrop-blur-md text-white font-bold',
  gold:  'bg-amber-500 text-slate-950 font-extrabold',
};

// Coloured badge on the top-left of tour cards.
export const tourBadgeColors = {
  red:   'bg-brand-red text-white font-bold',
  green: 'bg-emerald-600 text-white font-bold',
  gold:  'bg-amber-500 text-slate-950 font-extrabold',
};

// Filter buttons above the fleet grid (a button is hidden when no vehicle uses it).
export const fleetCategories = [
  { key: 'car', label: 'Sedans & VIP Cars' },
  { key: 'van', label: 'KDH Tourist Vans' },
  { key: 'bus', label: 'Luxury Buses' },
];

// Colour used in the placehold.co fallback image for each vehicle category.
export const fallbackColors = { bus: '0F172A', van: '0284C7', car: '1E293B' };

// Phone icons by position (repeat when there are more than two numbers).
export const phoneIconsTop = [
  { fa: 'fa-solid fa-phone',         color: 'text-brand-sky' },
  { fa: 'fa-solid fa-mobile-screen', color: 'text-brand-red' },
];
export const phoneIconsHero = [
  { fa: 'fa-solid fa-phone-volume', color: 'text-emerald-400' },
  { fa: 'fa-solid fa-headset',      color: 'text-sky-400' },
];

// Social links shown in the footer.
export const socialIcons = {
  facebook:    { fa: 'fa-brands fa-facebook',    label: 'Facebook' },
  instagram:   { fa: 'fa-brands fa-instagram',   label: 'Instagram' },
  tiktok:      { fa: 'fa-brands fa-tiktok',      label: 'TikTok' },
  youtube:     { fa: 'fa-brands fa-youtube',     label: 'YouTube' },
  tripadvisor: { fa: 'fa-brands fa-tripadvisor', label: 'Tripadvisor' },
  google:      { fa: 'fa-brands fa-google',      label: 'Google' },
};

export default {
  featureIcons,
  tourIcons,
  vehicleBadgeColors,
  tourBadgeColors,
  fleetCategories,
  fallbackColors,
  phoneIconsTop,
  phoneIconsHero,
  socialIcons,
};
