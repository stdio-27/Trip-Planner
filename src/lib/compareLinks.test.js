import { describe, expect, it } from "vitest";
import {
  trainCompareLinks, flightCompareLinks, busCompareLinks,
  cabCompareLinks, stayCompareLinks, journeyCompareLinks,
} from "./compareLinks.js";

describe("public compare link builders", () => {
  const cases = [
    ["train", trainCompareLinks, ["IRCTC"]],
    ["flight", flightCompareLinks, ["Google Flights", "Skyscanner"]],
    ["bus", busCompareLinks, ["redBus"]],
    ["cab", cabCompareLinks, ["Uber"]],
    ["stay", stayCompareLinks, ["Booking.com", "Hotels.com"]],
  ];
  it.each(cases)("%s uses fixed HTTPS search pages without tracking", (mode, build, labels) => {
    const expected = build();
    expect(expected.map((link) => link.label)).toEqual(labels);
    // Both raw and URL-encoded names must be ignored by generic search links.
    // No undocumented query format is introduced just to support prefill.
    const place = "São Paulo & नई दिल्ली / ?q=bad#<script>";
    for (const name of [place, encodeURIComponent(place)]) {
      expect(build({ from: name, to: name, destination: name })).toEqual(expected);
    }
    for (const { href } of expected) {
      const url = new URL(href);
      expect(url.protocol).toBe("https:");
      expect(url.search + url.hash + url.username + url.password).toBe("");
    }
    expect(journeyCompareLinks(mode)).toEqual(expected);
    expected[0].href = "changed";
    expect(build()[0].href).not.toBe("changed");
  });
  it("does not invent links for an unknown mode", () => {
    expect(journeyCompareLinks("unknown")).toEqual([]);
  });
});
