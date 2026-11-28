import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import LoginForm from "./LoginForm";
import { appelApi } from "../../api";

//on remplace appelApi par une fausse fonction aucun vrai appel au backend
vi.mock("../../api", () => ({
    appelApi: vi.fn(),
    MESSAGE_SERVEUR: "Impossible de joindre le serveur. Vérifiez que le backend est lancé.",
}));

function afficher(admin = false) {
    const auth = { login: vi.fn(), logout: vi.fn() };
    render(
        <AuthContext.Provider value={auth}>
            <MemoryRouter>
                <LoginForm admin={admin} />
            </MemoryRouter>
        </AuthContext.Provider>
    );
    return auth;
}

async function remplir(email, motDePasse) {
    const user = userEvent.setup();
    if (email) await user.type(screen.getByLabelText(/courriel/i), email);
    if (motDePasse) await user.type(screen.getByLabelText(/mot de passe/i), motDePasse);
    await user.click(screen.getByRole("button", { name: "Se connecter" }));
}
//partir à 0 avant chaque test
beforeEach(() => {
    vi.mocked(appelApi).mockReset();   
});

describe("LoginForm", () => {
    it("affiche les erreurs quand les champs sont vides", async () => {
        afficher();
        await remplir("", "");

        expect(screen.getByText("Le courriel est requis")).toBeInTheDocument();
        expect(screen.getByText("Le mot de passe est requis")).toBeInTheDocument();
        expect(appelApi).not.toHaveBeenCalled();
    });

    it("connecte l'utilisateur avec son _id quand le backend répond OK", async () => {
        vi.mocked(appelApi).mockResolvedValue({ user: { _id: "u1", email: "sha@nota.com" } });
        const auth = afficher();

        await remplir("Sha@nota.com", "abc123");

        expect(appelApi).toHaveBeenCalledWith("/users/login", {
            methode: "POST",
            corps: { email: "sha@nota.com", password: "abc123" },  
        });
        expect(auth.login).toHaveBeenCalledWith("u1", "sha@nota.com", "user");
    });

    it("affiche 'Courriel ou mot de passe incorrect' pour une erreur 401", async () => {
        vi.mocked(appelApi).mockRejectedValue(Object.assign(new Error("Invalid password"), { status: 401 }));
        const auth = afficher();

        await remplir("sha@nota.com", "mauvais");

        expect(await screen.findByText("Courriel ou mot de passe incorrect")).toBeInTheDocument();
        expect(auth.login).not.toHaveBeenCalled();
    });

    it("affiche le message serveur quand le backend est éteint", async () => {
        vi.mocked(appelApi).mockRejectedValue(new TypeError("Failed to fetch"));
        afficher();

        await remplir("sha@nota.com", "abc123");

        expect(await screen.findByText(/Impossible de joindre le serveur/)).toBeInTheDocument();
    });

    it("utilise la route admin sur /admin/login", async () => {
        vi.mocked(appelApi).mockResolvedValue({ admin: { id: "a1", email: "admin@nota.com" } });
        const auth = afficher(true);

        await remplir("admin@nota.com", "admin123");

        expect(appelApi).toHaveBeenCalledWith("/admins/login", expect.anything());
        expect(auth.login).toHaveBeenCalledWith("a1", "admin@nota.com", "admin");
    });
});