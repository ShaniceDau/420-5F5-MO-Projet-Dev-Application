import { vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { appelApi } from "../api";

export function fauxAuth(changements = {}) {
    return {
        loggedIn: true,
        userId: "u1",
        email: "sha@nota.com",
        role: "user",
        login: vi.fn(),
        logout: vi.fn(),
        ...changements,
    };
}

//affiche un composant avec un AuthContext et un routeur
export function afficher(element, { auth = fauxAuth(), route = "/", chemin = "/" } = {}) {
    render(
        <AuthContext.Provider value={auth}>
            <MemoryRouter initialEntries={[route]}>
                <Routes>
                    <Route path={chemin} element={element} />
                    <Route path="*" element={<p>Autre page</p>} />
                </Routes>
            </MemoryRouter>
        </AuthContext.Provider>
    );
    return auth;
}

//cree une erreur comme appelApi
export function erreurHttp(status, message = "Erreur " + status) {
    return Object.assign(new Error(message), { status });
}

//erreur quand le backend est eteint 
export const erreurReseau = () => new TypeError("Failed to fetch");

//une reponse qui n'arrive jamais 
export const EN_ATTENTE = Symbol("en attente");

//definit les fausses reponses du backend par "METHODE /chemin"
export function repondre(reponses) {
    vi.mocked(appelApi).mockImplementation((chemin, { methode = "GET" } = {}) => {
        const cle = `${methode} ${chemin}`;
        if (!(cle in reponses)) return Promise.reject(erreurHttp(404, "Route non prevue : " + cle));
        const reponse = reponses[cle];
        if (reponse === EN_ATTENTE) return new Promise(() => {});
        if (reponse instanceof Error) return Promise.reject(reponse);
        return Promise.resolve(typeof reponse === "function" ? reponse() : reponse);
    });
}

//une promesse qu'on resout nous-meme
export function promesseControlee() {
    let resoudre;
    const promesse = new Promise((r) => (resoudre = r));
    return { promesse, resoudre };
}

export const NOTE_A_MOI = {
    _id: "n1",
    title: "Liste épicerie",
    content: "Lait, pain",
    userId: "u1",
    updatedAt: "2026-11-20",
};

export const NOTE_D_UN_AUTRE = {
    _id: "n9",
    title: "Note de Shanice",
    content: "Secret",
    userId: "u2",
    updatedAt: "2026-11-21",
};

export const UTILISATEUR = {
    _id: "u1",
    name: "Shanice Daudier",
    email: "sha@nota.com",
    createdAt: "2026-11-01",
};