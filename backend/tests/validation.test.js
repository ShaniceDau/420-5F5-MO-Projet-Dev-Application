import test from 'node:test';
import assert from 'node:assert/strict';

import User from '../models/users.js';
import Admin from '../models/admin.js';
import Note from '../models/note.js';
import Partage from '../models/partage.js';

test('Utilisateur : les champs requis sont obligatoires', () => {
    const user = new User({});
    const error = user.validateSync();

    assert.equal(error.errors.name != null, true);
    assert.equal(error.errors.email != null, true);
    assert.equal(error.errors.password != null, true);
});

test('Utilisateur : l’adresse courriel doit être valide', () => {
    const user = new User({ name: 'Test', email: 'invalide', password: 'secret' });
    assert.equal(user.validateSync().errors.email != null, true);
});

test('Note : les champs requis et l’utilisateur sont validés', () => {
    const note = new Note({
        userId: '507f1f77bcf86cd799439011',
        title: 'Ma note',
        content: 'Contenu'
    });
    assert.equal(note.validateSync(), undefined);

    const invalidNote = new Note({});
    assert.equal(invalidNote.validateSync().errors.userId != null, true);
    assert.equal(invalidNote.validateSync().errors.title != null, true);
    assert.equal(invalidNote.validateSync().errors.content != null, true);
});

test('Partage : les trois identifiants sont obligatoires', () => {
    const partage = new Partage({
        noteId: '507f1f77bcf86cd799439012',
        sharedBy: '507f1f77bcf86cd799439013',
        sharedWith: '507f1f77bcf86cd799439014'
    });
    assert.equal(partage.validateSync(), undefined);

    const invalidPartage = new Partage({});
    const error = invalidPartage.validateSync();
    assert.equal(error.errors.noteId != null, true);
    assert.equal(error.errors.sharedBy != null, true);
    assert.equal(error.errors.sharedWith != null, true);
});

test('Administrateur : les champs requis sont validés', () => {
    const admin = new Admin({
        name: 'Admin',
        email: 'admin@example.com',
        password: 'secret'
    });
    assert.equal(admin.validateSync(), undefined);

    const invalidAdmin = new Admin({ name: 'Admin', email: 'invalide', password: 'secret' });
    assert.equal(invalidAdmin.validateSync().errors.email != null, true);
});
