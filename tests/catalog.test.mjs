import { test } from "node:test";
import assert from "node:assert/strict";
import { getAllCatalog, getCatalogByCategory } from "../src/shared/data/exercises/exerciseCatalog.js";
import { catalogToAppView } from "../src/shared/data/exercises/catalogBuilder.js";
import { MUSCLE_ART } from "../src/shared/domain/muscle-art.js";
import { catalog } from "../src/shared/catalog/index.js";

test("todo grupo muscular da biblioteca tem exercícios", () => {
  MUSCLE_ART.forEach((m) => assert.ok(getCatalogByCategory(m.id).length > 0, m.id));
});

test("ids do catálogo são únicos", () => {
  const ids = getAllCatalog().map((ex) => ex.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("programas e plano de reserva saem com exercícios em todos os dias", () => {
  catalog.exercises = getAllCatalog().map(catalogToAppView);
  catalog.buildPrograms();
  assert.ok(catalog.programs.length >= 6);
  catalog.programs.forEach((p) => assert.equal(p.split.length, p.days, p.id));
  const plan = catalog.generatePlan({ goal: "hipertrofia", level: "iniciante", days: 4 });
  assert.equal(plan.split.length, 4);
  plan.split.forEach((day) => assert.ok(day.items.length >= 3, day.name));
});
