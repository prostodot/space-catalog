import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const appsAddress = "https://prostodot.github.io/releases/space-web/";
const output = process.argv[2] ?? "dist";
const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

function checkScreens(configuration) {
  if (configuration.format === "prosto-app") {
    const { screens, modules, lock } = configuration;
    if (configuration.version !== 1 || !Array.isArray(screens) || !screens.length ||
        screens.length > 32 || new Set(screens).size !== screens.length ||
        !Array.isArray(modules) || modules.length > 128 || !lock ||
        !modules.every(m => typeof m?.id === "string" && m.id.trim()) ||
        new Set(modules.map(m => m.id)).size !== modules.length ||
        !screens.every(id => modules.some(m => m.id === id)) ||
        !modules.every(m => typeof m.version === "string" && m.version.trim() &&
          Object.hasOwn(lock, m.id) && lock[m.id]?.version === m.version &&
          /^[0-9a-f]{64}$/.test(lock[m.id].sha256)))
      throw Error("Проверьте экраны и версии модулей приложения.");
    return;
  }
  if (!Array.isArray(configuration.widgets) || configuration.widgets.length === 0)
    throw new Error("Конфигурация должна содержать хотя бы один виджет.");
  for (const { source } of configuration.widgets) {
    if (source?.type === "http") continue;
    const declarations = configuration.definitions?.[source?.definition]?.widgets;
    if (source?.type !== "declaration" || !declarations || !Object.hasOwn(declarations, source.widget))
      throw new Error(`Конфигурация ссылается на неизвестную декларацию: ${source?.widget}`);
  }
}
function importLink(configuration) {
  checkScreens(configuration);
  const json = JSON.stringify(configuration);
  if (Buffer.byteLength(json) > 1024 * 1024)
    throw new Error("Конфигурация слишком большая для ссылки импорта.");
  const contents = gzipSync(json).toString("base64url");
  return `${appsAddress}#share=${contents}`;
}

const store = await readJson("../store.widgets.json");
const entries = await readJson("../entries.json");
const ids = new Set();
const records = [];
for (const { id, title, description } of entries) {
  if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id))
    throw new Error(`Некорректный или повторный идентификатор записи: ${id}`);
  ids.add(id);
  const configuration = await readJson(`../widgets/${id}.widgets.json`);
  records.push({ id, title, description, importUrl: importLink(configuration) });
}

const storeLink = importLink(store);
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(join(output, "widgets.json"), `${JSON.stringify(records, null, 2)}\n`),
  writeFile(join(output, "store.widgets.json"), `${JSON.stringify(store, null, 2)}\n`),
  copyFile(new URL("../data/films.json", import.meta.url), join(output, "films.json")),
]);
console.log(storeLink);
