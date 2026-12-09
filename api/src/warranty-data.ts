import { readFileSync } from "node:fs";

export const TOKEN_PATTERN = /^[a-f0-9]{32}$/i;

export type Product = { productName: string; coverageDetails: string };
export type Warranty = {
  warrantyNumber: string;
  sku: string;
  status: "Active" | "Expired" | "Pending" | "Voided";
  activationDate: string;
  expirationDate: string;
};

export interface WarrantyDataSource {
  findWarranty(token: string): Promise<Warranty | null>;
  findProduct(sku: string): Promise<Product | null>;
}

export function createMockDataSource(): WarrantyDataSource {
  const fixtures: {
    products: (Product & { sku: string })[];
    warranties: (Warranty & { lookupToken: string })[];
  } = JSON.parse(readFileSync(new URL("../data/warranties.json", import.meta.url), "utf8"));
  const products = new Map(fixtures.products.map((product) => [product.sku, product]));
  const warranties = new Map<string, Warranty>();

  for (const warranty of fixtures.warranties) {
    const token = warranty.lookupToken.toLowerCase();
    if (!TOKEN_PATTERN.test(token) || warranties.has(token) || !products.has(warranty.sku)) {
      throw new Error("Invalid warranty seed data");
    }
    warranties.set(token, warranty);
  }

  return {
    async findWarranty(token) {
      return warranties.get(token) ?? null;
    },
    async findProduct(sku) {
      return products.get(sku) ?? null;
    },
  };
}
