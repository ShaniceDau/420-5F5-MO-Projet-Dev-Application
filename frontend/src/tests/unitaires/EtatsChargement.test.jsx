import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appelApi } from "../../api";
import {
    afficher, fauxAuth, repondre, promesseControlee, EN_ATTENTE, NOTE_A_MOI,
} from "../outils";
import Cards from "../../containers/Cards";
import Partagees from "../../containers/Share";
import Abonnement from "../../containers/Subscription";
import Compte from "../../containers/Account";
import AdminUsers from "../../containers/AdminUsers";
import AdminCompte from "../../containers/AdminAccount";
import NoteDetails from "../../components/noteDetails/NoteDetails";
import Paiement from "../../containers/Paiement";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

describe("Chargement : Mes notes", () => {
    it("affiche 'Chargement des notes...' puis les notes", async () => {
        const reponse = promesseControlee();
        repondre({ "GET /notes": () => reponse.promesse });
        afficher(<Cards />);

        //pendant l'attente
        expect(screen.getByText("Chargement des notes...")).toBeInTheDocument();

        //le backend repond
        reponse.resoudre([NOTE_A_MOI]);

        expect(await screen.findByText("Liste épicerie")).toBeInTheDocument();
        expect(screen.queryByText("Chargement des notes...")).not.toBeInTheDocument();
    });

    it("n'affiche que les notes de l'utilisateur connecté", async () => {
        repondre({ "GET /notes": [NOTE_A_MOI, { ...NOTE_A_MOI, _id: "n2", title: "Note de Bob", userId: "u2" }] });
        afficher(<Cards />);

        expect(await screen.findByText("Liste épicerie")).toBeInTheDocument();
        expect(screen.queryByText("Note de Bob")).not.toBeInTheDocument();
    });
});

describe("Chargement : messages pendant l'attente du backend", () => {
    it.each([
        ["Partage", <Partagees key="p" />, { "GET /partages": EN_ATTENTE }, "Chargement des notes partagées..."],
        ["Abonnement", <Abonnement key="a" />, { "GET /abonnements": EN_ATTENTE }, "Chargement de votre abonnement..."],
        ["Mon compte", <Compte key="c" />, { "GET /users/sha%40nota.com": EN_ATTENTE }, "Chargement de votre compte..."],
        ["Admin – utilisateurs", <AdminUsers key="u" />, { "GET /admins/users": EN_ATTENTE }, "Chargement des utilisateurs..."],
    ])("%s : affiche le message de chargement", (_page, element, reponses, message) => {
        repondre(reponses);
        afficher(element);
        expect(screen.getByText(message)).toBeInTheDocument();
    });

    it("Admin – compte : affiche 'Chargement du compte...'", () => {
        repondre({ "GET /admins/users/sha%40nota.com": EN_ATTENTE });
        afficher(<AdminCompte />, {
            auth: fauxAuth({ role: "admin" }),
            route: "/admin/utilisateurs/sha%40nota.com",
            chemin: "/admin/utilisateurs/:email",
        });
        expect(screen.getByText("Chargement du compte...")).toBeInTheDocument();
    });

    it("Éditeur : affiche 'Chargement de la note...' puis le titre", async () => {
        const reponse = promesseControlee();
        repondre({ "GET /notes/n1": () => reponse.promesse, "GET /partages": [] });
        afficher(<NoteDetails />, { route: "/notes/n1", chemin: "/notes/:noteId" });

        expect(screen.getByText("Chargement de la note...")).toBeInTheDocument();
        reponse.resoudre(NOTE_A_MOI);

        expect(await screen.findByDisplayValue("Liste épicerie")).toBeInTheDocument();
    });
});

describe("Chargement : actions en cours", () => {
    it("Paiement : bouton désactivé avec 'Paiement en cours...'", async () => {
        const user = userEvent.setup();
        const reponse = promesseControlee();
        repondre({ "POST /abonnements": () => reponse.promesse });
        afficher(<Paiement />);

        await user.type(screen.getByLabelText("Nom sur la carte"), "Shanice Daudier");
        await user.type(screen.getByLabelText("Numéro de carte"), "4242424242424242");
        await user.type(screen.getByLabelText("Expiration"), "1228");
        await user.type(screen.getByLabelText("CVC"), "123");
        await user.click(screen.getByRole("button", { name: "Payer 4,99 $" }));

        expect(screen.getByRole("button", { name: "Paiement en cours..." })).toBeDisabled();

        reponse.resoudre({ _id: "ab1", type: "premium" });
        expect(await screen.findByRole("heading", { name: "Merci !" })).toBeInTheDocument();
    });

    it("Éditeur : statut 'Enregistrement...' puis 'Enregistré'", async () => {
        const user = userEvent.setup();
        const reponse = promesseControlee();
        repondre({ "POST /notes": () => reponse.promesse });
        afficher(<NoteDetails />, { route: "/notes/nouvelle", chemin: "/notes/:noteId" });

        //nouvelle note incomplete
        expect(screen.getByText("Écrivez un titre et du contenu pour enregistrer la note.")).toBeInTheDocument();

        await user.type(screen.getByPlaceholderText("Titre de la note"), "Liste épicerie");
        await user.type(screen.getByPlaceholderText("Commencez à écrire..."), "Lait");

        //0,7 s apres la derniere touche, la requete part
        expect(await screen.findByText("Enregistrement...", {}, { timeout: 2000 })).toBeInTheDocument();

        reponse.resoudre({ ...NOTE_A_MOI, title: "Liste épicerie", content: "Lait" });
        expect(await screen.findByText("Enregistré")).toBeInTheDocument();
    });

    it("Éditeur : une seule requête après plusieurs touches (debounce)", async () => {
        const user = userEvent.setup();
        repondre({ "POST /notes": { ...NOTE_A_MOI } });
        afficher(<NoteDetails />, { route: "/notes/nouvelle", chemin: "/notes/:noteId" });

        await user.type(screen.getByPlaceholderText("Titre de la note"), "Bonjour");
        await user.type(screen.getByPlaceholderText("Commencez à écrire..."), "tout le monde");

        await screen.findByText("Enregistré", {}, { timeout: 2000 });
        await waitFor(() => expect(appelApi).toHaveBeenCalledTimes(1));
        expect(appelApi).toHaveBeenCalledWith("/notes", {
            methode: "POST",
            corps: { title: "Bonjour", content: "tout le monde", userId: "u1" },
        });
    });
});