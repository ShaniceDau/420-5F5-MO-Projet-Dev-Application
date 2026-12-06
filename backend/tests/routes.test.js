import test from 'node:test';
import assert from 'node:assert/strict';

import userRoutes from '../routes/users-routes.js';
import noteRoutes from '../routes/note-routes.js';
import partageRoutes from '../routes/partage-routes.js';
import abonnementRoutes from '../routes/abonnement-routes.js';
import adminRoutes from '../routes/admin-routes.js';

const registeredRoutes = (router) =>
    router.stack
        .filter((layer) => layer.route)
        .map((layer) => ({
            path: layer.route.path,
            methods: Object.keys(layer.route.methods)
        }));

test('Routes utilisateurs : enregistrement des opérations principales', () => {
    const routes = registeredRoutes(userRoutes);
    assert.equal(routes.some((route) => route.path === '/register' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/login' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/:email' && route.methods.includes('get')), true);
});

test('Routes notes : CRUD complet', () => {
    const routes = registeredRoutes(noteRoutes);
    assert.equal(routes.some((route) => route.path === '/' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/' && route.methods.includes('get')), true);
    assert.equal(routes.some((route) => route.path === '/:id' && route.methods.includes('put')), true);
    assert.equal(routes.some((route) => route.path === '/:id' && route.methods.includes('delete')), true);
});

test('Routes abonnements, partages et administration sont enregistrées', () => {
    assert.equal(registeredRoutes(abonnementRoutes).length, 5);
    assert.equal(registeredRoutes(partageRoutes).length, 5);

    const adminRoutesList = registeredRoutes(adminRoutes);
    assert.equal(adminRoutesList.some((route) => route.path === '/login'), true);
    assert.equal(adminRoutesList.some((route) => route.path === '/users'), true);
    assert.equal(adminRoutesList.some((route) => route.path === '/abonnements'), true);
});
