import test from 'node:test';
import assert from 'node:assert/strict';
import { bestMatch } from '../src/services/search.service.js';
import { sortPlaces } from '../src/services/ola-search.service.js';

const answer = (main_text, secondary_text, lat, lng) => ({ description: `${main_text}, ${secondary_text}`, structured_formatting: { main_text, secondary_text }, geometry: { location: { lat, lng } } });
const names = (places) => places.map(({ name }) => name);

test('reads an answer from Ola Maps', () => {
  const { exact: [place] } = sortPlaces('inorbit mall', [answer('Inorbit Mall', 'Mindspace Road, Madhapur, Hyderabad, Telangana, India', 17.43, 78.38)]);
  assert.deepEqual(place, { name: 'Inorbit Mall', detail: 'Mindspace Road, Madhapur, Hyderabad, Telangana', at: [78.38, 17.43],
    query: 'Inorbit Mall, Mindspace Road, Madhapur, Hyderabad, Telangana, India' });
});

test('does not call an Ola Maps answer exact when it is another place', () => {
  const here = answer('Raidurg Metro', 'Madhapur, Hyderabad, Telangana, India', 17.44, 78.37);
  const other = answer('MGBS Metro Station', 'Gowliguda, Hyderabad, Telangana, India', 17.38, 78.48);
  const found = sortPlaces('Raidurg Metro Station, Hyderabad 500081', [other, here]);
  assert.deepEqual([names(found.exact), names(found.similar)], [['Raidurg Metro'], ['MGBS Metro Station']]);
  const mall = (city, lat, lng) => answer('Inorbit Mall', `${city}, India`, lat, lng);
  const city = sortPlaces('Inorbit Mall, Vizag', [mall('Hyderabad, Telangana', 17.43, 78.38), mall('Visakhapatnam, Andhra Pradesh', 17.72, 83.31)]);
  assert.deepEqual(city.exact.map(({ at }) => at[0]), [83.31]); // the one in the typed city, whatever the spelling
  assert.deepEqual(sortPlaces('Lakeview 20', [answer('Lakeview 10', 'Hyderabad', 17.4, 78.4), { description: 'No position' }]).exact, []);
});

test('uses an exact match, then the area, and never guesses from a similar name', () => {
  const [exact, area, similar] = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
  assert.equal(bestMatch({ exact: [exact], areas: [area], similar: [] }), exact);
  assert.equal(bestMatch({ exact: [], areas: [area], similar: [similar] }), area);
  assert.equal(bestMatch({ exact: [], areas: [], similar: [similar] }), null);
});
