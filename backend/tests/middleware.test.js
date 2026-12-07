import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

import checkAuth from '../middleware/check-auth.js';

const SECRET = 'test-jwt-secret';
process.env.JWT_SECRET = SECRET;

test('checkAuth : valide un jeton Bearer et expose les données utilisateur', () => {
    const token = jwt.sign({ userId: 'user-123', email: 'user@example.com', role: 'user' }, SECRET);
    const req = { method: 'GET', headers: { authorization: `Bearer ${token}` } };
    let nextCalled = false;

    checkAuth(req, {}, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.userData, {
        userId: 'user-123',
        email: 'user@example.com',
        role: 'user'
    });
});

test('checkAuth : rejette un jeton absent ou invalide avec une erreur 401', () => {
    for (const authorization of [undefined, 'Bearer invalid-token']) {
        const req = { method: 'GET', headers: { authorization } };
        let nextError;

        checkAuth(req, {}, (error) => {
            nextError = error;
        });

        assert.equal(nextError.statusCode, 401);
        assert.equal(nextError.message, 'Authentication failed!');
    }
});

test('checkAuth : laisse passer les requêtes OPTIONS', () => {
    const req = { method: 'OPTIONS', headers: {} };
    let nextCalled = false;

    checkAuth(req, {}, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
});
