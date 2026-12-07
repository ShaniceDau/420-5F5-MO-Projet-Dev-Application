import test from 'node:test';
import assert from 'node:assert/strict';

import Note from '../models/note.js';
import Abonnement from '../models/abonnement.js';
import User from '../models/users.js';
import Admin from '../models/admin.js';
import Partage from '../models/partage.js';
import { createNote, getNote } from '../controllers/notes-controllers.js';
import { registerUser, connectUser, updateUser, deleteUser } from '../controllers/users-controllers.js';
import { connectAdmin } from '../controllers/admin-controllers.js';
import {
    createAbonnement,
    updateAbonnement,
    deleteAbonnement
} from '../controllers/abonnement-controllers.js';
import {
    createPartage,
    updatePartage,
    deletePartage
} from '../controllers/partage-controllers.js';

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

test('Contrôleur notes : permet une note premium même après la limite gratuite', async () => {
    const originalCount = Note.countDocuments;
    const originalFindOne = Abonnement.findOne;
    const originalSave = Note.prototype.save;
    Note.countDocuments = async () => 10;
    Abonnement.findOne = () => ({
        sort: () => ({ exec: async () => ({ type: 'premium' }) })
    });
    Note.prototype.save = async function () { return this; };

    try {
        const res = mockResponse();
        await createNote({
            body: {
                title: 'Note premium',
                content: 'Contenu',
                userId: '507f1f77bcf86cd799439011'
            }
        }, res);

        assert.equal(res.statusCode, 201);
        assert.equal(res.body.title, 'Note premium');
    } finally {
        Note.countDocuments = originalCount;
        Abonnement.findOne = originalFindOne;
        Note.prototype.save = originalSave;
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

test('Contrôleur utilisateur : met à jour le nom et supprime un utilisateur', async () => {
    const originalUpdate = User.findOneAndUpdate;
    const originalDelete = User.findOneAndDelete;
    User.findOneAndUpdate = async (filter, update, options) => {
        assert.deepEqual(filter, { email: 'test@example.com' });
        assert.deepEqual(update, { name: 'Nouveau nom', password: undefined });
        assert.deepEqual(options, { new: true });
        return { name: 'Nouveau nom', email: 'test@example.com' };
    };
    User.findOneAndDelete = async () => ({ email: 'test@example.com' });

    try {
        const updateRes = mockResponse();
        await updateUser({
            params: { email: 'test@example.com' },
            body: { name: 'Nouveau nom' }
        }, updateRes);
        assert.equal(updateRes.statusCode, 200);
        assert.equal(updateRes.body.name, 'Nouveau nom');

        const deleteRes = mockResponse();
        await deleteUser({ params: { email: 'test@example.com' } }, deleteRes);
        assert.equal(deleteRes.statusCode, 200);
        assert.equal(deleteRes.body.message, 'User deleted successfully');
    } finally {
        User.findOneAndUpdate = originalUpdate;
        User.findOneAndDelete = originalDelete;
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

test('Contrôleur authentification : distingue utilisateur absent et mot de passe invalide', async () => {
    const original = User.findOne;

    try {
        User.findOne = async () => null;
        const missingRes = mockResponse();
        await connectUser({ body: { email: 'absent@example.com', password: 'secret' } }, missingRes);
        assert.equal(missingRes.statusCode, 404);
        assert.equal(missingRes.body.message, 'User not found');

        User.findOne = async () => ({ email: 'test@example.com', password: 'correct' });
        const passwordRes = mockResponse();
        await connectUser({ body: { email: 'test@example.com', password: 'incorrect' } }, passwordRes);
        assert.equal(passwordRes.statusCode, 401);
        assert.equal(passwordRes.body.message, 'Invalid password');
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

test('Contrôleur abonnement : valide la création et met à jour le type', async () => {
    const originalSave = Abonnement.prototype.save;
    const originalUpdate = Abonnement.findByIdAndUpdate;
    Abonnement.prototype.save = async function () { return this; };
    Abonnement.findByIdAndUpdate = async (id, update, options) => {
        assert.equal(id, '507f1f77bcf86cd799439015');
        assert.deepEqual(update, {
            userId: '507f1f77bcf86cd799439011',
            type: 'gratuit',
            startDate: undefined,
            endDate: undefined
        });
        assert.deepEqual(options, { new: true });
        return { type: 'gratuit' };
    };

    try {
        const invalidRes = mockResponse();
        await createAbonnement({ body: { userId: 'u1', type: 'premium' } }, invalidRes);
        assert.equal(invalidRes.statusCode, 400);

        const createRes = mockResponse();
        await createAbonnement({
            body: { userId: '507f1f77bcf86cd799439011', type: 'premium', endDate: '2030-01-01' }
        }, createRes);
        assert.equal(createRes.statusCode, 201);
        assert.equal(createRes.body.type, 'premium');

        const updateRes = mockResponse();
        await updateAbonnement({
            params: { id: '507f1f77bcf86cd799439015' },
            body: { userId: '507f1f77bcf86cd799439011', type: 'gratuit' }
        }, updateRes);
        assert.equal(updateRes.statusCode, 200);
        assert.equal(updateRes.body.type, 'gratuit');
    } finally {
        Abonnement.prototype.save = originalSave;
        Abonnement.findByIdAndUpdate = originalUpdate;
    }
});

test('Contrôleur abonnement : suppression retourne 404 lorsque l’abonnement est absent', async () => {
    const original = Abonnement.findByIdAndDelete;
    Abonnement.findByIdAndDelete = async () => null;

    try {
        const res = mockResponse();
        await deleteAbonnement({ params: { id: '507f1f77bcf86cd799439015' } }, res);
        assert.equal(res.statusCode, 404);
        assert.equal(res.body.message, 'Abonnement not found');
    } finally {
        Abonnement.findByIdAndDelete = original;
    }
});

test('Contrôleur partage : crée, met à jour et supprime un partage', async () => {
    const originalSave = Partage.prototype.save;
    const originalUpdate = Partage.findByIdAndUpdate;
    const originalDelete = Partage.findByIdAndDelete;
    Partage.prototype.save = async function () { return this; };
    Partage.findByIdAndUpdate = async () => ({ sharedWith: '507f1f77bcf86cd799439014' });
    Partage.findByIdAndDelete = async () => ({ _id: '507f1f77bcf86cd799439016' });

    try {
        const invalidRes = mockResponse();
        await createPartage({ body: { noteId: 'n1', sharedBy: 'u1' } }, invalidRes);
        assert.equal(invalidRes.statusCode, 400);

        const createRes = mockResponse();
        await createPartage({
            body: {
                noteId: '507f1f77bcf86cd799439012',
                sharedBy: '507f1f77bcf86cd799439013',
                sharedWith: '507f1f77bcf86cd799439014'
            }
        }, createRes);
        assert.equal(createRes.statusCode, 201);

        const updateRes = mockResponse();
        await updatePartage({
            params: { id: '507f1f77bcf86cd799439016' },
            body: { sharedWith: '507f1f77bcf86cd799439014' }
        }, updateRes);
        assert.equal(updateRes.statusCode, 200);

        const deleteRes = mockResponse();
        await deletePartage({ params: { id: '507f1f77bcf86cd799439016' } }, deleteRes);
        assert.equal(deleteRes.statusCode, 200);
        assert.equal(deleteRes.body.message, 'Partage deleted successfully');
    } finally {
        Partage.prototype.save = originalSave;
        Partage.findByIdAndUpdate = originalUpdate;
        Partage.findByIdAndDelete = originalDelete;
    }
});
