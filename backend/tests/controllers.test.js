import test from 'node:test';
import assert from 'node:assert/strict';

import Note from '../models/note.js';
import Abonnement from '../models/abonnement.js';
import User from '../models/users.js';
import Admin from '../models/admin.js';
import { createNote, getNote } from '../controllers/notes-controllers.js';
import { registerUser, connectUser } from '../controllers/users-controllers.js';
import { connectAdmin } from '../controllers/admin-controllers.js';

const mockResponse = () => {
    const result = { statusCode: 200, body: null };
    result.status = (code) => {
        result.statusCode = code;
        return result;
    };
    result.json = (body) => {
        result.body = body;
        return result;
    };
    return result;
};

test('Contrôleur notes : refuse une création sans champs requis', async () => {
    const res = mockResponse();
    await createNote({ body: { title: '', content: '', userId: '' } }, res);

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /required/);
});

test('Contrôleur notes : retourne 404 quand la note n’existe pas', async () => {
    const original = Note.findById;
    Note.findById = async () => null;

    try {
        const res = mockResponse();
        await getNote({ params: { id: '507f1f77bcf86cd799439011' } }, res);
        assert.equal(res.statusCode, 404);
        assert.equal(res.body.message, 'Note not found');
    } finally {
        Note.findById = original;
    }
});

test('Contrôleur notes : bloque le 11e ajout au forfait gratuit', async () => {
    const originalCount = Note.countDocuments;
    const originalFindOne = Abonnement.findOne;

    Note.countDocuments = async () => 10;
    Abonnement.findOne = () => ({
        sort: () => ({
            exec: async () => ({ type: 'gratuit' })
        })
    });

    try {
        const res = mockResponse();
        await createNote({
            body: {
                title: 'Onzième note',
                content: 'Contenu',
                userId: '507f1f77bcf86cd799439011'
            }
        }, res);
        assert.equal(res.statusCode, 403);
    } finally {
        Note.countDocuments = originalCount;
        Abonnement.findOne = originalFindOne;
    }
});

test('Contrôleur utilisateur : refuse un courriel déjà enregistré', async () => {
    const original = User.findOne;
    User.findOne = async () => ({ email: 'test@example.com' });

    try {
        const res = mockResponse();
        await registerUser({
            body: { name: 'Test', email: 'test@example.com', password: 'secret' }
        }, res);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.message, 'User already exists');
    } finally {
        User.findOne = original;
    }
});

test('Contrôleur authentification : valide les identifiants utilisateur', async () => {
    const original = User.findOne;
    User.findOne = async () => ({ email: 'test@example.com', password: 'secret' });

    try {
        const res = mockResponse();
        await connectUser({
            body: { email: 'test@example.com', password: 'secret' }
        }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.message, 'User authenticated successfully');
    } finally {
        User.findOne = original;
    }
});

test('Contrôleur administrateur : retourne 401 pour un mauvais mot de passe', async () => {
    const original = Admin.findOne;
    Admin.findOne = async () => ({
        _id: '507f1f77bcf86cd799439011',
        name: 'Admin',
        email: 'admin@example.com',
        password: 'bon',
        permissions: []
    });

    try {
        const res = mockResponse();
        await connectAdmin({
            body: { email: 'admin@example.com', password: 'mauvais' }
        }, res);
        assert.equal(res.statusCode, 401);
        assert.equal(res.body.message, 'Invalid password');
    } finally {
        Admin.findOne = original;
    }
});
