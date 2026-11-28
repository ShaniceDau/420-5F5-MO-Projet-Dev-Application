import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import NoteList from "./NoteList";

const notes = [
    { id: "1", titre: "Liste épicerie", contenu: "Lait, pain" },
    { id: "2", titre: "Devoir", contenu: "Tests Vitest" },
];

function afficher(props) {
    return render(
        <MemoryRouter>
            <NoteList items={notes} {...props} />
        </MemoryRouter>
    );
}

describe("NoteList", () => {
    it("affiche toutes les notes", () => {
        afficher();
        expect(screen.getByText("Liste épicerie")).toBeInTheDocument();
        expect(screen.getByText("Devoir")).toBeInTheDocument();
    });

    it("filtre les notes selon la recherche (titre ou contenu)", async () => {
        const user = userEvent.setup();
        afficher();

        await user.type(screen.getByPlaceholderText("Rechercher une note..."), "vitest");

        expect(screen.getByText("Devoir")).toBeInTheDocument();
        expect(screen.queryByText("Liste épicerie")).not.toBeInTheDocument();
    });

    it("affiche le message vide quand aucune note ne correspond", async () => {
        const user = userEvent.setup();
        afficher({ messageVide: "Aucune note pour l'instant." });

        await user.type(screen.getByPlaceholderText("Rechercher une note..."), "zzz");

        expect(screen.getByText("Aucune note pour l'instant.")).toBeInTheDocument();
    });

    it("appelle onAjouter quand on clique sur + Nouvelle note", async () => {
        const user = userEvent.setup();
        const onAjouter = vi.fn();
        afficher({ onAjouter });

        await user.click(screen.getByRole("button", { name: "+ Nouvelle note" }));

        expect(onAjouter).toHaveBeenCalledTimes(1);
    });

    it("n'affiche pas le bouton sans onAjouter (page Partage)", () => {
        afficher({ titre: "Partagées avec moi" });
        expect(screen.queryByRole("button", { name: "+ Nouvelle note" })).not.toBeInTheDocument();
    });
});