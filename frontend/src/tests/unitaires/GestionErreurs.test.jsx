import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appelApi, MESSAGE_SERVEUR } from "../../api";
import { afficher, repondre, erreurHttp, erreurReseau, NOTE_A_MOI, UTILISATEUR } from "../outils";
import Signup from "../../components/signupForm/SignupForm";
import Cards from "../../containers/Cards";
import Compte from "../../containers/Account";
import NoteDetails from "../../components/noteDetails/NoteDetails";
import Paiement from "../../containers/Paiement";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

describe("Erreurs : Inscription", () => {
    async function inscrire(mdp = "abc123", confirmation = "abc123") {
        const user = userEvent.setup();
        await user.type(screen.getByLabelText(/^courriel/i), "sha@nota.com");
        await user.type(screen.getByLabelText(/^mot de passe/i), mdp);
        await user.type(screen.getByLabelText(/confirmez le mot de passe/i), confirmation);
        await user.click(screen.getByRole("button", { name: "S'inscrire" }));
    }

    it("bloque l'envoi quand les mots de passe sont différents", async () => {
        afficher(<Signup />);
        await inscrire("abc123", "autre");

        expect(screen.getByText("Les mots de passe doivent être pareils !")).toBeInTheDocument();
        expect(appelApi).not.toHaveBeenCalled();
    });

    it("400 : affiche que le courriel est déjà utilisé", async () => {
        repondre({ "POST /users/register": erreurHttp(400, "User already exists") });
        afficher(<Signup />);
        await inscrire();

        expect(await screen.findByText("Ce courriel est déjà utilisé.")).toBeInTheDocument();
    });

    it("500 : affiche que l'inscription a échoué", async () => {
        repondre({ "POST /users/register": erreurHttp(500) });
        afficher(<Signup />);
        await inscrire();

        expect(await screen.findByText(/L'inscription a échoué/)).toBeInTheDocument();
    });

    it("serveur éteint : affiche le message serveur", async () => {
        repondre({ "POST /users/register": erreurReseau() });
        afficher(<Signup />);
        await inscrire();

        expect(await screen.findByText(MESSAGE_SERVEUR)).toBeInTheDocument();
    });
});

describe("Erreurs : Mes notes", () => {
    it("erreur du backend : affiche que les notes n'ont pas pu être chargées", async () => {
        repondre({ "GET /notes": erreurHttp(500) });
        afficher(<Cards />);

        expect(await screen.findByText("Impossible de charger les notes.")).toBeInTheDocument();
    });

    it("serveur éteint : affiche le message serveur", async () => {
        repondre({ "GET /notes": erreurReseau() });
        afficher(<Cards />);

        expect(await screen.findByText(MESSAGE_SERVEUR)).toBeInTheDocument();
    });
});

describe("Erreurs : Mon compte", () => {
    beforeEach(() => {
        repondre({
            "GET /users/sha%40nota.com": UTILISATEUR,
            "GET /abonnements": [],
            "POST /users/login": erreurHttp(401, "Invalid password"),
        });
    });

    it("refuse un mot de passe actuel incorrect (401)", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        await screen.findByLabelText("Nom");

        await user.type(screen.getByLabelText("Mot de passe actuel"), "faux");
        await user.type(screen.getByLabelText("Nouveau mot de passe"), "neuf456");
        await user.type(screen.getByLabelText("Confirmer"), "neuf456");
        await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));

        expect(await screen.findByText("Le mot de passe actuel est incorrect.")).toBeInTheDocument();
        expect(appelApi).not.toHaveBeenCalledWith("/users/sha%40nota.com", expect.objectContaining({ methode: "PUT" }));
    });

    it("refuse deux nouveaux mots de passe différents", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        await screen.findByLabelText("Nom");

        await user.type(screen.getByLabelText("Mot de passe actuel"), "abc123");
        await user.type(screen.getByLabelText("Nouveau mot de passe"), "neuf456");
        await user.type(screen.getByLabelText("Confirmer"), "autre");
        await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));

        expect(screen.getByText("Les nouveaux mots de passe doivent être pareils.")).toBeInTheDocument();
    });

    it("refuse un nom vide", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        const nom = await screen.findByLabelText("Nom");

        await user.clear(nom);
        await user.type(nom, "   ");
        await user.click(screen.getByRole("button", { name: "Enregistrer" }));

        expect(screen.getByText("Le nom est requis.")).toBeInTheDocument();
    });
});

describe("Erreurs : Éditeur de note", () => {
    const routeNote = { route: "/notes/n1", chemin: "/notes/:noteId" };

    async function partagerAvec(courriel) {
        const user = userEvent.setup();
        await user.type(await screen.findByPlaceholderText("Courriel de la personne"), courriel);
        await user.click(screen.getByRole("button", { name: "Partager" }));
    }

    it("partage : courriel inconnu (404)", async () => {
        repondre({
            "GET /notes/n1": NOTE_A_MOI,
            "GET /partages": [],
            "GET /users/inconnu%40test.com": erreurHttp(404, "User not found"),
        });
        afficher(<NoteDetails />, routeNote);

        await partagerAvec("inconnu@test.com");

        expect(await screen.findByText("Aucun utilisateur avec ce courriel.")).toBeInTheDocument();
    });

    it("partage : refuse de partager avec soi-même", async () => {
        repondre({ "GET /notes/n1": NOTE_A_MOI, "GET /partages": [] });
        afficher(<NoteDetails />, routeNote);

        await partagerAvec("sha@nota.com");

        expect(screen.getByText("Vous ne pouvez pas partager une note avec vous-même.")).toBeInTheDocument();
    });

    it("note inexistante (404) : affiche Note introuvable", async () => {
        repondre({ "GET /notes/n1": erreurHttp(404), "GET /partages": [] });
        afficher(<NoteDetails />, routeNote);

        expect(await screen.findByRole("heading", { name: "Note introuvable" })).toBeInTheDocument();
    });

    it("403 : affiche la limite du forfait gratuit", async () => {
        const user = userEvent.setup();
        repondre({ "POST /notes": erreurHttp(403, "Limite atteinte") });
        afficher(<NoteDetails />, { route: "/notes/nouvelle", chemin: "/notes/:noteId" });

        await user.type(screen.getByPlaceholderText("Titre de la note"), "Note 11");
        await user.type(screen.getByPlaceholderText("Commencez à écrire..."), "contenu");

        //l'enregistrement part 0,7 s apres la derniere touche
        expect(await screen.findByText(/Le forfait gratuit permet jusqu'à 10 notes/, {}, { timeout: 2000 })).toBeInTheDocument();
        expect(screen.getByText("Non enregistrée")).toBeInTheDocument();
    });
});

describe("Erreurs : Paiement", () => {
    it("affiche une erreur si l'activation du Premium échoue", async () => {
        const user = userEvent.setup();
        repondre({ "POST /abonnements": erreurHttp(500) });
        afficher(<Paiement />);

        await user.type(screen.getByLabelText("Nom sur la carte"), "Shanice Daudier");
        await user.type(screen.getByLabelText("Numéro de carte"), "4242424242424242");
        await user.type(screen.getByLabelText("Expiration"), "1228");
        await user.type(screen.getByLabelText("CVC"), "123");
        await user.click(screen.getByRole("button", { name: "Payer 4,99 $" }));

        expect(await screen.findByText(/Le paiement a échoué/)).toBeInTheDocument();
        expect(screen.queryByText("Merci !")).not.toBeInTheDocument();
    });
});