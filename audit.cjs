const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium, webkit } = require("playwright");
const csv = fs.readFileSync("records.csv", "utf8").trim();
const html = fs.readFileSync("reference/index.html", "utf8");
assert(html.includes(csv));
const rows = csv
  .split("\n")
  .slice(1)
  .map((line) => line.split(","));
const dates = [...new Set(rows.map((row) => row[0]))];
assert.equal(dates.length, 7);
function expected(date, mask) {
  const minutes = new Set();
  let total = 0;
  for (const [day, source, start, end] of rows) {
    if (day !== date || !(mask & (source === "phone" ? 2 : 1))) continue;
    for (let t = Date.parse(start); t < Date.parse(end); t += 60000) {
      minutes.add(t);
      total++;
    }
  }
  if (!total) return ["—", "—", "—", "—"];
  return [
    total,
    total - minutes.size,
    minutes.size,
    (Math.max(...minutes) - Math.min(...minutes)) / 60000 + 1 - minutes.size,
  ].map(String);
}
async function verify(engine, name, width) {
  const browser = await engine.launch();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "night-"));
  try {
    const file = path.join(folder, "index.html");
    fs.writeFileSync(file, html);
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: 844 },
      timezoneId: name === "webkit" ? "America/New_York" : "Asia/Shanghai",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("request", (r) => {
      if (!r.url().startsWith("file:")) errors.push(r.url());
    });
    await page.goto(pathToFileURL(file).href);
    page.setDefaultTimeout(3500);
    const snap = (state) =>
      page.screenshot({
        path: "evidence/" + name + width + state + ".png",
        fullPage: true,
      });
    await snap("Both");
    let prev = 3;
    for (const mask of [3, 1, 0, 2]) {
      for (let k = 0; k < 2; k++)
        if ((prev ^ mask) & (1 << k))
          await page.locator("[data-source]").nth(k).click();
      prev = mask;
      for (const [i, date] of dates.entries()) {
        await page.locator("#week button").nth(i).click();
        let answer = expected(date, mask);
        assert.deepEqual(await page.locator("b").allTextContents(), answer);
        assert.equal(
          await page.locator("#week [aria-pressed=true]").count(),
          1,
        );
        assert.equal(
          await page.locator("#rows tr").count(),
          rows.filter((r) => r[0] === date && mask & (r[1] === "phone" ? 2 : 1))
            .length,
        );
        assert.equal(
          await page.locator(".tracks svg").count(),
          answer[0] === "—" ? 0 : 3,
        );
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        if (i === 6 && mask === 3) {
          let boxes = await page
            .locator(".axis span")
            .evaluateAll((nodes) =>
              nodes.map((n) => n.getBoundingClientRect().toJSON()),
            );
          assert.equal(boxes.length, 4);
          assert(
            boxes.every((box, j) => !j || box.x >= boxes[j - 1].right),
            "tick collision " + width,
          );
          assert.equal(
            await page.locator('rect[fill="url(#hatch)"]').count(),
            1,
          );
        }
      }
      if (width === 390 && mask === 1) await snap("Watch");
      if (width === 390 && mask === 0) await snap("Empty");
    }
    await page.locator("#reset").click();
    await page.locator("summary").click();
    assert.deepEqual(await page.locator("b").allTextContents(), [
      "450",
      "30",
      "420",
      "30",
    ]);
    assert.deepEqual(await page.locator("td:last-child").allTextContents(), [
      "120",
      "75",
      "255",
    ]);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      name,
      browser.version(),
      width,
      "28 combinations + reset + details passed",
    );
  } finally {
    await browser.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
(async () => {
  for (const [name, engine] of Object.entries({ chromium, webkit }))
    for (const width of [390, 1280]) await verify(engine, name, width);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
