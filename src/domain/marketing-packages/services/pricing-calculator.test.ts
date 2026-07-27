import { describe, expect, it } from "vitest";
import {
  calculateCampaignAssetFinancials,
  calculateItemFinancials,
  calculatePackageTotals,
  validateBranchDistribution,
} from "./pricing-calculator";

describe("calculateItemFinancials", () => {
  it("computes cost, revenue, VAT, profit and margin for a single item", () => {
    const result = calculateItemFinancials({
      quantity: 10,
      almorshedyCost: 100,
      customerPrice: 150,
      discount: 10,
      vatPercent: 15,
    });

    expect(result.totalCost).toBe(1000);
    expect(result.totalRevenue).toBe(1400);
    expect(result.vatAmount).toBe(210);
    expect(result.grandTotal).toBe(1610);
    expect(result.profit).toBe(400);
    expect(result.profitMargin).toBeCloseTo(0.2857, 4);
  });

  it("returns zero margin when revenue is zero instead of dividing by zero", () => {
    const result = calculateItemFinancials({
      quantity: 0,
      almorshedyCost: 100,
      customerPrice: 150,
      discount: 0,
      vatPercent: 15,
    });

    expect(result.totalRevenue).toBe(0);
    expect(result.profitMargin).toBe(0);
  });

  it("recalculates automatically when quantity changes (spec: Shopping Bags 4t -> 8t)", () => {
    const base = { almorshedyCost: 8000, customerPrice: 12000, discount: 0, vatPercent: 15 };

    const fourTons = calculateItemFinancials({ ...base, quantity: 4 });
    const eightTons = calculateItemFinancials({ ...base, quantity: 8 });

    expect(fourTons.totalRevenue).toBe(48000);
    expect(eightTons.totalRevenue).toBe(96000);
    expect(eightTons.totalRevenue).toBe(fourTons.totalRevenue * 2);
  });
});

describe("calculateCampaignAssetFinancials", () => {
  it("spreads revenue across the duration in months and annualizes it", () => {
    const result = calculateCampaignAssetFinancials(
      { quantity: 10, almorshedyCost: 100, customerPrice: 150, discount: 10, vatPercent: 15 },
      6
    );

    // total revenue 1400 over 6 months
    expect(result.totalRevenue).toBe(1400);
    expect(result.monthlyRevenue).toBeCloseTo(233.33, 2);
    expect(result.annualRevenue).toBeCloseTo(2800, 2);
  });

  it("treats a zero/one-off duration as full revenue per month", () => {
    const result = calculateCampaignAssetFinancials(
      { quantity: 5, almorshedyCost: 200, customerPrice: 300, discount: 0, vatPercent: 15 },
      0
    );

    expect(result.totalRevenue).toBe(1500);
    expect(result.monthlyRevenue).toBe(1500);
    expect(result.annualRevenue).toBe(18000);
  });
});

describe("calculatePackageTotals", () => {
  it("aggregates cost/revenue/profit across every item in the package", () => {
    const totals = calculatePackageTotals([
      { quantity: 10, almorshedyCost: 100, customerPrice: 150, discount: 10, vatPercent: 15 },
      { quantity: 5, almorshedyCost: 200, customerPrice: 300, discount: 0, vatPercent: 15 },
    ]);

    // item 1: cost 1000, revenue 1400 | item 2: cost 1000, revenue 1500
    expect(totals.totalCost).toBe(2000);
    expect(totals.totalRevenue).toBe(2900);
    expect(totals.profit).toBe(900);
    expect(totals.profitMargin).toBeCloseTo(900 / 2900, 4);
  });

  it("returns all zeros for an empty package", () => {
    const totals = calculatePackageTotals([]);
    expect(totals.totalCost).toBe(0);
    expect(totals.totalRevenue).toBe(0);
    expect(totals.netSellingPrice).toBe(0);
    expect(totals.vatAmount).toBe(0);
    expect(totals.grandTotal).toBe(0);
    expect(totals.profit).toBe(0);
    expect(totals.profitMargin).toBe(0);
  });
});

describe("validateBranchDistribution — spec worked examples", () => {
  it("Shopping Bags: 4 tons split 1/1/2 across branches leaves nothing remaining", () => {
    const result = validateBranchDistribution(4, [
      { branchId: "A", quantity: 1 },
      { branchId: "B", quantity: 1 },
      { branchId: "C", quantity: 2 },
    ]);

    expect(result.allocatedQuantity).toBe(4);
    expect(result.remainingQuantity).toBe(0);
    expect(result.isOverAllocated).toBe(false);
  });

  it("Cashier Receipts: 200,000 split 50k/70k/80k leaves nothing remaining", () => {
    const result = validateBranchDistribution(200_000, [
      { branchId: "A", quantity: 50_000 },
      { branchId: "B", quantity: 70_000 },
      { branchId: "C", quantity: 80_000 },
    ]);

    expect(result.allocatedQuantity).toBe(200_000);
    expect(result.remainingQuantity).toBe(0);
  });

  it("Shopping Carts: 60 units split 20/20/20 leaves nothing remaining", () => {
    const result = validateBranchDistribution(60, [
      { branchId: "A", quantity: 20 },
      { branchId: "B", quantity: 20 },
      { branchId: "C", quantity: 20 },
    ]);

    expect(result.remainingQuantity).toBe(0);
  });

  it("flags over-allocation when branch quantities exceed the item total", () => {
    const result = validateBranchDistribution(60, [
      { branchId: "A", quantity: 40 },
      { branchId: "B", quantity: 30 },
    ]);

    expect(result.allocatedQuantity).toBe(70);
    expect(result.remainingQuantity).toBe(-10);
    expect(result.isOverAllocated).toBe(true);
  });

  it("reports partial remaining quantity when under-allocated", () => {
    const result = validateBranchDistribution(200_000, [
      { branchId: "A", quantity: 50_000 },
    ]);

    expect(result.remainingQuantity).toBe(150_000);
    expect(result.isOverAllocated).toBe(false);
  });
});
