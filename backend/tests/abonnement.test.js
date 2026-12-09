import test from 'node:test';
import assert from 'node:assert/strict';

import Abonnement from '../models/abonnement.js';
import { getMaxNotesForPlan, canCreateNote } from '../util/abonnement-limit.js';

test('le plan gratuit autorise jusqu’à 10 notes', () => {
    assert.equal(getMaxNotesForPlan('gratuit'), 10);
    assert.equal(canCreateNote('gratuit', 9), true);
    assert.equal(canCreateNote('gratuit', 10), false);
});

test('le plan premium autorise un nombre illimité de notes', () => {
    assert.equal(getMaxNotesForPlan('premium'), Number.POSITIVE_INFINITY);
    assert.equal(canCreateNote('premium', 100), true);
});

test('un plan inconnu est traité comme gratuit', () => {
    assert.equal(getMaxNotesForPlan('autre'), 10);
    assert.equal(canCreateNote('autre', 10), false);
});

test('le modèle Abonnement valide le type et l’utilisateur', () => {
    const valid = new Abonnement({
        userId: '507f1f77bcf86cd799439011',
        type: 'premium',
        endDate: new Date('2030-01-01')
    });
    assert.equal(valid.validateSync(), undefined);

    const invalid = new Abonnement({
        userId: '507f1f77bcf86cd799439011',
        type: 'familial',
        endDate: new Date('2030-01-01')
    });
    assert.equal(invalid.validateSync().errors.type != null, true);
});

test('le modèle Abonnement exige une date de fin et fournit une date de début par défaut', () => {
    const abonnement = new Abonnement({
        userId: '507f1f77bcf86cd799439011',
        type: 'gratuit'
    });

    assert.equal(abonnement.startDate instanceof Date, true);
    assert.equal(abonnement.validateSync().errors.endDate != null, true);
});
