import { roundMoney, roundRatio } from "../value-objects/money";

/**
 * Enterprise Financial Calculation Sequence (AlMorshedy ERP V3)
 * Selling Price -> Discount -> Net Selling Price (totalRevenue) -> VAT -> Additional Taxes -> Additional Fees -> Total Before WHT -> WHT Deduction -> Net Cash Payable
 * Profit = Net Selling Price - Total Internal Cost
 */
export interface ItemFinancialInput {
  quantity: number;
  almorshedyCost: number;       // Internal Cost per unit
  customerPrice: number;        // Selling Price per unit
  discount: number;             // Discount per unit
  vatPercent: number;           // VAT % (e.g. 14%)
  additionalTax?: number;       // Additional Tax Total amount
  additionalFee?: number;       // Additional Fee Total amount
  whtRate?: number;             // Egyptian Withholding Tax Rate % (e.g. 1%, 3%)
}

export interface ItemFinancials {
  totalSellingPrice: number;    // Gross Selling Price Total
  netSellingPrice: number;      // Net Selling Price Total
  totalRevenue: number;         // Alias for netSellingPrice (Backward Compatibility)
  totalCost: number;            // Total Internal Cost
  vatAmount: number;            // VAT Amount
  additionalTax: number;        // Additional Taxes
  additionalFee: number;        // Additional Fees
  grandTotal: number;           // Invoice Total before WHT
  whtAmount: number;            // Egyptian WHT Deduction
  netCashPayable: number;       // Net cash payable by customer
  profit: number;               // Profit = Net Selling Price - Total Cost
  profitMargin: number;         // Profit Margin %
}

export function calculateItemFinancials(
  input: ItemFinancialInput
): ItemFinancials {
  const {
    quantity,
    almorshedyCost,
    customerPrice,
    discount,
    vatPercent,
    additionalTax = 0,
    additionalFee = 0,
    whtRate = 0,
  } = input;

  const totalSellingPrice = quantity * customerPrice;
  const netSellingPrice = quantity * (customerPrice - discount);
  const totalCost = quantity * almorshedyCost;
  const vatAmount = netSellingPrice * (vatPercent / 100);
  const grandTotal = netSellingPrice + vatAmount + additionalTax + additionalFee;
  const whtAmount = netSellingPrice * (whtRate / 100);
  const netCashPayable = grandTotal - whtAmount;
  const profit = netSellingPrice - totalCost;
  const profitMargin = netSellingPrice === 0 ? 0 : profit / netSellingPrice;

  return {
    totalSellingPrice: roundMoney(totalSellingPrice),
    netSellingPrice: roundMoney(netSellingPrice),
    totalRevenue: roundMoney(netSellingPrice),
    totalCost: roundMoney(totalCost),
    vatAmount: roundMoney(vatAmount),
    additionalTax: roundMoney(additionalTax),
    additionalFee: roundMoney(additionalFee),
    grandTotal: roundMoney(grandTotal),
    whtAmount: roundMoney(whtAmount),
    netCashPayable: roundMoney(netCashPayable),
    profit: roundMoney(profit),
    profitMargin: roundRatio(profitMargin),
  };
}

export function calculatePackageTotals(
  items: ItemFinancialInput[]
): ItemFinancials {
  const totals = items
    .map(calculateItemFinancials)
    .reduce<ItemFinancials>(
      (acc, item) => ({
        totalSellingPrice: acc.totalSellingPrice + item.totalSellingPrice,
        netSellingPrice: acc.netSellingPrice + item.netSellingPrice,
        totalRevenue: acc.totalRevenue + item.totalRevenue,
        totalCost: acc.totalCost + item.totalCost,
        vatAmount: acc.vatAmount + item.vatAmount,
        additionalTax: acc.additionalTax + item.additionalTax,
        additionalFee: acc.additionalFee + item.additionalFee,
        grandTotal: acc.grandTotal + item.grandTotal,
        whtAmount: acc.whtAmount + item.whtAmount,
        netCashPayable: acc.netCashPayable + item.netCashPayable,
        profit: acc.profit + item.profit,
        profitMargin: 0,
      }),
      {
        totalSellingPrice: 0,
        netSellingPrice: 0,
        totalRevenue: 0,
        totalCost: 0,
        vatAmount: 0,
        additionalTax: 0,
        additionalFee: 0,
        grandTotal: 0,
        whtAmount: 0,
        netCashPayable: 0,
        profit: 0,
        profitMargin: 0,
      }
    );

  return {
    ...totals,
    totalSellingPrice: roundMoney(totals.totalSellingPrice),
    netSellingPrice: roundMoney(totals.netSellingPrice),
    totalRevenue: roundMoney(totals.netSellingPrice),
    totalCost: roundMoney(totals.totalCost),
    vatAmount: roundMoney(totals.vatAmount),
    additionalTax: roundMoney(totals.additionalTax),
    additionalFee: roundMoney(totals.additionalFee),
    grandTotal: roundMoney(totals.grandTotal),
    whtAmount: roundMoney(totals.whtAmount),
    netCashPayable: roundMoney(totals.netCashPayable),
    profit: roundMoney(totals.profit),
    profitMargin:
      totals.netSellingPrice === 0
        ? 0
        : roundRatio(totals.profit / totals.netSellingPrice),
  };
}

export interface CampaignAssetFinancials extends ItemFinancials {
  monthlyRevenue: number;
  annualRevenue: number;
}

export function calculateCampaignAssetFinancials(
  input: ItemFinancialInput,
  durationMonths: number
): CampaignAssetFinancials {
  const base = calculateItemFinancials(input);
  const monthlyRevenue =
    durationMonths > 0 ? base.netSellingPrice / durationMonths : base.netSellingPrice;

  return {
    ...base,
    monthlyRevenue: roundMoney(monthlyRevenue),
    annualRevenue: roundMoney(monthlyRevenue * 12),
  };
}

export interface BranchAllocation {
  branchId: string;
  quantity: number;
}

export interface BranchDistributionResult {
  totalQuantity: number;
  allocatedQuantity: number;
  remainingQuantity: number;
  isOverAllocated: boolean;
  isValidDistributable: boolean;
}

export function validateBranchDistribution(
  totalQuantity: number,
  allocations: BranchAllocation[],
  allocationType: "exclusive" | "consumable" | "distributable" = "distributable"
): BranchDistributionResult {
  const allocatedQuantity = allocations.reduce(
    (sum, allocation) => sum + allocation.quantity,
    0
  );
  const remainingQuantity = roundMoney(totalQuantity - allocatedQuantity);
  const isOverAllocated = remainingQuantity < 0;
  
  const isValidDistributable =
    allocationType === "distributable"
      ? allocatedQuantity <= totalQuantity
      : !isOverAllocated;

  return {
    totalQuantity,
    allocatedQuantity: roundMoney(allocatedQuantity),
    remainingQuantity,
    isOverAllocated,
    isValidDistributable,
  };
}
