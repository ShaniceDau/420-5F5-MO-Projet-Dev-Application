import { describe, it, expect } from "vitest";
import { dernierAbonnement, forfaitDe } from "./abonnements";

describe("forfaitDe", () => {
    it("renvoie 'gratuit' quand il n'y a pas d'abonnement", () => {
        expect(forfaitDe(null)).toBe("gratuit");
    });

    it("renvoie 'premium' pour un abonnement premium", () => {
        expect(forfaitDe({ type: "premium" })).toBe("premium");
    });

    it("renvoie 'gratuit' pour un abonnement gratuit", () => {
        expect(forfaitDe({ type: "gratuit" })).toBe("gratuit");
    });
});

describe("dernierAbonnement", () => {
    it("renvoie null quand l'utilisateur n'a aucun abonnement", () => {
        //Arrange
        const abonnements = [{ _id: "a1", userId: "autre", type: "premium", createdAt: "2026-11-01" }];
        //Act
        const resultat = dernierAbonnement(abonnements, "u1");
        //Assert
        expect(resultat).toBeNull();
    });

    it("renvoie l'abonnement le plus récent de l'utilisateur", () => {
        const abonnements = [
            { _id: "ancien", userId: "u1", type: "premium", createdAt: "2026-10-01" },
            { _id: "recent", userId: "u1", type: "gratuit", createdAt: "2026-11-20" },
            { _id: "autre", userId: "u2", type: "premium", createdAt: "2026-11-25" },
        ];
        expect(dernierAbonnement(abonnements, "u1")._id).toBe("recent");
    });

    it("accepte un userId peuplé (objet avec _id)", () => {
        const abonnements = [{ _id: "a1", userId: { _id: "u1" }, type: "premium", createdAt: "2026-11-01" }];
        expect(dernierAbonnement(abonnements, "u1")._id).toBe("a1");
    });
});