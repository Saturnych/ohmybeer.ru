import assert from 'node:assert/strict';
import test from 'node:test';
import {
	beerYearFitsTap,
	breweryCollaborationMatches,
	normalizeBeerName,
} from '../../src/lib/untappd-match.ts';

test('tap beer matches the longer Untappd title of the same year', () => {
	assert.equal(normalizeBeerName('Кружечка Под Ёлочкой'), 'кружечка под елочкой');
	assert.equal(
		beerYearFitsTap('Кружечка под Елочкой 2027', 'Кружечка Под Ёлочкой IPA №8/2027'),
		true,
	);
	assert.equal(
		beerYearFitsTap('Кружечка под Елочкой 2027', 'Кружечка Под Ёлочкой IPA №7/2026'),
		false,
	);
	assert.equal(beerYearFitsTap('Сурикат', 'СУРИКАТ'), false);
});

test('collaboration tap matches the Untappd brewery named first', () => {
	assert.equal(breweryCollaborationMatches('Saliwa  Oh, My Beer!', 'SALIWA'), true);
	assert.equal(breweryCollaborationMatches('BIERBANK', 'BIERBANK'), false);
	assert.equal(breweryCollaborationMatches('Saliwa  Oh, My Beer!', 'Stamm Brewing'), false);
});
