import { describe, it, expect, vi, afterEach } from "vitest";
import { appelApi, API_URL } from "./api";

function fauxFetch(status, donnees) {
    return vi.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        json: () => Promise.resolve(donnees),
    });
}

afterEach(() => {
    vi.unstubAllGlobals();   
});

describe("appelApi", () => {
    it("envoie un GET à la bonne adresse et renvoie les données", async () => {
        const fetch = fauxFetch(200, [{ _id: "n1" }]);
        vi.stubGlobal("fetch", fetch);

        const resultat = await appelApi("/notes");

        expect(fetch).toHaveBeenCalledWith(API_URL + "/notes", expect.objectContaining({ method: "GET" }));
        expect(resultat).toEqual([{ _id: "n1" }]);
    });

    it("envoie le corps en JSON pour un POST", async () => {
        const fetch = fauxFetch(201, { _id: "n1" });
        vi.stubGlobal("fetch", fetch);

        await appelApi("/notes", { methode: "POST", corps: { title: "Titre" } });

        const options = fetch.mock.calls[0][1];
        expect(options.method).toBe("POST");
        expect(options.headers["Content-Type"]).toBe("application/json");
        expect(options.body).toBe(JSON.stringify({ title: "Titre" }));
    });

    it.each([400, 401, 403, 404])("lance une erreur avec le code %i", async (code) => {
        vi.stubGlobal("fetch", fauxFetch(code, { message: "Erreur " + code }));

        await expect(appelApi("/users/login")).rejects.toMatchObject({
            status: code,
            message: "Erreur " + code,
        });
    });

    it("lance une erreur SANS code quand le serveur est injoignable", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

        const erreur = await appelApi("/notes").catch((e) => e);

        expect(erreur.status).toBeUndefined();
    });
});