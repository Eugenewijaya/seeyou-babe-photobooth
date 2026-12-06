import { describe, expect, it } from "vitest";
import {
  calculateHaversineKm,
  estimateFlightDuration,
  estimateTravelDuration,
  findCityByName,
  findNearestCity,
  formatDistanceKm,
  recommendVehicleForDistance,
  roundCoordinateForPrivacy,
} from "@/lib/geo";

describe("Geo, Privacy Rounding, Haversine Distance & Cute Travel Vehicles", () => {
  it("rounds GPS coordinates to 2 decimal places for city-level home privacy", () => {
    expect(roundCoordinateForPrivacy(-6.2087634)).toBe(-6.21);
    expect(roundCoordinateForPrivacy(106.845599)).toBe(106.85);
  });

  it("calculates accurate Haversine km distances between LDR cities", () => {
    const jkt = findCityByName("Jakarta")!;
    const tyo = findCityByName("Tokyo")!;
    const lon = findCityByName("London")!;

    const jktToTyo = calculateHaversineKm(jkt, tyo);
    expect(jktToTyo).toBeGreaterThan(5700);
    expect(jktToTyo).toBeLessThan(5850);

    const jktToLon = calculateHaversineKm(jkt, lon);
    expect(jktToLon).toBeGreaterThan(11600);
    expect(jktToLon).toBeLessThan(11850);

    expect(calculateHaversineKm(jkt, jkt)).toBe(0);
  });

  it("finds the nearest city from rounded GPS coordinates and formats flight info", () => {
    const nearBandung = findNearestCity(-6.92, 107.62);
    expect(nearBandung.city.name).toBe("Bandung");
    expect(formatDistanceKm(5786)).toBe("5,786 KM");
    expect(estimateFlightDuration(5786)).toContain("flight");
  });

  it("recommends scooter (<80km), car (80-750km), or plane (>750km) and computes vehicle ETA", () => {
    expect(recommendVehicleForDistance(44)).toBe("scooter");
    expect(recommendVehicleForDistance(118)).toBe("car");
    expect(recommendVehicleForDistance(5784)).toBe("plane");

    expect(estimateTravelDuration(44, "scooter")).toContain("motoran");
    expect(estimateTravelDuration(118, "car")).toContain("roadtrip");
    expect(estimateTravelDuration(5784, "plane")).toContain("flight");
  });
});
