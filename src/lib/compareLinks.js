// Public search entry points only. No documented public prefill contract has
// been established for these providers; never interpolate trip data into URLs.
const providers = {
  train: [{ label: "IRCTC", href: "https://www.irctc.co.in/nget/train-search" }],
  flight: [
    { label: "Google Flights", href: "https://www.google.com/travel/flights" },
    { label: "Skyscanner", href: "https://www.skyscanner.net/" },
  ],
  bus: [{ label: "redBus", href: "https://www.redbus.in/" }],
  cab: [{ label: "Uber", href: "https://m.uber.com/" }],
  stay: [
    { label: "Booking.com", href: "https://www.booking.com/" },
    { label: "Hotels.com", href: "https://www.hotels.com/" },
  ],
};
const links = (kind) => (providers[kind] ?? []).map((link) => ({ ...link }));
export const trainCompareLinks = () => links("train");
export const flightCompareLinks = () => links("flight");
export const busCompareLinks = () => links("bus");
export const cabCompareLinks = () => links("cab");
export const stayCompareLinks = () => links("stay");
export const journeyCompareLinks = (mode) => links(mode);
