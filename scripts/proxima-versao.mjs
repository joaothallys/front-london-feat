// Calcula a versão do deploy e grava no app.json (só no runner, sem commit).
import fs from "node:fs";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const parse = (v) => v.split(".").map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

export function proximaVersao(appVersion, tags, modo) {
  const enviadas = tags.filter((t) => /^ios-v\d+\.\d+\.\d+$/.test(t)).map((t) => parse(t.slice(5))).sort(cmp);
  const app = parse(appVersion);
  const ultima = enviadas.at(-1);
  // A versão do app.json ainda não foi enviada: "patch" usa ela mesma, sem pular número.
  const nova = !ultima || cmp(app, ultima) > 0;
  const [M, m, p] = nova ? app : ultima;
  if (modo === "major") return [M + 1, 0, 0].join(".");
  if (modo === "minor") return [M, m + 1, 0].join(".");
  if (modo === "patch" && !nova) return [M, m, p + 1].join(".");
  return [M, m, p].join(".");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = JSON.parse(fs.readFileSync("app.json", "utf8"));
  const tags = execSync('git tag -l "ios-v*"', { encoding: "utf8" }).split("\n").map((t) => t.trim());
  const version = proximaVersao(app.expo.version, tags, process.env.MODO);
  app.expo.version = version;
  fs.writeFileSync("app.json", JSON.stringify(app, null, 2) + "\n");
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
  console.log("Versão deste deploy: " + version);
}
