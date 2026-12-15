/**
 * Second pass: handle pages with more complex header structures.
 * Each entry specifies the exact multi-line old header block to replace.
 */
import fs from "fs";
import path from "path";

const PAGES_DIR = "/home/ubuntu/reni-cosmetics/client/src/pages/admin";

const PAGES = [
  {
    file: "AdminAnalytics.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Analytics</h1>`,
    newHeader: `            <AdminPageHeader title="Analytics" description="Sales performance, traffic, and conversion metrics" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminCampaigns.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `        <h1 className="text-lg font-semibold" style={{ color: "#EAEADF" }}>Campaign Management</h1>`,
    newHeader: `        <AdminPageHeader title="Campaign Management" description="Create and send email campaigns to your subscribers" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminContent.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `        <h1 className="text-2xl font-bold text-white mb-1">Content</h1>`,
    newHeader: `        <AdminPageHeader title="Content" description="Manage journal posts, stockists, reviews, FAQs, and press" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminProducts.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Products</h1>`,
    newHeader: `            <AdminPageHeader title="Products" description="Manage your product catalogue, pricing, and availability" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminOverview.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Overview</h1>`,
    newHeader: `            <AdminPageHeader title="Overview" description="Live snapshot of orders, revenue, and site activity" />`,
  },
  {
    file: "AdminSubscriptions.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-lg font-semibold" style={{ color: "#EAEADF" }}>Subscriptions</h1>`,
    newHeader: `            <AdminPageHeader title="Subscriptions" description="Manage recurring subscription orders and billing" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
];

// Pages with multi-line h1 blocks (need special handling)
const COMPLEX_PAGES = [
  {
    file: "AdminAiProposals.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    // Match the h1 that spans multiple lines (Wand2 icon + text)
    oldHeaderStart: `        <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2">`,
    oldHeaderEnd: `</h1>`,
    newHeader: `        <AdminPageHeader title="AI Proposals" description="AI-generated product, content, and campaign proposals" backHref="/admin/copilot" backLabel="Back to Co-Pilot" breadcrumbs={[{ label: "AI Hub", href: "/admin/copilot" }]} />`,
  },
  {
    file: "AdminIntelligence.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeaderStart: `            <h1 className="text-2xl font-bold text-white flex items-center gap-2">`,
    oldHeaderEnd: `</h1>`,
    newHeader: `            <AdminPageHeader title="Intelligence" description="AI-powered business insights, alerts, and trend analysis" backHref="/admin/copilot" backLabel="Back to Co-Pilot" breadcrumbs={[{ label: "AI Hub", href: "/admin/copilot" }]} />`,
  },
  {
    file: "AdminCoPilot.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeaderStart: `            <h1 className="text-2xl font-bold text-white flex items-center gap-2">`,
    oldHeaderEnd: `</h1>`,
    newHeader: `            <AdminPageHeader title="Co-Pilot" description="AI assistant for content, products, campaigns, and strategy" backHref="/admin" backLabel="Back to Dashboard" breadcrumbs={[{ label: "AI Hub" }]} />`,
  },
];

let updated = 0;
let skipped = 0;

// Simple single-line replacements
for (const page of PAGES) {
  const filePath = path.join(PAGES_DIR, page.file);
  if (!fs.existsSync(filePath)) {
    console.log(`SKIP (not found): ${page.file}`);
    skipped++;
    continue;
  }

  let content = fs.readFileSync(filePath, "utf-8");

  if (!content.includes("AdminPageHeader")) {
    content = content.replace(
      page.oldImport,
      `${page.oldImport}\nimport AdminPageHeader from "@/components/AdminPageHeader";`
    );
  }

  if (content.includes(page.oldHeader)) {
    content = content.replace(page.oldHeader, page.newHeader);
    fs.writeFileSync(filePath, content, "utf-8");
    console.log(`✓ Updated: ${page.file}`);
    updated++;
  } else {
    console.log(`SKIP (header not found): ${page.file}`);
    skipped++;
  }
}

// Complex multi-line h1 replacements
for (const page of COMPLEX_PAGES) {
  const filePath = path.join(PAGES_DIR, page.file);
  if (!fs.existsSync(filePath)) {
    console.log(`SKIP (not found): ${page.file}`);
    skipped++;
    continue;
  }

  let content = fs.readFileSync(filePath, "utf-8");

  if (!content.includes("AdminPageHeader")) {
    content = content.replace(
      page.oldImport,
      `${page.oldImport}\nimport AdminPageHeader from "@/components/AdminPageHeader";`
    );
  }

  // Find the start and end of the h1 block
  const startIdx = content.indexOf(page.oldHeaderStart);
  if (startIdx === -1) {
    console.log(`SKIP (start not found): ${page.file}`);
    skipped++;
    continue;
  }

  const endIdx = content.indexOf(page.oldHeaderEnd, startIdx);
  if (endIdx === -1) {
    console.log(`SKIP (end not found): ${page.file}`);
    skipped++;
    continue;
  }

  const oldBlock = content.slice(startIdx, endIdx + page.oldHeaderEnd.length);
  content = content.replace(oldBlock, page.newHeader);
  fs.writeFileSync(filePath, content, "utf-8");
  console.log(`✓ Updated (complex): ${page.file}`);
  updated++;
}

console.log(`\nDone: ${updated} updated, ${skipped} skipped`);
