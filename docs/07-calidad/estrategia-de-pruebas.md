# Estrategia de pruebas

## Qué se prueba y cómo

| Nivel | Qué cubre | Herramienta | Dónde |
|---|---|---|---|
| Reglas | Nivel, tanteo, plazos, turnos, competiciones | Vitest | `src/lib/domain/**/__tests__` |
| Casos de uso | Servicios completos sobre memoria | Vitest | `src/lib/service/__tests__` |
| Base de datos | Migraciones y SQL de verdad | PGlite | `src/lib/store/__tests__` |
| Lo que se enseña | Textos, listas y orden | Vitest | `src/lib/view/__tests__` |
| Piezas | Marcado y accesibilidad básica | Vitest | `src/components/**/__tests__`, `src/app/**/__tests__` |
| Recorridos | De punta a punta en un navegador, con tamaño de móvil | Playwright | `e2e` |
| Lo demás | Lo que no cubren los recorridos | **A mano**, en la muestra | [Plan de pruebas](plan-de-pruebas.md) |

La mayor parte del esfuerzo está en las reglas: es donde un error mueve un nivel o deja a alguien sin plaza.

## Estado a 2 de enero de 2027

| Medida | Valor | Mínimo exigido |
|---|---|---|
| Pruebas | 883 en 123 archivos, todas pasan | — |
| Recorridos | 10, todos pasan | Todos |
| Sentencias | 95,9 % | 80 % |
| Líneas | 97,5 % | 80 % |
| Funciones | 94,9 % | 80 % |
| Ramas | 89,4 % | 75 % |

La cobertura se mide **solo en la lógica** (`domain`, `service`, `store`, `view`, `auth` y utilidades). No incluye pantallas
ni acciones de servidor. La lista exacta está en `vitest.config.mts`.

## Órdenes

```bash
npm test
```

```bash
npm run test:watch
```

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm run build
```

```bash
npm run e2e
```

`npm run e2e` necesita la app compilada. La arranca con datos inventados en el puerto 3211. La primera vez hay que instalar el
navegador con `npx playwright install chromium`.

## Recorridos automáticos

`e2e/recorridos.spec.ts`:

| Recorrido | Qué comprueba |
|---|---|
| Alta | Una persona la pide, una gestora la aprueba y entra con su nivel |
| Buscar compañeros | Se propone un partido, se guardan tres plazas y una persona invitada acepta |
| Pareja | Entra quien se une y la otra persona recibe su plaza |
| Pista | Quien reserva apunta el número y lo ven los demás |
| Resultado | Se apunta, la otra pareja confirma y cambia el nivel |
| Condiciones | El organizador las cambia y nadie pierde su plaza. La vista previa del enlace no lleva nombres |
| Posiciones | Un jugador cambia las parejas y los demás lo ven |
| Repetir | Obliga a elegir día, invita solo a quien se marca y no arrastra la pista |
| Última plaza | Quien llega tarde se entera y puede esperar |
| Invitación | Se conserva hasta tener acceso, y un partido privado no enseña nada fuera |

## Integración continua

`.github/workflows/ci.yml` pasa lint, compilación, tipos, pruebas y recorridos en cada petición de cambio hacia `main`, en
`main` y en las ramas `feat/**`. Si falla un recorrido, guarda sus capturas 7 días en el trabajo, como `recorridos`.

## Cómo escribir una prueba

- Primero la prueba, y se comprueba que falla.
- El nombre dice qué pasa, en español: «quien se va pierde la pista a su nombre».
- La hora se pasa como dato. No se espera ni se usa el reloj.
- Un fallo encontrado se reproduce con una prueba antes de arreglarlo.
- Los datos son inventados. Los correos, `@example.com`.

## Qué falta

1. Recorridos automáticos de la baja, la lista de espera y las competiciones.
2. La entrada con Google: los recorridos usan los perfiles de la demostración.
3. Otros navegadores: hoy solo Chromium.
4. Comprobación automática de accesibilidad.
5. Comparación automática de capturas.
