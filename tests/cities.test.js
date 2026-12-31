import test from 'node:test';
import assert from 'node:assert/strict';
import { compareNames, isClose } from '../src/core/address.js';
import { cityAtEnd, cityAtStart } from '../src/core/cities.js';

const read = (text) => { const found = cityAtEnd(text); return found && [found.rest, found.city.name]; };

test('finds the city at the end of an address, under any of its names', () => {
  assert.deepEqual(read('T Nagar, Chennai'), ['T Nagar', 'Chennai']);
  assert.deepEqual(read('Electronic City, Banglore'), ['Electronic City', 'Bengaluru']);
  assert.deepEqual(read('RK Beach Vizag'), ['RK Beach', 'Visakhapatnam']);
  assert.deepEqual(read('Rose Homes, Lake Layout, Kontamuru, Rajahmundry, Andhra Pradesh 533102'), ['Rose Homes, Lake Layout, Kontamuru', 'Rajamahendravaram']);
  assert.deepEqual(read('Seawoods Mall, Navi Mumbai, India'), ['Seawoods Mall', 'Navi Mumbai']);
  assert.deepEqual(read('Srikakulam'), ['', 'Srikakulam']);
  assert.equal(read('Skyview 20, Gachibowli'), null);
});

test('a city name at the start is only a hint', () => {
  assert.equal(cityAtEnd('Chennai Shopping Mall'), null);
  assert.equal(cityAtStart('Srikakulam RTC Complex').city.name, 'Srikakulam');
  assert.equal(cityAtStart('Srikakulam'), null);
});

test('prefers the place itself to a road or shop named after it', () => {
  const distance = (typed, name) => compareNames(typed, name).distance;
  assert.equal(distance('Arts Museum', 'The Arts Museum'), 0);
  assert.ok(distance('Inorbit Mall', 'Inorbit Mall Cyberabad') < distance('Inorbit Mall', 'Dominos Inorbit Mall'));
  assert.ok(distance('Inorbit Mall', 'Dominos Inorbit Mall') < distance('Inorbit Mall', 'Inorbit Mall Road'));
  assert.ok(distance('RK Beach', 'RK Beach Road') < distance('RK Beach', 'OYO 8485 Near Rk Beach'));
  assert.deepEqual(compareNames('RK Beach', 'RK Towers').missing, ['beac']);
});

test('forgives one slip in a long word only', () => {
  assert.ok(isClose('jubile', 'jublie'));
  assert.ok(isClose('arasavali', 'arasavili'));
  assert.ok(!isClose('sarika', 'sarikam'));
  assert.ok(!isClose('rampur', 'rajpur'));
  assert.ok(!isClose('1000', '1001'));
});
