import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import postcss from "postcss";

const stylesheet = () => postcss.parse(readFileSync("app/theme-tokens.css", "utf8"));

test("global theme tokens define a root light palette and an explicit resolved dark palette", () => {
  const root = stylesheet();
  const declarations = (selector: string) => {
    const values = new Map<string, string>();
    root.walkRules(selector, rule => { rule.walkDecls(decl => { values.set(decl.prop, decl.value); }); });
    return values;
  };
  const light = declarations(":root");
  const dark = declarations('html[data-theme="dark"]');
  for (const role of ["canvas", "surface", "surface-raised", "text", "text-muted", "border", "accent-text", "action-fill", "on-action", "success-surface", "success-text", "warning-surface", "warning-text", "danger-surface", "danger-text", "info-surface", "info-text", "overlay", "brand-forest", "logo-paper"]) {
    assert.ok(light.has(`--papsel-${role}`), `missing light palette role ${role}`);
    assert.ok(dark.has(`--papsel-${role}`), `missing dark palette role ${role}`);
  }
  assert.equal(dark.get("color-scheme"), "dark");
  assert.equal(light.get("--papsel-brand-forest"), dark.get("--papsel-brand-forest"));
  assert.equal(light.get("--papsel-logo-paper"), dark.get("--papsel-logo-paper"));
  assert.notEqual(light.get("--papsel-text"), dark.get("--papsel-text"));
});

const sourceFiles = ["app/globals.css", "components/dashboard/dashboard.css"];
const originalHashes = ["510da2cd62034ae12fe41d4a39a88aaca9ddb44e6cea7eb99d55724659597c85", "3f49c4cdb0686882bbde79ad0c0a89c12ac24de786fcb03bbaf2c92bf0c97585"];
const unwrap = (value: string): string => {
  let previous: string;
  do {
    previous = value;
    value = value.replace(/var\(--papsel-color-[\w-]+,\s*((?:var\(--[\w-]+\))|(?:rgba?\([^)]*\))|[^()]+?)\)/g, "$1");
  } while (previous !== value);
  return value;
};

test("generated coverage tokenizes every source color and preserves all original light declarations and structure", () => {
  const darkTokens = new Set<string>();
  stylesheet().walkDecls(decl => { darkTokens.add(decl.prop); });
  let references = 0;
  sourceFiles.forEach((file, index) => {
    const nodes: unknown[] = [];
    const source=postcss.parse(readFileSync(file, "utf8"));
    // The approved transparent logo is the sole intentional baseline change.
    if(file==="components/dashboard/dashboard.css")source.walkRules('.db-logo img',rule=>{
      const values=new Map<string,string>();rule.walkDecls(decl=>{values.set(decl.prop,decl.value)});
      assert.equal(values.get('background'),'transparent');assert.equal(values.get('padding'),'0');
      rule.removeAll();for(const [prop,value] of Object.entries({'object-fit':'contain','max-height':'76px',width:'180px',background:'var(--papsel-color-logo-paper-fff,#fff)','border-radius':'5px',padding:'5px 9px'}))rule.append({prop,value});
    });
    source.walk(node => {
      if (node.type === "decl") {
        const original = unwrap(node.value);
        if (/#(?:[\da-f]{3,8})\b|rgba?\(|\b(?:white|black)\b/i.test(original)) {
          assert.match(node.value, /var\(--papsel-color-/, `${file}: un-tokenized ${node.prop}: ${node.value}`);
        }
        for (const match of node.value.matchAll(/var\((--papsel-color-[\w-]+),/g)) {
          references++;
          assert.ok(darkTokens.has(match[1]), `missing dark mapping ${match[1]}`);
        }
        nodes.push(["decl", node.prop, original, node.important || false]);
      } else if (node.type === "rule") nodes.push(["rule", node.selector]);
      else if (node.type === "atrule") nodes.push(["at", node.name, node.params]);
    });
    assert.equal(createHash("sha256").update(JSON.stringify(nodes)).digest("hex"), originalHashes[index], `${file}: original light fallback/layout/typography changed`);
  });
  assert.ok(references > 500, `expected comprehensive source coverage, received ${references}`);
});

function palette() {
  const values = new Map<string, string>();
  stylesheet().walkRules('html[data-theme="dark"]', rule => {
    rule.walkDecls(decl => { if (decl.prop.startsWith("--")) values.set(decl.prop, decl.value); });
  });
  const resolve = (key: string): string => {
    const value = values.get(key);
    assert.ok(value, `missing token ${key}`);
    return value.startsWith("var(") ? resolve(value.slice(4, -1)) : value;
  };
  return resolve;
}
const contrast = (a: string, b: string) => {
  const luminance = (hex: string) => {
    let digits = hex.slice(1);
    if (digits.length === 3) digits = [...digits].map(digit => digit + digit).join("");
    return [0, 2, 4].map(offset => parseInt(digits.slice(offset, offset + 2), 16) / 255)
      .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (values[1] + .05) / (values[0] + .05);
};

test("dashboard aliases are explicitly scoped to the app, not merely inherited from the root", () => {
  const values = new Map<string, string>();
  stylesheet().walkRules('html[data-theme="dark"] .db-app', rule => { rule.walkDecls(decl => { values.set(decl.prop, decl.value); }); });
  for (const role of ["green", "forest", "navy", "muted", "border"]) assert.ok(values.has(`--db-${role}`), `missing scoped dashboard ${role}`);
  assert.equal(values.get("--db-border"), "var(--papsel-border)");
  assert.equal(palette()("--foreground"), palette()("--papsel-text"));
});

test("semantic dark status and green action pairs retain readable contrast", () => {
  const resolve = palette();
  for(const hex of ['172a23','172b23','263c33','23372a'])assert.equal(resolve(`--papsel-color-accent-text-${hex}`),resolve('--papsel-text'),'neutral dashboard text is not a green accent');
  for (const role of ["success", "warning", "danger", "info"]) {
    assert.ok(contrast(resolve(`--papsel-${role}-text`), resolve(`--papsel-${role}-surface`)) >= 4.5, `${role} contrast`);
  }
  assert.ok(contrast(resolve("--papsel-on-action"), resolve("--papsel-action-fill")) >= 4.5, "white button text needs a darker brand fill, not the bright text green");
  assert.ok(contrast(resolve("--papsel-accent-text"), resolve("--papsel-surface")) >= 4.5);
  assert.ok(contrast(resolve("--papsel-text-muted"), resolve("--papsel-surface-raised")) >= 4.5);
});

test("post-baseline cascade preserves brand panels, semantic states, overlays and media queries", () => {
  const css = stylesheet();
  const declaration = (selector: string, property: string) => {
    let value = "";
    css.walkRules(selector, rule => { rule.walkDecls(property, decl => { value = decl.value; }); });
    assert.ok(value, `${selector}: missing ${property}`);
    return value;
  };
  assert.match(declaration('html[data-theme="dark"] .db-sidebar', "background"), /--papsel-color-brand-/);
  assert.match(declaration('html[data-theme="dark"] .hero-shade', "background"), /--papsel-color-brand-/);
  assert.equal(declaration('html[data-theme="dark"] .db-logo img', "background"), 'transparent');
  assert.match(declaration('html[data-theme="dark"] .db-btn.danger', "border-color"), /--papsel-color-danger-fill-/);
  assert.match(declaration('html[data-theme="dark"] .db-modal-backdrop', "background"), /--papsel-color-overlay-/);
  assert.match(declaration('html[data-theme="dark"] .db-inquiry-list button.active', "background"), /--papsel-color-selected-surface-/);
  assert.match(declaration('html[data-theme="dark"] .db-btn.secondary', "color"), /--papsel-color-(?:text|accent-text)-/);
  assert.ok(css.nodes.some(node => node.type === "atrule" && node.name === "media"));
  css.walkDecls(decl => assert.ok(!/^(?:filter|font|width|height|margin|padding|display|grid|transform)/.test(decl.prop), `theme must not change media/layout/brand typography: ${decl.prop}`));
});
