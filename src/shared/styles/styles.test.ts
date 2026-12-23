import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import type { Rule } from "postcss";
import { describe, expect, it } from "vitest";

const files = readdirSync(__dirname).filter((f) => f.endsWith(".css") && !f.startsWith("index."));
const sheets = files.map((name) => ({ name, root: postcss.parse(readFileSync(join(__dirname, name), "utf8")) }));

/** Where a rule applies: its selector, and the @media around it. */
const place = (rule: Rule) => {
  const parent = rule.parent?.type === "atrule" ? rule.parent.toString().split("{")[0] : "";
  return `${parent.trim()} ${rule.selector.replace(/\s+/g, " ")}`.trim();
};

describe("the stylesheets", () => {
  it("are all loaded, by both portals or by the staff portal", () => {
    const index = ["index.css", "index.staff.css"].map((f) => readFileSync(join(__dirname, f), "utf8")).join();
    expect(files.filter((f) => !index.includes(`"./${f}"`))).toEqual([]);
  });

  it("set each thing once: no property is given to the same selector in two rules", () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const { name, root } of sheets) {
      root.walkRules((rule) => {
        if (rule.parent?.type === "atrule" && /keyframes/.test(rule.parent.toString().slice(0, 30))) return;
        rule.each((node) => {
          if (node.type !== "decl") return;
          const key = `${place(rule)} { ${node.prop} }`;
          const before = seen.get(key);
          if (before !== undefined && before !== `${name}:${rule.source?.start?.line}`) twice.push(`${key} in ${before} and ${name}:${rule.source?.start?.line}`);
          seen.set(key, `${name}:${rule.source?.start?.line}`);
        });
      });
    }
    expect(twice).toEqual([]);
  });

  it("use only tokens that exist, and keep no unused ones", () => {
    const css = sheets.map((s) => s.root.toString()).join("\n");
    const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    const used = new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1])); // with a fallback, a missing token is allowed
    const mentioned = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
    expect([...used].filter((t) => !defined.has(t))).toEqual([]);
    expect([...defined].filter((t) => !mentioned.has(t))).toEqual([]);
  });
});
