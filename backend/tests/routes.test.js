import test from 'node:test';
import assert from 'node:assert/strict';

import userRoutes from '../routes/users-routes.js';
import noteRoutes from '../routes/note-routes.js';
import partageRoutes from '../routes/partage-routes.js';
import abonnementRoutes from '../routes/abonnement-routes.js';
import adminRoutes from '../routes/admin-routes.js';
import * as userControllers from '../controllers/users-controllers.js';
import * as noteControllers from '../controllers/notes-controllers.js';
import * as partageControllers from '../controllers/partage-controllers.js';
import * as abonnementControllers from '../controllers/abonnement-controllers.js';
import * as adminControllers from '../controllers/admin-controllers.js';

const registeredRoutes = (router) =>
    router.stack
        .filter((layer) => layer.route)
        .map((layer) => ({
            path: layer.route.path,
            methods: Object.keys(layer.route.methods)
        }));

const registeredHandler = (router, path, method) =>
    router.stack
        .find((layer) => layer.route?.path === path && layer.route.methods[method])
        ?.route.stack.slice(-1)[0].handle;

test('Routes utilisateurs : enregistrement des opérations principales', () => {
    const routes = registeredRoutes(userRoutes);
    assert.equal(routes.some((route) => route.path === '/register' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/login' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/:email' && route.methods.includes('get')), true);
    assert.equal(registeredHandler(userRoutes, '/register', 'post'), userControllers.registerUser);
    assert.equal(registeredHandler(userRoutes, '/login', 'post'), userControllers.connectUser);
    assert.equal(registeredHandler(userRoutes, '/:email', 'put'), userControllers.updateUser);
    assert.equal(registeredHandler(userRoutes, '/:email', 'delete'), userControllers.deleteUser);
});

test('Routes notes : CRUD complet', () => {
    const routes = registeredRoutes(noteRoutes);
    assert.equal(routes.some((route) => route.path === '/' && route.methods.includes('post')), true);
    assert.equal(routes.some((route) => route.path === '/' && route.methods.includes('get')), true);
    assert.equal(routes.some((route) => route.path === '/:id' && route.methods.includes('put')), true);
    assert.equal(routes.some((route) => route.path === '/:id' && route.methods.includes('delete')), true);
    assert.equal(registeredHandler(noteRoutes, '/', 'post'), noteControllers.createNote);
    assert.equal(registeredHandler(noteRoutes, '/:id', 'get'), noteControllers.getNote);
    assert.equal(registeredHandler(noteRoutes, '/:id', 'put'), noteControllers.updateNote);
    assert.equal(registeredHandler(noteRoutes, '/:id', 'delete'), noteControllers.deleteNote);
});

test('Routes abonnements, partages et administration sont enregistrées', () => {
    const subscriptionPaths = registeredRoutes(abonnementRoutes);
    const partagePaths = registeredRoutes(partageRoutes);
    assert.equal(subscriptionPaths.length, 5);
    assert.equal(partagePaths.length, 5);
    assert.equal(registeredHandler(abonnementRoutes, '/', 'post'), abonnementControllers.createAbonnement);
    assert.equal(registeredHandler(abonnementRoutes, '/:id', 'put'), abonnementControllers.updateAbonnement);
    assert.equal(registeredHandler(abonnementRoutes, '/:id', 'delete'), abonnementControllers.deleteAbonnement);
    assert.equal(registeredHandler(partageRoutes, '/', 'post'), partageControllers.createPartage);
    assert.equal(registeredHandler(partageRoutes, '/:id', 'put'), partageControllers.updatePartage);
    assert.equal(registeredHandler(partageRoutes, '/:id', 'delete'), partageControllers.deletePartage);

    const adminRoutesList = registeredRoutes(adminRoutes);
    assert.equal(adminRoutesList.some((route) => route.path === '/login'), true);
    assert.equal(adminRoutesList.some((route) => route.path === '/users'), true);
    assert.equal(adminRoutesList.some((route) => route.path === '/abonnements'), true);
    assert.equal(registeredHandler(adminRoutes, '/login', 'post'), adminControllers.connectAdmin);
    assert.equal(registeredHandler(adminRoutes, '/users', 'get'), adminControllers.getUsers);
    assert.equal(registeredHandler(adminRoutes, '/abonnements', 'get'), adminControllers.getAbonnements);
});
