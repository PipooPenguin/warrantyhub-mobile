import { formatDate } from "@/lib/warrantyStatus";

it("formats ISO dates as dd/mm/yyyy", () => {
  expect(formatDate("2027-01-14")).toBe("14/01/2027");
});
