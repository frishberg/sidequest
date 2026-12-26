import assert from 'node:assert/strict';
import test from 'node:test';
import { parForDrink } from './par.ts';

test('assigns Pub Golf par from the drink order', () => {
  const cases = [
    ['Shot of Fernet', 1],
    ['Guinness', 4],
    ['Pint of IPA', 3],
    ['Negroni', 3],
    ['Glass of prosecco', 2],
    ['PBR and a bourbon shot', 3],
    ['Whiskey shot and cheap beer', 3],
    ["Bartender's choice cocktail", 3],
  ];

  for (const [order, expected] of cases) {
    assert.equal(parForDrink(order), expected, order);
  }
});
