import { ID_DIGITS } from "../sampleData.ts";

export const customerId = (number: number) => `cus_${String(number).padStart(ID_DIGITS, "0")}`;
