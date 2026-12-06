import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

const base = "https://prostodot.github.io/releases/space-web/";
const json = async (path) => JSON.parse(await readFile(path, "utf8"));

function configurationFromLink(address) {
  assert.match(address, /^https:\/\/prostodot\.github\.io\/releases\/space-web\/#share=[\w-]+$/);
  const fragment = address.slice(`${base}#share=`.length);
  return JSON.parse(gunzipSync(Buffer.from(fragment, "base64url")).toString("utf8"));
}

test("publishes a collection of share links and an importable store widget", async (t) => {
  const output = await mkdtemp(join(tmpdir(), "prosto-catalog-"));
  t.after(() => rm(output, { recursive: true, force: true }));
  const build = fileURLToPath(new URL("../scripts/build.mjs", import.meta.url));
  const link = execFileSync(process.execPath, [build, output], { encoding: "utf8" }).trim();
  assert.deepEqual((await readdir(output)).sort(), ["films.json", "store.widgets.json", "widgets.json"]);

  const store = await json(join(output, "store.widgets.json"));
  assert.deepEqual(configurationFromLink(link), store);
  assert.equal(store.definitions[0].sources.catalog.endpoint, "https://prostodot.github.io/space-catalog/widgets.json");
  assert.equal(store.widgets[0].title, "Магазин виджетов");
  assert.deepEqual(store.definitions[0].collections.catalog.fields.at(-1).href, { $ref: "event.record.importUrl" });

  const records = await json(join(output, "widgets.json"));
  const films = configurationFromLink(records.find(({ id }) => id === "films").importUrl);
  assert.equal(films.definitions[0].sources.films.endpoint, "https://prostodot.github.io/space-catalog/films.json");
  const selection = await json(join(output, "films.json"));
  const film = selection.find(({ title }) => title === "Любовь и голуби");
  assert.ok(film);
  const field = films.definitions[0].collections.films.fields.find(({ name }) => name === "video");
  for (const [binding, expected] of [
    [field.href, "https://rutube.ru/video/68781d890618ea50933ec020fd5060bf/"],
    [field.embed, "https://rutube.ru/play/embed/68781d890618ea50933ec020fd5060bf/"],
  ]) {
    assert.match(binding.$ref, /^event\.record\.[\w]+$/);
    assert.equal(film[binding.$ref.split(".").at(-1)], expected);
  }
  assert.ok(records.length >= 2);
  assert.equal(new Set(records.map(({ id }) => id)).size, records.length);
  const sales = records.find(({ id }) => id === "sales");
  assert.deepEqual(configurationFromLink(sales.importUrl).widgets.map(({ title }) => title), ["Выручка", "Заказы"]);
  for (const { title, description, importUrl } of records) {
    assert.ok(title && description);
    assert.ok(configurationFromLink(importUrl).widgets.length > 0);
  }
});

test("refuses to publish a link to a missing widget declaration", async (t) => {
  const project = await mkdtemp(join(tmpdir(), "prosto-catalog-invalid-"));
  t.after(() => rm(project, { recursive: true, force: true }));
  const scripts = join(project, "scripts");
  const build = join(scripts, "build.mjs");
  await mkdir(scripts);
  await copyFile(new URL("../scripts/build.mjs", import.meta.url), build);
  const store = await json(new URL("../store.widgets.json", import.meta.url));
  store.widgets[0].source.widget = "missing";
  await writeFile(join(project, "store.widgets.json"), JSON.stringify(store));
  await writeFile(join(project, "entries.json"), "[]");
  assert.throws(
    () => execFileSync(process.execPath, [build, join(project, "output")], { stdio: "pipe" }),
    /неизвестную декларацию: missing/,
  );
  assert.deepEqual((await readdir(project)).sort(), ["entries.json", "scripts", "store.widgets.json"]);
});
