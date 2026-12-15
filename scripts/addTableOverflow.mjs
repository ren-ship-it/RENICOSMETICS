/**
 * Adds overflow-x-auto + minWidth to the outermost table/grid container
 * in each admin page that has a data table.
 */
import fs from "fs";
import path from "path";

const PAGES_DIR = "/home/ubuntu/reni-cosmetics/client/src/pages/admin";

// Each entry: find the table container className and wrap it
const TABLES = [
  {
    file: "AdminCustomers.tsx",
    // The customers table container
    find: `<div className="bg-[#1a1a1a] border border-white/8 rounded-xl overflow-hidden">`,
    replace: `<div className="overflow-x-auto"><div className="bg-[#1a1a1a] border border-white/8 rounded-xl overflow-hidden" style={{ minWidth: 600 }}>`,
    closeFind: `</div>\n\n      {/* `,
    closeReplace: `</div></div>{/* /overflow-x-auto */}\n\n      {/* `,
  },
  {
    file: "AdminProducts.tsx",
    find: `<div className="bg-[#1a1a1a] border border-white/8 rounded-xl overflow-hidden">`,
    replace: `<div className="overflow-x-auto"><div className="bg-[#1a1a1a] border border-white/8 rounded-xl overflow-hidden" style={{ minWidth: 700 }}>`,
    closeFind: `</div>\n\n        {/* Product Form`,
    closeReplace: `</div></div>{/* /overflow-x-auto */}\n\n        {/* Product Form`,
  },
];

let updated = 0;

for (const t of TABLES) {
  const filePath = path.join(PAGES_DIR, t.file);
  if (!fs.existsSync(filePath)) {
    console.log(`SKIP (not found): ${t.file}`);
    continue;
  }

  let content = fs.readFileSync(filePath, "utf-8");

  // Only add if not already wrapped
  if (content.includes("overflow-x-auto") && content.includes(t.find)) {
    console.log(`SKIP (already has overflow-x-auto): ${t.file}`);
    continue;
  }

  if (content.includes(t.find)) {
    content = content.replace(t.find, t.replace);
    if (t.closeFind && content.includes(t.closeFind)) {
      content = content.replace(t.closeFind, t.closeReplace);
    }
    fs.writeFileSync(filePath, content, "utf-8");
    console.log(`✓ Updated: ${t.file}`);
    updated++;
  } else {
    console.log(`SKIP (pattern not found): ${t.file}`);
  }
}

console.log(`\nDone: ${updated} updated`);
