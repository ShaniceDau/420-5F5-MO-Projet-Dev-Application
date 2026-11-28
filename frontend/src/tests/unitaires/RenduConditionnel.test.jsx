import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { appelApi } from "../../api";
import { afficher, fauxAuth, repondre, NOTE_A_MOI, NOTE_D_UN_AUTRE, UTILISATEUR } from "../outils";
import AdminNavigation from "../../components/navigation/AdminNavigation";
import LoginForm from "../../components/loginForm/LoginForm";
import Abonnement from "../../containers/Subscription";
import AdminCompte from "../../containers/AdminAccount";
import NoteDetails from "../../components/noteDetails/NoteDetails";

vi.mock("../../api", async (importOriginal) => ({ ...(await importOriginal()), appelApi: vi.fn() }));

beforeEach(() => {
    vi.mocked(appelApi).mockReset();
});

const PREMIUM = { _id: "ab1", userId: "u1", type: "premium", createdAt: "2026-11-20", startDate: "2026-11-20", endDate: "2026-12-20" };

describe("Rendu conditionnel : zone admin", () => {
    function afficherZoneAdmin(role) {
        render(
            <AuthContext.Provider value={fauxAuth({ role })}>
                <MemoryRouter initialEntries={["/admin"]}>
                    <Routes>
                        <Route path="/admin" element={<AdminNavigation />}>
                            <Route index element={<p>Liste des utilisateurs</p>} />
                        </Route>
                        <Route path="/" element={<p>Accueil utilisateur</p>} />
                    </Routes>
                </MemoryRouter>
            </AuthContext.Provider>
        );
    }

    it("un admin voit la zone Administration", () => {
        afficherZoneAdmin("admin");
        expect(screen.getByText("Administration")).toBeInTheDocument();
        expect(screen.getByText("Liste des utilisateurs")).toBeInTheDocument();
    });

    it("un utilisateur normal est renvoyé vers l'accueil", () => {
        afficherZoneAdmin("user");
        expect(screen.getByText("Accueil utilisateur")).toBeInTheDocument();
        expect(screen.queryByText("Administration")).not.toBeInTheDocument();
    });
});

describe("Rendu conditionnel : connexion", () => {
    it("le lien d'inscription s'affiche sur /login", () => {
        afficher(<LoginForm />);
        expect(screen.getByRole("link", { name: "Inscrivez-vous" })).toBeInTheDocument();
    });

    it("le lien d'inscription est caché sur /admin/login", () => {
        afficher(<LoginForm admin />);
        expect(screen.queryByRole("link", { name: "Inscrivez-vous" })).not.toBeInTheDocument();
    });
});

describe("Rendu conditionnel : abonnement", () => {
    it("forfait gratuit : bouton 'Passer à Premium', pas de 'Revenir au gratuit'", async () => {
        repondre({ "GET /abonnements": [] });
        afficher(<Abonnement />);

        expect(await screen.findByRole("link", { name: "Passer à Premium" })).toHaveAttribute("href", "/paiement");
        expect(screen.queryByRole("button", { name: "Revenir au gratuit" })).not.toBeInTheDocument();
        expect(screen.getByText("Choisissez le forfait qui vous convient.")).toBeInTheDocument();
    });

    it("forfait premium : bouton 'Revenir au gratuit', pas de 'Passer à Premium'", async () => {
        repondre({ "GET /abonnements": [PREMIUM] });
        afficher(<Abonnement />);

        expect(await screen.findByRole("button", { name: "Revenir au gratuit" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Passer à Premium" })).not.toBeInTheDocument();
        expect(screen.getByText("Vous avez le forfait Premium.")).toBeInTheDocument();
    });

    it("l'étiquette 'Forfait actuel' est sur la bonne carte", async () => {
        repondre({ "GET /abonnements": [PREMIUM] });
        afficher(<Abonnement />);

        const badge = await screen.findByText("Forfait actuel");
        expect(badge.closest(".forfait")).toHaveTextContent("Premium");
        expect(screen.getAllByText("Forfait actuel")).toHaveLength(1);
    });
});

describe("Rendu conditionnel : admin – compte d'un utilisateur", () => {
    const options = {
        auth: fauxAuth({ role: "admin" }),
        route: "/admin/utilisateurs/sha%40nota.com",
        chemin: "/admin/utilisateurs/:email",
    };

    it("affiche 'Premium jusqu'au' seulement pour un compte premium", async () => {
        repondre({ "GET /admins/users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [PREMIUM] });
        afficher(<AdminCompte />, options);

        expect(await screen.findByText("Premium jusqu'au")).toBeInTheDocument();
    });

    it("n'affiche pas 'Premium jusqu'au' pour un compte gratuit", async () => {
        repondre({ "GET /admins/users/sha%40nota.com": UTILISATEUR, "GET /abonnements": [] });
        afficher(<AdminCompte />, options);

        expect(await screen.findByText("Informations du compte")).toBeInTheDocument();
        expect(screen.queryByText("Premium jusqu'au")).not.toBeInTheDocument();
    });

    it("affiche 'Utilisateur introuvable' pour un courriel inexistant", async () => {
        const erreur = Object.assign(new Error("not found"), { status: 404 });
        repondre({ "GET /admins/users/sha%40nota.com": erreur });
        afficher(<AdminCompte />, options);

        expect(await screen.findByRole("heading", { name: "Utilisateur introuvable" })).toBeInTheDocument();
    });
});

describe("Rendu conditionnel : éditeur de note", () => {
    it("ma note : modifiable, avec la section Partager et le bouton Supprimer", async () => {
        repondre({ "GET /notes/n1": NOTE_A_MOI, "GET /partages": [] });
        afficher(<NoteDetails />, { route: "/notes/n1", chemin: "/notes/:noteId" });

        expect(await screen.findByDisplayValue("Liste épicerie")).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "Partager" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Supprimer" })).toBeInTheDocument();
    });

    it("nouvelle note : pas de section Partager tant qu'elle n'est pas enregistrée", () => {
        afficher(<NoteDetails />, { route: "/notes/nouvelle", chemin: "/notes/:noteId" });

        expect(screen.getByPlaceholderText("Titre de la note")).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Partager" })).not.toBeInTheDocument();
    });

    it("note partagée avec moi : lecture seulement", async () => {
        repondre({
            "GET /notes/n9": NOTE_D_UN_AUTRE,
            "GET /partages": [{
                _id: "p1",
                noteId: { _id: "n9" },
                sharedBy: { _id: "u2", email: "bob@nota.com" },
                sharedWith: { _id: "u1", email: "sha@nota.com" },
            }],
        });
        afficher(<NoteDetails />, { route: "/notes/n9", chemin: "/notes/:noteId" });

        expect(await screen.findByText(/Partagée par bob@nota.com/)).toBeInTheDocument();
        expect(screen.getByText("Secret")).toBeInTheDocument();
        expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Supprimer" })).not.toBeInTheDocument();
    });

    it("note d'un autre NON partagée avec moi : Note introuvable", async () => {
        repondre({ "GET /notes/n9": NOTE_D_UN_AUTRE, "GET /partages": [] });
        afficher(<NoteDetails />, { route: "/notes/n9", chemin: "/notes/:noteId" });

        expect(await screen.findByRole("heading", { name: "Note introuvable" })).toBeInTheDocument();
        expect(screen.queryByText("Secret")).not.toBeInTheDocument();
    });
});