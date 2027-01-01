import test from 'node:test';
import assert from 'node:assert/strict';
import { areaAtEnd, areaNames, isGroupName, matchesQuery, nameWithoutNumber, sound, isHouseNumber, stationName } from '../src/core/address.js';

test('pulls area names out of a full address, widest first', () => {
  const address = 'Rose Homes, Plot No. 25, 231, Street Number 18, Telecom Nagar, Gachibowli, Hyderabad, Telangana 500032';
  assert.deepEqual(areaNames(address), ['Hyderabad', 'Gachibowli', 'Telecom Nagar']);
  assert.deepEqual(areaNames('Charminar'), []);
});

test('tells a real match from a similar name', () => {
  const place = (name, detail = '') => ({ name, detail });
  assert.ok(matchesQuery('Gachibowli', place('Gachibowli', 'Telangana')));
  assert.ok(matchesQuery('green apartment, kokapet, hyderabad', place('Green Apartments', 'Kokapet')));
  assert.ok(!matchesQuery('Green Homes', place('Tree Road', 'Country Homes')));
  assert.ok(!matchesQuery('Lakeview 10', place('The Lakeview', 'Ward 104 Kondapur')));
  assert.ok(!matchesQuery('Green Homes Kondapur', place('Lake View Homes', 'Kondapur')));
});

test('treats different spellings of an Indian name as the same', () => {
  assert.equal(sound('Kontamuru'), sound('Konthamuru'));
  assert.equal(sound('Seshadri'), sound('Sheshadri'));
  assert.notEqual(sound('Kottamuru'), sound('Kontamuru'));
  assert.equal(sound('Road 100'), 'road 100'); // numbers stay as they are
  assert.ok(matchesQuery('kontamuru', { name: 'Konthamuru', detail: 'Andhra Pradesh' }));
});

test('reads an address in another state', () => {
  assert.deepEqual(areaNames('Rose Homes, Lake Layout, Kontamuru, Rajamahendravaram, Andhra Pradesh 533102'), ['Rajamahendravaram', 'Kontamuru', 'Lake Layout']);
});

test('finds the area at the end of a short search', () => {
  assert.equal(areaAtEnd('Green Homes, Kondapur, Hyderabad'), 'Kondapur');
  assert.equal(areaAtEnd('Green Homes Kondapur Hyderabad'), 'Kondapur');
  assert.equal(areaAtEnd('Kondapur'), null);
});

test('finds the group a numbered building belongs to', () => {
  assert.equal(nameWithoutNumber('Lakeview 20, Gachibowli'), 'Lakeview');
  assert.equal(nameWithoutNumber('Lakeview, Gachibowli'), null);
  assert.equal(nameWithoutNumber('20 Main Road'), null);
  assert.ok(isGroupName('Lake view', 'The Lakeview'));
  assert.ok(!isGroupName('Lakeview', 'Lakeview Bakery'));
});

test('knows a house number from a building or road with a number', () => {
  for (const part of ['Plot 12', 'Plot No 12', 'Flat No. 302', 'H.No 8-2-293', 'H No: 8-2-293/A', 'D.No. 5-9', 'No 14', '#204', '8-2-293/82', '12A']) assert.ok(isHouseNumber(part), part);
  for (const part of ['Skyview 20', 'Road No 36', 'Inorbit Mall', '100 Feet Road', 'House of Cakes', 'Shoppers Stop 2']) assert.ok(!isHouseNumber(part), part);
});

test('finds the name in front of a metro or railway station', () => {
  assert.equal(stationName('Raidurg Metro Station'), 'Raidurg');
  assert.equal(stationName('Raidurg Metro'), 'Raidurg');
  assert.equal(stationName('Hitec City metro railway station'), 'Hitec City');
  for (const text of ['Raidurg Police Station', 'Majestic Bus Station', 'Metro Shoes', 'Raidurg']) assert.equal(stationName(text), null);
});
