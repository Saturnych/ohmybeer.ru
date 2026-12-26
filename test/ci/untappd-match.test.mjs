import assert from 'node:assert/strict';
import test from 'node:test';
import { beerNameFitsTap, breweryNameMatches } from '../../src/lib/search.ts';

test('tap beer matches the longer Untappd title of the same year', () => {
	assert.equal(
		beerNameFitsTap('Кружечка под Елочкой 2027', 'Кружечка Под Ёлочкой IPA №8/2027'),
		true,
	);
	assert.equal(
		beerNameFitsTap('Кружечка под Елочкой 2027', 'Кружечка Под Ёлочкой IPA №7/2026'),
		false,
	);
	assert.equal(beerNameFitsTap('Сурикат', 'СУРИКАТ'), true);
	assert.equal(beerNameFitsTap('Everytime Everywhere', 'Everytime Ewerywhere'), false);
});

test('collaboration tap matches the Untappd brewery named first', () => {
	assert.equal(breweryNameMatches({ brewery: 'Saliwa  Oh, My Beer!' }, 'SALIWA'), true);
	assert.equal(breweryNameMatches({ brewery: 'BIERBANK' }, 'BIERBANK'), true);
	assert.equal(breweryNameMatches({ brewery: 'Saliwa  Oh, My Beer!' }, 'Stamm Brewing'), false);
});
