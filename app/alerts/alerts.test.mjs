import test from "node:test";
import assert from "node:assert/strict";
test("snapshot uses dated sources, only Q sales and decided substantive votes", async () => {
  const { snapshot } = await import("./snapshot.ts");
  const rows = snapshot();
  assert(rows.some((x) => x.topic === "Hearings" && x.day === "2026-05-26"));
  assert(
    rows.some(
      (x) => x.topic === "Important votes" && x.title.includes("passed"),
    ),
  );
  assert(
    rows.some(
      (x) =>
        x.topic === "Qualified sales" &&
        x.day === "2025-12-18" &&
        x.title.includes("1 MIDDLE ST"),
    ),
  );
  assert(
    !rows.some(
      (x) => x.day === "2018-08-31" && x.title.includes("1 MIDDLE ST"),
    ),
  );
  assert.equal(new Set(rows.map((x) => x.id)).size, rows.length);
});
test("street and topic filter, inclusive week across year boundary, unseen backfill", async () => {
  const { digest } = await import("./feed.ts");
  const rows = ["2027-01-03", "2027-01-02", "2026-12-27", "2026-12-26"].map(
    (day) => ({ day, id: day, title: "1 MAIN ST", topic: "Hearings" }),
  );
  const result = digest(
    [
      ...rows,
      { ...rows[1], title: "SMAIN STREET" },
      { ...rows[1], topic: "Developments" },
    ],
    { topics: ["Hearings"], streets: ["Main Street"], read: ["2027-01-02"] },
    "2027-01-02",
  );
  assert.equal(result.matches.length, 4);
  assert.deepEqual(
    result.week.map((x) => x.day),
    ["2027-01-02", "2026-12-27"],
  );
  assert.equal(result.unread.length, 3);
});
test("no persistence without consent, handles blocked storage and invalid records, targeted deletion", async () => {
  const { save, restore } = await import("./feed.ts");
  const data = new Map([["other", "keep"]]);
  const store = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
  const prefs = {
    topics: ["Developments"],
    streets: [],
    read: [],
    checked: "",
  };
  assert.throws(() => save(store, prefs, false));
  assert.equal(data.size, 1);
  assert.throws(() =>
    save(
      {
        ...store,
        setItem() {
          throw Error("blocked");
        },
      },
      prefs,
      true,
    ),
  );
  save(store, prefs, true);
  assert.deepEqual(restore(store), prefs);
  data.set([...data.keys()][1], "{}");
  assert.throws(() => restore(store));
  save(store, null, false);
  assert.equal(restore(store), null);
  assert.equal(data.get("other"), "keep");
});
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import ts from "typescript";
import { readFileSync } from "node:fs";
test("initial HTML presents unchecked consent and conditional email settings, no personalized output", () => {
  const require = createRequire(import.meta.url);
  for (const ext of [".tsx", ".ts"])
    require.extensions[ext] = (mod, path) =>
      mod._compile(
        ts.transpileModule(readFileSync(path, "utf8"), {
          compilerOptions: {
            esModuleInterop: true,
            jsx: ts.JsxEmit.ReactJSX,
            module: ts.ModuleKind.CommonJS,
            target: ts.ScriptTarget.ES2020,
          },
        }).outputText,
        path,
      );
  const Page = require("./page.tsx").default;
  const html = renderToStaticMarkup(React.createElement(Page));
  assert.match(html, /Neighborhood alerts/);
  assert.match(html, /local storage/);
  assert.doesNotMatch(html, /name="consent"[^>]*checked|Mark all read/);
  assert.equal(
    html.includes('href="/settings"'),
    !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      !/^(pk_test_local)|local_only/.test(
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      ),
  );
});
test("road closure headlines include closed-first notices but not office closures", async () => {
  const { isClosure } = await import("./snapshot.ts");
  assert.equal(isClosure("Closed: Main Street"), true);
  assert.equal(isClosure("Main Street closure"), true);
  assert.equal(isClosure("Town offices closed"), false);
});
