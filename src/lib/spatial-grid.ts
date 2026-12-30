import { haversineKm } from "./geo";

const KM_PER_DEGREE = 111.19;

export type LatLon = { lat: number; lon: number };

/**
 * Cuadrícula sobre la esfera para buscar vecinos sin comparar todos los puntos
 * entre sí. Cada fila de latitud tiene sus propias columnas, para que una celda
 * mida al menos `cellKm` también cerca de los polos, y las columnas dan la
 * vuelta en el meridiano 180.
 */
export class SpatialGrid<T> {
  private readonly cells = new Map<number, Map<number, { item: T; at: LatLon }[]>>();
  private readonly rowDegrees: number;
  private readonly lastRow: number;

  constructor(items: Iterable<T>, private readonly position: (item: T) => LatLon, private readonly cellKm: number) {
    this.rowDegrees = (cellKm * 1.001) / KM_PER_DEGREE;
    this.lastRow = Math.floor(180 / this.rowDegrees);
    for (const item of items) this.add(item);
  }

  private add(item: T): void {
    const at = this.position(item);
    const row = this.row(at.lat);
    const column = this.column(at.lon, this.columns(row));
    let cells = this.cells.get(row);
    if (!cells) this.cells.set(row, (cells = new Map()));
    const cell = cells.get(column);
    if (cell) cell.push({ item, at });
    else cells.set(column, [{ item, at }]);
  }

  private row(lat: number): number {
    return Math.floor((lat + 90) / this.rowDegrees);
  }

  /** Columnas de una fila, según la latitud más alta que tocan ella y sus vecinas. */
  private columns(row: number): number {
    const south = (row - 1) * this.rowDegrees - 90;
    const north = (row + 2) * this.rowDegrees - 90;
    const highest = Math.min(90, Math.max(Math.abs(south), Math.abs(north)));
    const width = this.rowDegrees / Math.max(1e-9, Math.cos((highest * Math.PI) / 180));
    return Math.max(1, Math.floor(360 / width));
  }

  private column(lon: number, columns: number): number {
    return Math.min(columns - 1, Math.floor((((lon + 540) % 360) / 360) * columns));
  }

  /** Elementos a `radiusKm` o menos. El radio no puede superar `cellKm`. */
  within(center: LatLon, radiusKm: number): { item: T; distanceKm: number }[] {
    if (radiusKm > this.cellKm) throw new Error("El radio es mayor que la celda");
    const found: { item: T; distanceKm: number }[] = [];
    const row = this.row(center.lat);
    for (let r = Math.max(0, row - 1); r <= Math.min(this.lastRow, row + 1); r++) {
      const cells = this.cells.get(r);
      if (!cells) continue;
      const columns = this.columns(r);
      const column = this.column(center.lon, columns);
      const around = new Set([column, (column + 1) % columns, (column - 1 + columns) % columns]);
      for (const c of around) {
        for (const { item, at } of cells.get(c) ?? []) {
          const distanceKm = haversineKm(center, at);
          if (distanceKm <= radiusKm) found.push({ item, distanceKm });
        }
      }
    }
    return found;
  }
}
