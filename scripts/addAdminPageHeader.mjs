/**
 * Adds AdminPageHeader import + replaces the h1 title block with <AdminPageHeader>
 * for each admin page that still uses a raw h1.
 * 
 * Each page entry: { file, title, description, backHref, backLabel, breadcrumbs }
 * 
 * The script does a surgical find-and-replace so it doesn't touch anything else.
 */
import fs from "fs";
import path from "path";

const PAGES_DIR = "/home/ubuntu/reni-cosmetics/client/src/pages/admin";

const PAGES = [
  {
    file: "AdminCustomers.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Customers</h1>`,
    newHeader: `            <AdminPageHeader title="Customers" description="Manage customer accounts and purchase history" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminDiscounts.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `        <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2"><Tag size={18} className="text-[#C9A96E]" /> Discount Codes</h1>`,
    newHeader: `        <AdminPageHeader title="Discount Codes" description="Create and manage promotional discount codes" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminFAQ.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white mb-1">FAQ Editor</h1>`,
    newHeader: `            <AdminPageHeader title="FAQ Editor" description="Manage frequently asked questions shown on the storefront" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />`,
  },
  {
    file: "AdminGiftCards.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-semibold text-foreground">Gift Cards</h1>`,
    newHeader: `            <AdminPageHeader title="Gift Cards" description="Issue and manage gift card codes" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminMemberships.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Protocol Memberships</h1>`,
    newHeader: `            <AdminPageHeader title="Protocol Memberships" description="Manage subscription membership tiers and benefits" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminMessages.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Messages</h1>`,
    newHeader: `            <AdminPageHeader title="Messages" description="Customer enquiries and support conversations" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminReturns.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-semibold text-foreground">Returns & Refunds</h1>`,
    newHeader: `            <AdminPageHeader title="Returns & Refunds" description="Process and track customer return requests" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminReviews.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Review Moderation</h1>`,
    newHeader: `            <AdminPageHeader title="Review Moderation" description="Approve, pin, and manage customer product reviews" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />`,
  },
  {
    file: "AdminSubscribers.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-bold text-white">Subscribers</h1>`,
    newHeader: `            <AdminPageHeader title="Subscribers" description="Email newsletter subscribers and list management" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminWaitlist.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-semibold text-foreground">Waitlist</h1>`,
    newHeader: `            <AdminPageHeader title="Waitlist" description="Customers waiting for out-of-stock or coming soon products" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminMedia.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `        <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2"><ImageIcon size={18} className="text-[#C9A96E]" /> Media Library</h1>`,
    newHeader: `        <AdminPageHeader title="Media Library" description="Upload and manage images and assets" backHref="/admin" backLabel="Back to Dashboard" />`,
  },
  {
    file: "AdminSecurity.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `        <h1 className="text-2xl font-bold text-white mb-1 flex items-center gap-2"><ShieldCheck size={18} className="text-[#C9A96E]" /> Security</h1>`,
    newHeader: `        <AdminPageHeader title="Security" description="Admin access logs, sessions, and security settings" backHref="/admin/settings" backLabel="Back to Settings" breadcrumbs={[{ label: "Settings", href: "/admin/settings" }]} />`,
  },
  {
    file: "AdminQA.tsx",
    oldImport: `import AdminLayout from "@/components/AdminLayout";`,
    oldHeader: `            <h1 className="text-2xl font-semibold text-foreground">Product Q&A</h1>`,
    newHeader: `            <AdminPageHeader title="Product Q&A" description="Customer questions and answers on product pages" backHref="/admin/content" backLabel="Back to Content" breadcrumbs={[{ label: "Content", href: "/admin/content" }]} />`,
  },
];

let updated = 0;
let skipped = 0;

for (const page of PAGES) {
  const filePath = path.join(PAGES_DIR, page.file);
  if (!fs.existsSync(filePath)) {
    console.log(`SKIP (not found): ${page.file}`);
    skipped++;
    continue;
  }

  let content = fs.readFileSync(filePath, "utf-8");

  // Add import if not already present
  if (!content.includes("AdminPageHeader")) {
    content = content.replace(
      page.oldImport,
      `${page.oldImport}\nimport AdminPageHeader from "@/components/AdminPageHeader";`
    );
  }

  // Replace the h1 header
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

console.log(`\nDone: ${updated} updated, ${skipped} skipped`);
