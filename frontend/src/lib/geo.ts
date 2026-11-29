const EARTH_RADIUS_KM = 6371;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

export function distanceKm(
  longitudeA: number,
  latitudeA: number,
  longitudeB: number,
  latitudeB: number,
): number {
  const dLat = toRadians(latitudeB - latitudeA);
  const dLng = toRadians(longitudeB - longitudeA);
  const latA = toRadians(latitudeA);
  const latB = toRadians(latitudeB);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function nearestStoreId<T extends { id: number; longitude: number; latitude: number }>(
  stores: T[],
  longitude: number | undefined,
  latitude: number | undefined,
): number | null {
  if (stores.length === 0) return null;
  if (typeof longitude !== "number" || typeof latitude !== "number") return null;
  let nearest = stores[0];
  let nearestDistance = distanceKm(
    nearest.longitude,
    nearest.latitude,
    longitude,
    latitude,
  );
  for (let index = 1; index < stores.length; index += 1) {
    const store = stores[index];
    const distance = distanceKm(store.longitude, store.latitude, longitude, latitude);
    if (distance < nearestDistance) {
      nearest = store;
      nearestDistance = distance;
    }
  }
  return nearest.id;
}

export function isExpressDelivery(
  storeLongitude: number | undefined,
  storeLatitude: number | undefined,
  deliveryRadiusKm: number | undefined,
  receiverLongitude: number | undefined,
  receiverLatitude: number | undefined,
): boolean {
  if (
    typeof storeLongitude !== "number" ||
    typeof storeLatitude !== "number" ||
    typeof deliveryRadiusKm !== "number" ||
    typeof receiverLongitude !== "number" ||
    typeof receiverLatitude !== "number"
  ) {
    return false;
  }
  return distanceKm(storeLongitude, storeLatitude, receiverLongitude, receiverLatitude) > deliveryRadiusKm;
}
