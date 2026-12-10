/**
 * Aísla las pruebas de las variables de compilación del entorno.
 *
 * `src/lib/configuracion.ts` lee las `NEXT_PUBLIC_*` al importarse, y en el
 * agente de Azure DevOps vienen definidas (grupo `build-amigo-secreto`) con
 * los valores reales. Las pruebas suponen los valores por defecto, así que se
 * eliminan antes de cargar cada archivo de pruebas; las que necesitan un valor
 * concreto lo fijan con `vi.stubEnv`.
 */
for (const clave of Object.keys(process.env)) {
  if (clave.startsWith("NEXT_PUBLIC_")) delete process.env[clave];
}
