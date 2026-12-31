import test from 'node:test';
import assert from 'node:assert/strict';
import { isSameBuilding, shortAddress } from '../src/services/address-search.service.js';

const address = 'Rose Homes, Plot No. 25, 231, Street Number 18, Lake Colony, Telecom Nagar, Gachibowli, Hyderabad, Telangana 500032';
const result = (name, freeformAddress, postalCode) => ({ poi: { name }, address: { freeformAddress, postalCode } });

test('shortens a long address to the building and its areas', () => {
  assert.equal(shortAddress(address), 'Rose Homes, Telecom Nagar, Gachibowli, Hyderabad');
  assert.equal(shortAddress('Rose Homes'), 'Rose Homes');
});

test('accepts the right building, not the same name elsewhere', () => {
  assert.ok(isSameBuilding(address, result('Rose Homes', 'Telecom Nagar Street 18, Hyderabad', '500032')));
  assert.ok(isSameBuilding('Rose Homes, Telecom Nagar', result('Rose Homes', 'Telecom Nagar Street 18, Hyderabad', '500032')));
  assert.ok(isSameBuilding('Rose Homes Gachibowli', result('Rose Homes', 'Telecom Nagar Street 18, Hyderabad', '500032')));
  assert.ok(!isSameBuilding(address, result('Rose Homes', 'Main Road, Kukatpally, Hyderabad', '500072')));
  assert.ok(isSameBuilding('Lakeview 10', result('The Lake View 10', 'Hitech City, Hyderabad')));
  assert.ok(!isSameBuilding('Lakeview 20', result('The Lake View 10', 'Hitech City, Hyderabad')));
  assert.ok(!isSameBuilding('Lakeview 1', result('The Lake View 10', 'Hitech City, Hyderabad')));
  assert.ok(!isSameBuilding('lake view 20', result('Lake View', 'Banjara Hills, Hyderabad')));
  assert.ok(!isSameBuilding(address, result('Vista Homes', 'Telecom Nagar Street 18, Hyderabad', '500032')));
});
