// Satellite photos of the ground from TomTom. Stays off until there is a key.
import { TOMTOM_URL } from '../config.js';
import { TOMTOM_KEY } from '../core/keys.js';

export const hasSatellite = Boolean(TOMTOM_KEY);

export const satelliteTiles = () => `${TOMTOM_URL}/map/1/tile/sat/main/{z}/{x}/{y}.jpg?key=${TOMTOM_KEY}`;
