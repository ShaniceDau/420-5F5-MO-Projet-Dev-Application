import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appelApi } from "../../api";
import { afficher, fauxAuth, repondre, UTILISATEUR } from "../outils";
import Cards from "../../containers/Cards";
import Partagees from "../../containers/Share";
import Compte from "../../containers/Account";
import Paiement from "../../containers/Paiement";
import AdminUsers from "../../containers/AdminUsers";
import AdminCompte from "../../containers/AdminAccount";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

describe("Messages quand il n'y a rien à afficher", () => {
    it("Mes notes vide : 'Aucune note pour l'instant.'", async () => {
        repondre({ "GET /notes": [] });
        afficher(<Cards />);
        expect(await screen.findByText("Aucune note pour l'instant.")).toBeInTheDocument();
    });

    it("Partage vide : 'Personne ne vous a partagé de note pour l'instant.'", async () => {
        repondre({ "GET /partages": [] });
        afficher(<Partagees />);
        expect(await screen.findByText("Personne ne vous a partagé de note pour l'instant.")).toBeInTheDocument();
    });
});

describe("Messages de confirmation", () => {
    beforeEach(() => {
        repondre({
            "GET /users/sha%40nota.com": UTILISATEUR,
            "GET /abonnements": [],
            "PUT /users/sha%40nota.com": { ...UTILISATEUR, name: "Shanice D." },
            "POST /users/login": { user: UTILISATEUR },
            "POST /abonnements": { _id: "ab1", type: "premium" },
        });
    });

    it("Mon compte : 'Vos informations ont été enregistrées.'", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        const nom = await screen.findByLabelText("Nom");

        await user.clear(nom);
        await user.type(nom, "Shanice D.");
        await user.click(screen.getByRole("button", { name: "Enregistrer" }));

        expect(await screen.findByText("Vos informations ont été enregistrées.")).toBeInTheDocument();
    });

    it("Mon compte : le message disparaît quand on modifie de nouveau le nom", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        const nom = await screen.findByLabelText("Nom");
        await user.click(screen.getByRole("button", { name: "Enregistrer" }));
        await screen.findByText("Vos informations ont été enregistrées.");

        await user.type(nom, "x");

        expect(screen.queryByText("Vos informations ont été enregistrées.")).not.toBeInTheDocument();
    });

    it("Mon compte : 'Votre mot de passe a été changé.' et les champs sont vidés", async () => {
        const user = userEvent.setup();
        afficher(<Compte />);
        await screen.findByLabelText("Nom");

        await user.type(screen.getByLabelText("Mot de passe actuel"), "abc123");
        await user.type(screen.getByLabelText("Nouveau mot de passe"), "neuf456");
        await user.type(screen.getByLabelText("Confirmer"), "neuf456");
        await user.click(screen.getByRole("button", { name: "Changer le mot de passe" }));

        expect(await screen.findByText("Votre mot de passe a été changé.")).toBeInTheDocument();
        expect(screen.getByLabelText("Mot de passe actuel")).toHaveValue("");
    });

    it("Paiement : écran 'Merci !' avec le retour à mes notes", async () => {
        const user = userEvent.setup();
        afficher(<Paiement />);

        await user.type(screen.getByLabelText("Nom sur la carte"), "Shanice Daudier");
        await user.type(screen.getByLabelText("Numéro de carte"), "4242424242424242");
        await user.type(screen.getByLabelText("Expiration"), "1228");
        await user.type(screen.getByLabelText("CVC"), "123");
        await user.click(screen.getByRole("button", { name: "Payer 4,99 $" }));

        expect(await screen.findByRole("heading", { name: "Merci !" })).toBeInTheDocument();
        expect(screen.getByText(/Votre abonnement Premium est activé/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Retour à mes notes" })).toHaveAttribute("href", "/mes-notes");
    });
});

describe("Messages de l'administration", () => {
    const UTILISATEURS = [
        UTILISATEUR,
        { _id: "u2", name: "Bob Roy", email: "bob@nota.com", createdAt: "2026-11-02" },
    ];

    it("affiche le nombre d'utilisateurs", async () => {
        repondre({ "GET /admins/users": UTILISATEURS, "GET /admins/abonnements": [] });
        afficher(<AdminUsers />, { auth: fauxAuth({ role: "admin" }) });

        expect(await screen.findByText("2 utilisateurs")).toBeInTheDocument();
    });

    it("recherche : '1 utilisateur trouvé' (au singulier)", async () => {
        const user = userEvent.setup();
        repondre({ "GET /admins/users": UTILISATEURS, "GET /admins/abonnements": [] });
        afficher(<AdminUsers />, { auth: fauxAuth({ role: "admin" }) });
        await screen.findByRole("table");

        await user.type(screen.getByPlaceholderText("Rechercher par nom ou courriel..."), "bob");

        expect(screen.getByText("1 utilisateur trouvé")).toBeInTheDocument();
        expect(screen.getByText("Bob Roy")).toBeInTheDocument();
        expect(screen.queryByText("Shanice Daudier")).not.toBeInTheDocument();
    });

    it("recherche sans résultat : 'Aucun utilisateur n'a été trouvé.'", async () => {
        const user = userEvent.setup();
        repondre({ "GET /admins/users": UTILISATEURS, "GET /admins/abonnements": [] });
        afficher(<AdminUsers />, { auth: fauxAuth({ role: "admin" }) });
        await screen.findByRole("table");

        await user.type(screen.getByPlaceholderText("Rechercher par nom ou courriel..."), "zzz");

        expect(screen.getByText("Aucun utilisateur n'a été trouvé.")).toBeInTheDocument();
    });

    it("compte modifié : 'Le compte a été modifié.'", async () => {
        const user = userEvent.setup();
        repondre({
            "GET /admins/users/sha%40nota.com": UTILISATEUR,
            "GET /abonnements": [],
            "PUT /users/sha%40nota.com": { ...UTILISATEUR, name: "Shanice D." },
        });
        afficher(<AdminCompte />, {
            auth: fauxAuth({ role: "admin" }),
            route: "/admin/utilisateurs/sha%40nota.com",
            chemin: "/admin/utilisateurs/:email",
        });
        const nom = await screen.findByLabelText("Nom");

        await user.clear(nom);
        await user.type(nom, "Shanice D.");
        await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));

        expect(await screen.findByText("Le compte a été modifié.")).toBeInTheDocument();
    });
});