import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { connectMongo } from '../util/bd.js';

test('Base de données : connectMongo tente la connexion MongoDB', async () => {
    const originalConnect = mongoose.connect;
    let uriReceived = null;
    mongoose.connect = async (uri) => {
        uriReceived = uri;
        return mongoose;
    };

    try {
        await connectMongo('mongodb://localhost:27017/test-projet');
        assert.equal(uriReceived, 'mongodb://localhost:27017/test-projet');
    } finally {
        mongoose.connect = originalConnect;
    }
});

test('Base de données : tous les modèles sont enregistrés dans Mongoose', async () => {
    await import('../models/users.js');
    await import('../models/admin.js');
    await import('../models/note.js');
    await import('../models/partage.js');
    await import('../models/abonnement.js');

    assert.equal(mongoose.modelNames().includes('User'), true);
    assert.equal(mongoose.modelNames().includes('Admin'), true);
    assert.equal(mongoose.modelNames().includes('Note'), true);
    assert.equal(mongoose.modelNames().includes('Partage'), true);
    assert.equal(mongoose.modelNames().includes('Abonnement'), true);
});
