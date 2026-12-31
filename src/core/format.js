// Turns numbers into text, such as 6.8 km or 29 min.
export const formatKm = (km) => `${km.toFixed(1)} km`;

export const formatLength = (metres) => metres >= 950 ? formatKm(metres / 1000) : `${Math.max(10, Math.round(metres / 10) * 10)} m`;

export const formatMinutes = (seconds) => {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
};

export const coordinateName = ([lon, lat]) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
