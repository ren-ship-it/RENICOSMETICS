import { chromium } from "@playwright/test";

const baseUrl = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const expectedCoreImage = "reni-neurovectrix-core-airless-pump_ac5536bb.webp";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const consoleErrors = [];
await page.addInitScript(() => localStorage.removeItem("reni_cart_v1"));
page.on("console", message => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", error => consoleErrors.push(error.message));

try {
  await page.goto(`${baseUrl}/products/neurovectrix-core?smoke=cart-related`, { waitUntil: "domcontentloaded" });
  const visibleCoreImage = page.locator('img[alt="NEUROVÉCTRIX™ Core"]:visible').first();
  await visibleCoreImage.waitFor({ state: "visible", timeout: 12_000 });

  const productImage = await visibleCoreImage.getAttribute("src");
  if (!productImage?.includes(expectedCoreImage)) {
    throw new Error(`Product page did not use the restored Core image: ${productImage}`);
  }

  const accordionHeading = page.getByText("Full ingredient list", { exact: true });
  await accordionHeading.click();
  await page.getByText("You May Also Like", { exact: true }).waitFor({ state: "visible", timeout: 8_000 });

  const order = await page.evaluate(() => {
    const accordion = document.getElementById("full-inci");
    const related = document.getElementById("related-products-heading");
    return Boolean(accordion && related && (accordion.compareDocumentPosition(related) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  if (!order) throw new Error("Related products were not positioned after the accordions.");

  const addButton = page.getByRole("button", { name: /add to cart/i }).first();
  await addButton.click();
  await page.locator("#cart-drawer").waitFor({ state: "visible", timeout: 8_000 });
  await page.getByText("Australian free-shipping eligibility", { exact: true }).waitFor({ state: "visible", timeout: 5_000 });
  await page.getByText("Eligible for free Australian shipping. International rates apply.", { exact: true }).waitFor({ state: "visible", timeout: 5_000 });
  const shippingStatus = page.locator('[data-shipping-unlocked="true"]');
  if (!(await shippingStatus.evaluate(element => element.classList.contains("reni-shipping-unlock")))) {
    throw new Error("Shipping unlock celebration did not run when the first product was added.");
  }

  const increaseQuantity = page.getByRole("button", { name: "Increase quantity of NEUROVÉCTRIX™ Core" });
  const decreaseQuantity = page.getByRole("button", { name: "Decrease quantity of NEUROVÉCTRIX™ Core" });
  const removeItem = page.getByRole("button", { name: "Remove NEUROVÉCTRIX™ Core from cart" });
  await increaseQuantity.click();
  await page.getByLabel("Quantity: 2").waitFor({ state: "visible", timeout: 3_000 });
  await decreaseQuantity.click();
  await page.getByLabel("Quantity: 1").waitFor({ state: "visible", timeout: 3_000 });
  if (!(await decreaseQuantity.isDisabled())) {
    throw new Error("Decrease quantity was not disabled at one item.");
  }
  await removeItem.click();
  await page.getByText("Your cart is empty", { exact: true }).waitFor({ state: "visible", timeout: 3_000 });

  await page.goto(`${baseUrl}/?smoke=restored-image`, { waitUntil: "domcontentloaded" });
  const visibleHomeCoreImage = page.locator('img[alt="NEUROVÉCTRIX™ Core"]:visible').first();
  await visibleHomeCoreImage.waitFor({ state: "visible", timeout: 12_000 });
  const homeProductImage = await visibleHomeCoreImage.getAttribute("src");
  if (!homeProductImage?.includes(expectedCoreImage)) {
    throw new Error(`Homepage product grid did not use the restored Core image: ${homeProductImage}`);
  }

  // Let page-level background queries settle before closing the browser. Closing
  // immediately can cancel a harmless request and create a false console error.
  await page.waitForTimeout(1_200);

  if (consoleErrors.length > 0) {
    throw new Error(`Console or page errors: ${consoleErrors.join(" | ")}`);
  }

  console.log(JSON.stringify({
    status: "passed",
    productImage,
    homeProductImage,
    cartDrawer: "opened",
    shippingStatus: "celebrated at eligibility",
    quantityControls: "increase and decrease verified",
    removeControl: "verified",
    relatedProducts: "after accordions",
  }, null, 2));
} finally {
  await browser.close();
}
