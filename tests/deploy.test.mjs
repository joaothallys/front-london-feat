import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { generateKeyPairSync, verify } from "node:crypto";
import { proximaVersao } from "../scripts/proxima-versao.mjs";
import { cliente, enviarParaRevisao, token } from "../scripts/enviar-revisao.mjs";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const chave = { keyId: "K", issuerId: "I", p8: privateKey.export({ type: "pkcs8", format: "pem" }) };

async function loja(versoes, rodar, estados = ["PROCESSING", "VALID"]) {
  const chamadas = [];
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const path = decodeURIComponent(req.url);
    const body = raw ? JSON.parse(raw).data : null;
    chamadas.push({ rota: req.method + " " + path.split("?")[0], path, body });
    const out = (data) => res.end(JSON.stringify({ data }));
    if (path.startsWith("/v1/builds")) {
      const s = estados.length > 1 ? estados.shift() : estados[0];
      return out(s ? [{ id: "b1", attributes: { processingState: s, version: "24" } }] : []);
    }
    if (path.includes("/relationships/build")) { res.statusCode = 204; return res.end(); }
    if (path.includes("/appStoreVersionLocalizations") && req.method === "GET") return out([{ id: "l1" }]);
    if (path.includes("/apps/")) return out(versoes);
    if (path === "/v1/appStoreVersions") return out({ id: "nova" });
    if (path.startsWith("/v1/appStoreVersions/")) return out({ id: path.split("/").pop() });
    if (path.startsWith("/v1/reviewSubmissions") && req.method === "POST") return out({ id: "r1" });
    if (req.method === "GET") return out([]);
    return out({ id: "x" });
  });
  await new Promise((r) => server.listen(0, r));
  const api = cliente(chave, "http://localhost:" + server.address().port);
  try {
    await rodar(() => enviarParaRevisao(api, { appId: "1", version: "1.0.15", buildNumber: "24", novidades: "Novo", tentativas: 3, intervalo: 1 }), chamadas);
  } finally {
    server.close();
  }
}

const versao = (versionString, appVersionState, id = "v1") => ({ id, attributes: { versionString, appVersionState } });

test("versão do deploy", () => {
  assert.equal(proximaVersao("1.0.14", [], "patch"), "1.0.14");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "patch"), "1.0.15");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.9", "ios-v1.0.15"], "patch"), "1.0.16");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.15"], "manter"), "1.0.15");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "minor"), "1.1.0");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "major"), "2.0.0");
});

test("token assinado em ES256", () => {
  const [h, p, s] = token(chave).split(".");
  assert.ok(verify("sha256", Buffer.from(h + "." + p), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});

test("cria a versão, espera o build e envia para revisão", () => loja([versao("1.0.14", "READY_FOR_DISTRIBUTION")], async (enviar, c) => {
  assert.deepEqual(await enviar(), { version: "1.0.15", build: "24" });
  assert.equal(c.filter((x) => x.rota === "GET /v1/builds").length, 2);
  assert.equal(c.find((x) => x.rota === "POST /v1/appStoreVersions").body.attributes.versionString, "1.0.15");
  assert.equal(c.find((x) => x.rota === "PATCH /v1/appStoreVersionLocalizations/l1").body.attributes.whatsNew, "Novo");
  assert.equal(c.at(-1).rota, "PATCH /v1/reviewSubmissions/r1");
  assert.equal(c.at(-1).body.attributes.submitted, true);
}));

test("aproveita a versão que está em edição", () => loja([versao("1.0.14", "PREPARE_FOR_SUBMISSION")], async (enviar, c) => {
  await enviar();
  assert.ok(!c.some((x) => x.rota === "POST /v1/appStoreVersions"));
  assert.equal(c.find((x) => x.rota === "PATCH /v1/appStoreVersions/v1").body.attributes.versionString, "1.0.15");
}));

test("não envia se já há versão em revisão, publicada ou build inválido", async () => {
  const semEnvio = (c) => assert.ok(!c.some((x) => x.rota.includes("reviewSubmissions")));
  await loja([versao("1.0.14", "IN_REVIEW")], async (enviar, c) => { await assert.rejects(enviar(), /IN_REVIEW/); semEnvio(c); });
  await loja([versao("1.0.15", "READY_FOR_DISTRIBUTION")], async (enviar, c) => { await assert.rejects(enviar(), /já foi publicada/); semEnvio(c); });
  await loja([], async (enviar, c) => { await assert.rejects(enviar(), /INVALID/); semEnvio(c); }, ["INVALID"]);
});
