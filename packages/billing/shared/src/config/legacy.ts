import { BillingModel, BillingType, RecurringInterval } from "../types";

/**
 * Ids the starter's catalog sold (Premium and Enterprise). Hidden: never
 * offered again, but a purchase made under one still resolves to Premium,
 * so nobody who paid loses Cloud AI when the catalog changes.
 */
const RETIRED_ONE_TIME = [
  "price_1SnNokF6GIkBZmgVxQiOXZwS",
  "price_1TUNa4F6GIkBZmgVwr2FWbeV",
  "core_premium_one_time_flat",
];

const RETIRED_RECURRING = [
  "price_1TTPEkF6GIkBZmgVHZlDmRLg",
  "price_1TTPF1F6GIkBZmgVEiWETNNg",
  "price_1SnNneF6GIkBZmgVdX4GP7O8",
  "price_1SnNoVF6GIkBZmgViiuMqIv0",
  "price_1TUNPLF6GIkBZmgVtDvCs2yM",
  "price_1TTPRpF6GIkBZmgV6lG07SVD",
  "price_1TUNOMF6GIkBZmgVmzTCvhRl",
  "price_1TTPShF6GIkBZmgVivP4R7kH",
  "price_1TUNL1F6GIkBZmgVNvs8b932",
  "price_1TTPTSF6GIkBZmgVIv8rk8pO",
  "price_1TUNNDF6GIkBZmgVdceUjj9h",
  "price_1TTPUWF6GIkBZmgVS9Hcmt2M",
  "price_1TUNREF6GIkBZmgVAdvTSQFW",
  "price_1TUNUuF6GIkBZmgVkctT17gb",
  "price_1TUNVbF6GIkBZmgVWfB13mOf",
  "price_1TUNWKF6GIkBZmgVuWfsC5vV",
];

export const RETIRED_PREMIUM_VARIANTS = [
  ...RETIRED_ONE_TIME.map((id) => ({
    id,
    cost: 0,
    type: BillingType.FLAT,
    model: BillingModel.ONE_TIME,
    hidden: true,
  })),
  ...RETIRED_RECURRING.map((id) => ({
    id,
    cost: 0,
    type: BillingType.FLAT,
    model: BillingModel.RECURRING,
    interval: RecurringInterval.MONTH,
    hidden: true,
  })),
];
