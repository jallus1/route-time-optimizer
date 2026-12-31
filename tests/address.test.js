import test from 'node:test';
import assert from 'node:assert/strict';
import { areaAtEnd, areaNames, isGroupName, isSameName, matchesQuery, nameWithoutNumber, sound } from '../src/core/address.js';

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

test('does not mix up buildings with nearly the same name', () => {
  assert.ok(!isSameName(['sarika', 'residency'], ['sri', 'sarikam', 'residency']));
  assert.ok(isSameName(['sarika', 'residency'], ['sarika', 'residency']));
  assert.ok(isSameName(['rose', 'apartment'], ['rose', 'apartments']));
  assert.ok(isSameName(['rose', 'resid'], ['rose', 'residency']));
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
