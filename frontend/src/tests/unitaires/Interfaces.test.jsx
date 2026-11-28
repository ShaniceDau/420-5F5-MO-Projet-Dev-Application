import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appelApi } from "../../api";
import { afficher, fauxAuth, repondre, UTILISATEUR } from "../outils";
import LoginForm from "../../components/loginForm/LoginForm";
import Signup from "../../components/signupForm/SignupForm";
import NavLinks from "../../components/navigation/NavLinks";
import Abonnement from "../../containers/Subscription";
import Paiement from "../../containers/Paiement";
import Compte from "../../containers/Account";
import AdminUsers from "../../containers/AdminUsers";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

describe("Interface : Connexion", () => {
    it("affiche le titre, les champs, les boutons et le lien d'inscription", () => {
        afficher(<LoginForm />);

        expect(screen.getByRole("heading", { name: "Connexion" })).toBeInTheDocument();
        expect(screen.getByLabelText(/courriel/i)).toHaveAttribute("type", "email");
        expect(screen.getByLabelText(/mot de passe/i)).toHaveAttribute("type", "password");
        expect(screen.getByRole("button", { name: "Réinitialiser" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Se connecter" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Inscrivez-vous" })).toHaveAttribute("href", "/register");
    });

    it("affiche le titre admin sur la connexion administrateur", () => {
        afficher(<LoginForm admin />);
        expect(screen.getByRole("heading", { name: "Connexion administrateur" })).toBeInTheDocument();
    });
});

describe("Interface : Inscription", () => {
    it("affiche tous les champs du formulaire", () => {
        afficher(<Signup />);

        expect(screen.getByRole("heading", { name: "Bienvenue !" })).toBeInTheDocument();
        expect(screen.getByLabelText(/^courriel/i)).toBeRequired();
        expect(screen.getByLabelText(/^mot de passe/i)).toBeRequired();
        expect(screen.getByLabelText(/confirmez le mot de passe/i)).toBeRequired();
        expect(screen.getByLabelText(/prénom/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/^nom/i)).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "S'inscrire" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Connectez-vous" })).toHaveAttribute("href", "/login");
    });
});

describe("Interface : Menu de navigation", () => {
    it("affiche les liens du menu vers les bonnes pages", () => {
        afficher(<NavLinks />);

        expect(screen.getByRole("link", { name: "Mes notes" })).toHaveAttribute("href", "/mes-notes");
        expect(screen.getByRole("link", { name: "Partage" })).toHaveAttribute("href", "/partager");
        expect(screen.getByRole("link", { name: "Abonnement" })).toHaveAttribute("href", "/abonnement");
        expect(screen.getByRole("link", { name: "Mon compte" })).toHaveAttribute("href", "/compte");
    });

    it("appelle logout quand on clique sur Déconnexion", async () => {
        const user = userEvent.setup();
        const auth = afficher(<NavLinks />, { auth: fauxAuth() });

        await user.click(screen.getByRole("link", { name: "Déconnexion" }));

        expect(auth.logout).toHaveBeenCalledTimes(1);
    });
});

describe("Interface : Abonnement", () => {
    it("affiche les deux forfaits avec leur prix", async () => {
        repondre({ "GET /abonnements": [] });
        afficher(<Abonnement />);

        expect(await screen.findByRole("heading", { name: "Gratuit" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Premium" })).toBeInTheDocument();
        expect(screen.getByText(/0 \$/)).toBeInTheDocument();
        expect(screen.getByText(/4,99 \$/)).toBeInTheDocument();
        expect(screen.getByText("Jusqu'à 10 notes")).toBeInTheDocument();
        expect(screen.getByText("Notes illimitées")).toBeInTheDocument();
    });
});

describe("Interface : Paiement", () => {
    it("affiche le récapitulatif et le formulaire de carte", () => {
        afficher(<Paiement />);

        expect(screen.getByRole("heading", { name: "Paiement" })).toBeInTheDocument();
        expect(screen.getByText("Nota Premium (mensuel)")).toBeInTheDocument();
        expect(screen.getByLabelText("Nom sur la carte")).toBeRequired();
        expect(screen.getByLabelText("Numéro de carte")).toBeRequired();
        expect(screen.getByLabelText("Expiration")).toBeRequired();
        expect(screen.getByLabelText("CVC")).toBeRequired();
        expect(screen.getByRole("button", { name: "Payer 4,99 $" })).toBeInTheDocument();
    });

    it("met le numéro de carte et la date d'expiration en forme", async () => {
        const user = userEvent.setup();
        afficher(<Paiement />);

        await user.type(screen.getByLabelText("Numéro de carte"), "4242424242424242");
        await user.type(screen.getByLabelText("Expiration"), "1228");

        expect(screen.getByLabelText("Numéro de carte")).toHaveValue("4242 4242 4242 4242");
        expect(screen.getByLabelText("Expiration")).toHaveValue("12/28");
    });

    it("n'accepte que des chiffres dans le numéro de carte", async () => {
        const user = userEvent.setup();
        afficher(<Paiement />);

        await user.type(screen.getByLabelText("Numéro de carte"), "12ab34");

        expect(screen.getByLabelText("Numéro de carte")).toHaveValue("1234");
    });
});

describe("Interface : Mon compte", () => {
    it("affiche le nom chargé et le courriel non modifiable", async () => {
        repondre({ "GET /users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<Compte />);

        expect(await screen.findByLabelText("Nom")).toHaveValue("Shanice Daudier");
        expect(screen.getByLabelText("Courriel")).toHaveValue("sha@nota.com");
        expect(screen.getByLabelText("Courriel")).toBeDisabled();
        expect(screen.getByLabelText("Mot de passe actuel")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Changer le mot de passe" })).toBeInTheDocument();
        expect(screen.getByText("Forfait Gratuit")).toBeInTheDocument();
    });
});

describe("Interface : Admin – liste des utilisateurs", () => {
    it("affiche la recherche et le tableau des utilisateurs", async () => {
        repondre({ "GET /admins/users": [UTILISATEUR], "GET /admins/abonnements": [] });
        afficher(<AdminUsers />, { auth: fauxAuth({ role: "admin" }) });

        expect(await screen.findByRole("table")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("Rechercher par nom ou courriel...")).toBeInTheDocument();
        expect(screen.getByRole("columnheader", { name: "Nom" })).toBeInTheDocument();
        expect(screen.getByRole("columnheader", { name: "Courriel" })).toBeInTheDocument();
        expect(screen.getByRole("columnheader", { name: "Abonnement" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Voir le compte" })).toHaveAttribute(
            "href",
            "/admin/utilisateurs/sha%40nota.com"
        );
    });
});