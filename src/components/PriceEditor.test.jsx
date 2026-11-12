// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PriceEditor } from "./PriceEditor.jsx";
import { ComparePrices } from "./ComparePrices.jsx";
import { stayCompareLinks } from "../lib/compareLinks.js";
import { aiPrice, resetPrice } from "../../shared/prices.js";
afterEach(cleanup);
function Example() {
  const baseline = aiPrice(100);
  const [price, setPrice] = useState(baseline);
  return <><PriceEditor label="Test stay" price={price} currency="INR" onChange={(value) => setPrice(value ?? resetPrice(baseline))} />
    <output data-testid="price">{JSON.stringify(price)}</output>
    <ComparePrices label="Test stay" links={stayCompareLinks()} /></>;
}
const price = () => JSON.parse(screen.getByTestId("price").textContent);
it("enters a traveler price with timestamp, clears to AI, accepts zero, and resets the retained estimate", () => {
  render(<Example />);
  const input = screen.getByRole("spinbutton", { name: /Price you found/ });
  const reset = screen.getByRole("button", { name: "Reset price for Test stay" });
  expect(input.value).toBe("");
  expect(reset.disabled).toBe(true);
  fireEvent.change(input, { target: { value: "120.50" } });
  expect(price()).toMatchObject({ amount: 120.5, source: "user-verified" });
  expect(Number.isNaN(Date.parse(price().verifiedAt))).toBe(false);
  expect(screen.getByText("Verified by you")).toBeTruthy();
  fireEvent.change(input, { target: { value: "" } });
  expect(price()).toEqual(aiPrice(100));
  fireEvent.change(input, { target: { value: "0" } });
  expect(price().amount).toBe(0);
  expect(price().source).toBe("user-verified");
  fireEvent.click(reset);
  expect(price()).toEqual(aiPrice(100));
  expect(screen.getByText("AI estimate")).toBeTruthy();
});
it("rejects negative and excessive prices without replacing the last valid amount", () => {
  render(<Example />);
  const input = screen.getByRole("spinbutton");
  fireEvent.change(input, { target: { value: "80" } });
  for (const value of ["-1", "1000000001"]) {
    fireEvent.change(input, { target: { value } });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toMatch(/Enter a price/);
    expect(price().amount).toBe(80);
  }
  fireEvent.click(screen.getByRole("button"));
  expect(input.getAttribute("aria-invalid")).toBe("false");
  expect(price()).toEqual(aiPrice(100));
});
it("compare links open isolated tabs and the editor has no automated axe violations", async () => {
  render(<Example />);
  for (const link of screen.getAllByRole("link")) {
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener noreferrer nofollow");
  }
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "42" } });
  const { default: axe } = await import("axe-core");
  const result = await axe.run(document.body, { rules: { "region": { enabled: false }, "color-contrast": { enabled: false } } });
  expect(result.violations.map((item) => item.id)).toEqual([]);
});
