import { test } from "node:test";
import assert from "node:assert/strict";
import { proximaVersao } from "../scripts/proxima-versao.mjs";

test("versão do deploy", () => {
  assert.equal(proximaVersao("1.0.14", [], "patch"), "1.0.14");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "patch"), "1.0.15");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.9", "ios-v1.0.15"], "patch"), "1.0.16");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.15"], "manter"), "1.0.15");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "minor"), "1.1.0");
  assert.equal(proximaVersao("1.0.14", ["ios-v1.0.14"], "major"), "2.0.0");
});
