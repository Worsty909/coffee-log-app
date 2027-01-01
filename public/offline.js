const form = document.querySelector("#brew");
const statusLine = document.querySelector("#status");

function setup() {
  const catalog = JSON.parse(localStorage.getItem("coffee:catalog") || "null");
  if (!catalog?.beans.length || !catalog.methods.length) {
    statusLine.textContent = "Nejdřív online přidej kávu a v Nastavení připrav offline seznam.";
    return;
  }
  const fields = form.elements;
  function choices(select, rows, label, empty) {
    select.replaceChildren();
    if (empty) select.add(new Option(empty, ""));
    for (const row of rows) select.add(new Option(label(row), row.id));
  }
  choices(fields.beanId, catalog.beans, b => b.roaster + " · " + b.coffeeName);
  choices(fields.methodId, catalog.methods, m => m.name);
  const espresso = catalog.methods.find(m => m.kind === "ESPRESSO" || m.name === "Espresso");
  if (espresso) fields.methodId.value = espresso.id;
  function bags() {
    choices(fields.bagId, catalog.bags.filter(b => b.beanId === fields.beanId.value),
      b => b.grams + " g · " + b.openedAt.slice(0, 10) + " · " + b.id.slice(-5), "Bez balení");
  }
  function profiles() {
    choices(fields.profileId, catalog.profiles.filter(p => p.methodId === fields.methodId.value),
      p => p.name, "Bez profilu");
  }
  fields.beanId.onchange = bags;
  fields.methodId.onchange = () => {
    profiles();
    const method = catalog.methods.find(m => m.id === fields.methodId.value);
    if (method?.defaultDoseGrams) fields.doseGrams.value = method.defaultDoseGrams;
    if (method?.defaultRatio) fields.yieldGrams.value =
      Math.round(Number(fields.doseGrams.value) * method.defaultRatio * 10) / 10;
  };
  bags();
  profiles();
  form.hidden = false;
  form.style.removeProperty("display");
  form.onsubmit = event => {
    event.preventDefault();
    try {
      const row = Object.fromEntries(new FormData(form));
      for (const key of Object.keys(row)) {
        if (!row[key]) row[key] = null;
        else if (fields[key].type === "number") row[key] = Number(row[key]);
      }
      row.id = "offline-" + crypto.randomUUID();
      row.brewedAt = new Date().toISOString();
      localStorage.setItem("coffee:queue:" + row.id, JSON.stringify(row));
      fields.notes.value = fields.rating.value = fields.actualTotalSeconds.value = "";
      statusLine.textContent = "Uloženo v zařízení. Pro odeslání otevři deník.";
      const button = form.querySelector("button");
      button.disabled = true;
      setTimeout(() => { button.disabled = false; }, 1500);
    } catch {
      statusLine.textContent = "Uložení selhalo. Zkontroluj místo a oprávnění prohlížeče.";
    }
  };
}
try { setup(); } catch { statusLine.textContent = "Offline seznam nelze načíst. Obnov ho v Nastavení."; }
