import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appelApi } from "../../api";
import { afficher, fauxAuth, repondre, erreurHttp, erreurReseau, UTILISATEUR } from "../outils";
import LoginForm from "../../components/loginForm/LoginForm";
import Signup from "../../components/signupForm/SignupForm";
import Compte from "../../containers/Account";
import AdminCompte from "../../containers/AdminAccount";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

//messages techniques du backend ou du navigateur qui ne doivent jamais etre montres
const MESSAGES_TECHNIQUES = /Failed to fetch|Invalid password|User not found|User already exists|TypeError|undefined|null/;

describe("Erreurs UI : Connexion", () => {
    it("champs vides : les champs passent en rouge et un message s'affiche sous chacun", async () => {
        const user = userEvent.setup();
        afficher(<LoginForm />);

        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        expect(screen.getByLabelText(/courriel/i)).toHaveClass("input_invalid");
        expect(screen.getByLabelText(/mot de passe/i)).toHaveClass("input_invalid");
        expect(screen.getByText("Le courriel est requis")).toHaveClass("erreur_msg");
        expect(screen.getByText("Le mot de passe est requis")).toHaveClass("erreur_msg");
    });

    it("Réinitialiser efface les erreurs et le rouge", async () => {
        const user = userEvent.setup();
        afficher(<LoginForm />);
        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        await user.click(screen.getByRole("button", { name: "Réinitialiser" }));

        expect(screen.queryByText("Le courriel est requis")).not.toBeInTheDocument();
        expect(screen.getByLabelText(/courriel/i)).not.toHaveClass("input_invalid");
    });

    it("mauvais mot de passe : message en français, pas le message technique du backend", async () => {
        const user = userEvent.setup();
        repondre({ "POST /users/login": erreurHttp(401, "Invalid password") });
        afficher(<LoginForm />);

        await user.type(screen.getByLabelText(/courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/mot de passe/i), "faux");
        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        expect(await screen.findByText("Courriel ou mot de passe incorrect")).toHaveClass("erreur_msg");
        expect(document.body.textContent).not.toMatch(MESSAGES_TECHNIQUES);
    });

    it("le même message pour un courriel inconnu (404) : on ne dit pas lequel est faux", async () => {
        const user = userEvent.setup();
        repondre({ "POST /users/login": erreurHttp(404, "User not found") });
        afficher(<LoginForm />);

        await user.type(screen.getByLabelText(/courriel/i), "inconnu@nota.com");
        await user.type(screen.getByLabelText(/mot de passe/i), "abc123");
        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        expect(await screen.findByText("Courriel ou mot de passe incorrect")).toBeInTheDocument();
    });

    it("serveur éteint : message clair, jamais 'Failed to fetch'", async () => {
        const user = userEvent.setup();
        repondre({ "POST /users/login": erreurReseau() });
        afficher(<LoginForm />);

        await user.type(screen.getByLabelText(/courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/mot de passe/i), "abc123");
        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        expect(await screen.findByText(/Vérifiez que le backend est lancé/)).toHaveClass("erreur_msg");
        expect(document.body.textContent).not.toMatch(MESSAGES_TECHNIQUES);
    });

    it("une nouvelle tentative efface l'ancienne erreur", async () => {
        const user = userEvent.setup();
        repondre({ "POST /users/login": erreurHttp(401) });
        afficher(<LoginForm />);
        await user.type(screen.getByLabelText(/courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/mot de passe/i), "faux");
        await user.click(screen.getByRole("button", { name: "Se connecter" }));
        await screen.findByText("Courriel ou mot de passe incorrect");

        repondre({ "POST /users/login": { user: { _id: "u1", email: "sha@nota.com" } } });
        await user.click(screen.getByRole("button", { name: "Se connecter" }));

        expect(screen.queryByText("Courriel ou mot de passe incorrect")).not.toBeInTheDocument();
    });
});

describe("Erreurs UI : Inscription", () => {
    it("mots de passe différents : le champ de confirmation passe en rouge", async () => {
        const user = userEvent.setup();
        afficher(<Signup />);

        await user.type(screen.getByLabelText(/^courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/^mot de passe/i), "abc123");
        await user.type(screen.getByLabelText(/confirmez le mot de passe/i), "autre");
        await user.click(screen.getByRole("button", { name: "S'inscrire" }));

        expect(screen.getByLabelText(/confirmez le mot de passe/i)).toHaveClass("input_invalid");
        expect(screen.getByText("Les mots de passe doivent être pareils !").closest(".erreur_msg")).not.toBeNull();
    });

    it("courriel déjà utilisé : message en français sous le champ courriel", async () => {
        const user = userEvent.setup();
        repondre({ "POST /users/register": erreurHttp(400, "User already exists") });
        afficher(<Signup />);

        await user.type(screen.getByLabelText(/^courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/^mot de passe/i), "abc123");
        await user.type(screen.getByLabelText(/confirmez le mot de passe/i), "abc123");
        await user.click(screen.getByRole("button", { name: "S'inscrire" }));

        const message = await screen.findByText("Ce courriel est déjà utilisé.");
        expect(message).toHaveClass("erreur_msg");
        expect(message.closest(".control")).toContainElement(screen.getByLabelText(/^courriel/i));
        expect(document.body.textContent).not.toMatch(MESSAGES_TECHNIQUES);
    });

    it("Réinitialiser efface les messages d'erreur", async () => {
        const user = userEvent.setup();
        afficher(<Signup />);
        await user.type(screen.getByLabelText(/^courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/^mot de passe/i), "abc123");
        await user.type(screen.getByLabelText(/confirmez le mot de passe/i), "autre");
        await user.click(screen.getByRole("button", { name: "S'inscrire" }));

        await user.click(screen.getByRole("button", { name: "Réinitialiser" }));

        expect(screen.queryByText("Les mots de passe doivent être pareils !")).not.toBeInTheDocument();
    });
});

describe("Erreurs UI : Mon compte et Admin", () => {
    it("Mon compte : l'erreur a le style d'erreur (compte_erreur)", async () => {
        const user = userEvent.setup();
        repondre({
            "GET /users/sha%40nota.com": UTILISATEUR,
            "GET /abonnements": [],
            "POST /users/login": erreurHttp(401, "Invalid password"),
        });
        afficher(<Compte />);
        await screen.findByLabelText("Nom");

        await user.type(screen.getByLabelText("Mot de passe actuel"), "faux");
        await user.type(screen.getByLabelText("Nouveau mot de passe"), "neuf456");
        await user.type(screen.getByLabelText("Confirmer"), "neuf456");
        await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));

        expect(await screen.findByText("Le mot de passe actuel est incorrect.")).toHaveClass("compte_erreur");
        expect(document.body.textContent).not.toMatch(MESSAGES_TECHNIQUES);
    });

    it("Mon compte : erreur de chargement affichée à la place du formulaire", async () => {
        repondre({ "GET /users/sha%40nota.com": erreurHttp(500) });
        afficher(<Compte />);

        expect(await screen.findByText("Impossible de charger votre compte.")).toHaveClass("compte_erreur");
        expect(screen.queryByRole("button", { name: "Enregistrer" })).not.toBeInTheDocument();
    });

    it("Admin : mots de passe différents, erreur avec le style admin_erreur", async () => {
        const user = userEvent.setup();
        repondre({ "GET /admins/users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<AdminCompte />, {
            auth: fauxAuth({ role: "admin" }),
            route: "/admin/utilisateurs/sha%40nota.com",
            chemin: "/admin/utilisateurs/:email",
        });
        await screen.findByLabelText("Nom");

        await user.type(screen.getByLabelText("Nouveau mot de passe"), "abc");
        await user.type(screen.getByLabelText("Confirmer le mot de passe"), "xyz");
        await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));

        expect(screen.getByText("Les deux mots de passe doivent être pareils.")).toHaveClass("admin_erreur");
        expect(appelApi).not.toHaveBeenCalledWith(expect.stringContaining("/users/"), expect.objectContaining({ methode: "PUT" }));
    });
});