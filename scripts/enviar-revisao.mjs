// Envia para a revisão da Apple um build que já está no App Store Connect.
// Variáveis: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, ASC_APP_ID, VERSION, NOVIDADES
// e BUILD_NUMBER (opcional: sem ele, usa o build mais recente da versão).
import { createPrivateKey, sign } from "node:crypto";
import { pathToFileURL } from "node:url";

const EDITAVEL = ["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"];
const NO_AR = ["READY_FOR_DISTRIBUTION", "REPLACED_WITH_NEW_VERSION"];

export function token({ keyId, issuerId, p8 }) {
  const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = b64({ alg: "ES256", kid: keyId, typ: "JWT" }) + "."
    + b64({ iss: issuerId, iat: now, exp: now + 600, aud: "appstoreconnect-v1" });
  const key = createPrivateKey(p8);
  return body + "." + sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
}

export function cliente(chave, base = "https://api.appstoreconnect.apple.com") {
  return async (method, path, data) => {
    const res = await fetch(base + path, {
      method,
      // Token novo a cada chamada: a espera pelo build passa da validade de um só.
      headers: { Authorization: "Bearer " + token(chave), "Content-Type": "application/json" },
      body: data ? JSON.stringify({ data }) : undefined
    });
    const text = await res.text();
    if (!res.ok) {
      let detail = text.slice(0, 500);
      try { detail = JSON.parse(text).errors.map((e) => e.detail || e.title).join("; "); } catch {}
      throw new Error(`App Store Connect respondeu ${res.status} em ${method} ${path.split("?")[0]}: ${detail}`);
    }
    return text ? JSON.parse(text) : {};
  };
}

async function esperarBuild(api, { appId, version, buildNumber, tentativas, intervalo }) {
  const query = new URLSearchParams({
    "filter[app]": appId,
    "filter[preReleaseVersion.version]": version,
    "filter[preReleaseVersion.platform]": "IOS",
    sort: "-uploadedDate",
    limit: "1"
  });
  if (buildNumber) query.set("filter[version]", buildNumber);
  for (let i = 0; i < tentativas; i += 1) {
    const build = (await api("GET", "/v1/builds?" + query)).data[0];
    const estado = build ? build.attributes.processingState : "ainda não apareceu";
    if (estado === "VALID") return build;
    if (estado === "FAILED" || estado === "INVALID") throw new Error("A Apple recusou o build no processamento: " + estado);
    console.log(`Build da ${version}: ${estado}`);
    await new Promise((r) => setTimeout(r, intervalo));
  }
  throw new Error(`Nenhum build da ${version} ficou pronto no App Store Connect a tempo.`);
}

async function prepararVersao(api, { appId, version }) {
  const { data } = await api("GET", `/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=20`);
  const mesma = data.find((v) => v.attributes.versionString === version);
  if (mesma && NO_AR.includes(mesma.attributes.appVersionState)) throw new Error(`A versão ${version} já foi publicada. Suba o número.`);
  const aberta = data.find((v) => !NO_AR.includes(v.attributes.appVersionState));
  if (!aberta) {
    return (await api("POST", "/v1/appStoreVersions", {
      type: "appStoreVersions",
      attributes: { platform: "IOS", versionString: version, releaseType: "AFTER_APPROVAL" },
      relationships: { app: { data: { type: "apps", id: appId } } }
    })).data;
  }
  if (!EDITAVEL.includes(aberta.attributes.appVersionState)) {
    throw new Error(`A versão ${aberta.attributes.versionString} está em ${aberta.attributes.appVersionState}. Resolva no App Store Connect antes de enviar outra.`);
  }
  return (await api("PATCH", "/v1/appStoreVersions/" + aberta.id, {
    type: "appStoreVersions",
    id: aberta.id,
    attributes: { versionString: version, releaseType: "AFTER_APPROVAL" }
  })).data;
}

export async function enviarParaRevisao(api, { appId, version, buildNumber, novidades, tentativas = 60, intervalo = 60000 }) {
  const build = await esperarBuild(api, { appId, version, buildNumber, tentativas, intervalo });
  const versao = await prepararVersao(api, { appId, version });

  await api("PATCH", `/v1/appStoreVersions/${versao.id}/relationships/build`, { type: "builds", id: build.id });

  const textos = (await api("GET", `/v1/appStoreVersions/${versao.id}/appStoreVersionLocalizations`)).data;
  for (const t of textos) {
    await api("PATCH", "/v1/appStoreVersionLocalizations/" + t.id, {
      type: "appStoreVersionLocalizations", id: t.id, attributes: { whatsNew: novidades }
    });
  }

  // Um envio interrompido deixa um rascunho aberto: aproveita em vez de criar outro.
  const rascunhos = await api("GET", `/v1/reviewSubmissions?filter[app]=${appId}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`);
  const envio = rascunhos.data[0] || (await api("POST", "/v1/reviewSubmissions", {
    type: "reviewSubmissions",
    attributes: { platform: "IOS" },
    relationships: { app: { data: { type: "apps", id: appId } } }
  })).data;
  const itens = (await api("GET", `/v1/reviewSubmissions/${envio.id}/items?include=appStoreVersion`)).data;
  const jaTem = itens.some((i) => i.relationships?.appStoreVersion?.data?.id === versao.id);
  if (!jaTem) {
    await api("POST", "/v1/reviewSubmissionItems", {
      type: "reviewSubmissionItems",
      relationships: {
        reviewSubmission: { data: { type: "reviewSubmissions", id: envio.id } },
        appStoreVersion: { data: { type: "appStoreVersions", id: versao.id } }
      }
    });
  }
  await api("PATCH", "/v1/reviewSubmissions/" + envio.id, {
    type: "reviewSubmissions", id: envio.id, attributes: { submitted: true }
  });
  return { version, build: build.attributes.version };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const api = cliente({ keyId: env.ASC_KEY_ID, issuerId: env.ASC_ISSUER_ID, p8: env.ASC_KEY_P8 });
  // Campo de uma linha só no GitHub: "|" separa os itens.
  const novidades = env.NOVIDADES.split("|").map((l) => l.trim()).filter(Boolean).join("\n");
  enviarParaRevisao(api, { appId: env.ASC_APP_ID, version: env.VERSION, buildNumber: env.BUILD_NUMBER, novidades })
    .then((r) => console.log(`Versão ${r.version} (build ${r.build}) enviada para a revisão da Apple.`))
    .catch((e) => { console.error("::error::" + e.message); process.exitCode = 1; });
}
