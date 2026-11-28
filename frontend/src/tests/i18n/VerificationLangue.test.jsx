import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { appelApi } from "../../api";
import { afficher, fauxAuth, repondre, NOTE_A_MOI } from "../outils";
import LoginForm from "../../components/loginForm/LoginForm";
import Signup from "../../components/signupForm/SignupForm";
import NavLinks from "../../components/navigation/NavLinks";
import Cards from "../../containers/Cards";
import NoteDetails from "../../components/noteDetails/NoteDetails";
import Abonnement from "../../containers/Subscription";
import Paiement from "../../containers/Paiement";
import Compte from "../../containers/Account";
import AdminUsers from "../../containers/AdminUsers";
import AdminCompte from "../../containers/AdminAccount";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

//un utilisateur avec une heure precise 
const UTILISATEUR = { _id: "u1", name: "Shanice Daudier", email: "sha@nota.com", createdAt: "2026-11-01T15:00:00Z" };

//mots anglais qui ne doivent pas apparaitre dans l'interface
const MOTS_ANGLAIS =
    /\b(login|log in|log out|logout|sign up|sign in|register|submit|password|email|loading|error|save|delete|remove|search|cancel|share|shared|subscription|account|settings|users?|my notes|new note|not found|untitled|welcome|reset|pay now)\b/i;

//cles de traduction oubliees (ex. "connexion.connecter" affiche au lieu du texte)
const CLES_DE_TRADUCTION = /\b(connexion|inscription|accueil|menu|nav|notes|compte|abonnement)\.[a-zA-Z]+\b/;

//verifie le texte visible et les textes indicatifs 
function verifierFrancais() {
    const texte = document.body.textContent;
    expect(texte).not.toMatch(MOTS_ANGLAIS);
    expect(texte).not.toMatch(CLES_DE_TRADUCTION);

    document.querySelectorAll("[placeholder], [title], [aria-label]").forEach((element) => {
        ["placeholder", "title", "aria-label"].forEach((attribut) => {
            const valeur = element.getAttribute(attribut);
            if (valeur) expect(valeur).not.toMatch(MOTS_ANGLAIS);
        });
    });
}

describe("Langue de la page", () => {
    it("index.html déclare le français (lang=\"fr\")", () => {
        //lu depuis le dossier frontend (la ou on lance npm test)
        const html = readFileSync("index.html", "utf-8");
        expect(html).toMatch(/<html[^>]*lang="fr/);
    });
});

describe("Toutes les pages sont en français", () => {
    it("Connexion", () => {
        afficher(<LoginForm />);
        verifierFrancais();
    });

    it("Connexion administrateur", () => {
        afficher(<LoginForm admin />);
        verifierFrancais();
    });

    it("Inscription", () => {
        afficher(<Signup />);
        verifierFrancais();
    });

    it("Menu de navigation", () => {
        afficher(<NavLinks />);
        verifierFrancais();
    });

    it("Mes notes", async () => {
        repondre({ "GET /notes": [NOTE_A_MOI] });
        afficher(<Cards />);
        await screen.findByText("Liste épicerie");
        verifierFrancais();
    });

    it("Éditeur de note", async () => {
        repondre({ "GET /notes/n1": NOTE_A_MOI, "GET /partages": [] });
        afficher(<NoteDetails />, { route: "/notes/n1", chemin: "/notes/:noteId" });
        await screen.findByDisplayValue("Liste épicerie");
        verifierFrancais();
    });

    it("Abonnement", async () => {
        repondre({ "GET /abonnements": [] });
        afficher(<Abonnement />);
        await screen.findByRole("heading", { name: "Premium" });
        verifierFrancais();
    });

    it("Paiement", () => {
        afficher(<Paiement />);
        verifierFrancais();
    });

    it("Mon compte", async () => {
        repondre({ "GET /users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<Compte />);
        await screen.findByLabelText("Nom");
        verifierFrancais();
    });

    it("Admin – liste des utilisateurs", async () => {
        repondre({ "GET /admins/users": [UTILISATEUR], "GET /admins/abonnements": [] });
        afficher(<AdminUsers />, { auth: fauxAuth({ role: "admin" }) });
        await screen.findByRole("table");
        verifierFrancais();
    });

    it("Admin – compte d'un utilisateur", async () => {
        repondre({ "GET /admins/users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<AdminCompte />, {
            auth: fauxAuth({ role: "admin" }),
            route: "/admin/utilisateurs/sha%40nota.com",
            chemin: "/admin/utilisateurs/:email",
        });
        await screen.findByText("Informations du compte");
        verifierFrancais();
    });
});

describe("Formats québécois", () => {
    it("les montants s'écrivent avec une virgule et le $ après le nombre", async () => {
        repondre({ "GET /abonnements": [] });
        afficher(<Abonnement />);

        expect(await screen.findByText(/4,99 \$/)).toBeInTheDocument();
        expect(screen.queryByText(/\$\s?4\.99/)).not.toBeInTheDocument();
    });

    it("le bouton de paiement affiche le montant au format québécois", () => {
        afficher(<Paiement />);
        expect(screen.getByRole("button", { name: "Payer 4,99 $" })).toBeInTheDocument();
    });

    it("les dates sont au format fr-CA (AAAA-MM-JJ)", async () => {
        repondre({ "GET /admins/users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<AdminCompte />, {
            auth: fauxAuth({ role: "admin" }),
            route: "/admin/utilisateurs/sha%40nota.com",
            chemin: "/admin/utilisateurs/:email",
        });

        const date = await screen.findByText("2026-11-01");
        expect(date.closest("div")).toHaveTextContent("Inscrit le");
        //pas le format americain (11/1/2026)
        expect(screen.queryByText("11/1/2026")).not.toBeInTheDocument();
    });
});