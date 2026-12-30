import { nearestPlace } from "./places";
import { isInSpain } from "./spain";

/** País de un punto: el contorno de España y, fuera, la población más cercana. */
export function countryAt(lat: number, lon: number): string | null {
  return isInSpain(lat, lon) ? "ES" : (nearestPlace(lat, lon)?.place.countryCode ?? null);
}
