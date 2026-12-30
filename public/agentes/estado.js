// Lo que comparten la página y la acción del sitio. Sin DOM: la acción también se carga sin página.
export const state = {
  /**
   * Ubicación exacta compartida, [lon, lat]. No sale del navegador.
   * @type {[number, number] | null}
   */
  location: null,
  /**
   * La página lo asigna para mostrar lo que consulta el asistente.
   * @type {((result: any) => void) | null}
   */
  onResult: null,
};
