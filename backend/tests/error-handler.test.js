import test from 'node:test';
import assert from 'node:assert/strict';

import errorHandler from '../handler/error-handler.js';

test('errorHandler : renvoie le statut et le message de l’erreur', () => {
    const res = {
        headersSent: false,
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };

    errorHandler({ code: 403, message: 'Accès refusé' }, {}, res, () => {});

    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { message: 'Accès refusé' });
});

test('errorHandler : transmet l’erreur si les en-têtes sont déjà envoyés', () => {
    const error = new Error('Erreur après réponse');
    let forwardedError;
    const res = { headersSent: true };

    errorHandler(error, {}, res, (nextError) => {
        forwardedError = nextError;
    });

    assert.equal(forwardedError, error);
});
