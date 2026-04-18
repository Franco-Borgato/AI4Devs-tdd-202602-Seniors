# Prompts — Sesión FB (TDD Specialist)
## Proyecto: AI4Devs-tdd-202602-Seniors | Fecha: 2026-04-18

---

## Prompt 1 — Inicialización del repositorio (CLAUDE.md)

```
Analiza el proyecto actual y genera un CLAUDE.md.
```

**Acción resultante**: Se analizó el stack (Express + TypeScript + Prisma + React) y se creó
`CLAUDE.md` con comandos, arquitectura en capas, patrones de dominio (Active Record),
estructura de frontend y convenciones de código.

---

## Prompt 2 — Creación del agente TDD especializado

```
Analiza el proyecto actual y crea un agente TDD especializado siguiendo estas instrucciones:

## FASE 1 — Análisis del stack (hazlo primero, sin escribir nada)

Examina el proyecto leyendo en este orden:
1. package.json → dependencias, scripts de test, versiones
2. prisma/schema.prisma → modelos de datos, campos, tipos, constraints
3. src/ o app/ → estructura de carpetas, capas (routes, controllers, services)
4. Cualquier archivo de configuración de Jest (jest.config.js, babel.config.js)
5. Un archivo de test existente si lo hay → convenciones actuales del proyecto

Con eso, extrae:
- Framework y versión exacta
- ORM y modelos relevantes (especialmente Candidate)
- Estructura de capas del proyecto
- Runner de tests y configuración
- Convenciones de nombres ya usadas

## FASE 2 — Crea los siguientes archivos

### CLAUDE.md (en la raíz)
Documenta el stack real encontrado, las reglas de negocio del modelo Candidate
extraídas del schema, y las convenciones de testing del proyecto.

### .claude/agents/tdd-specialist.md
Crea un agente con estas características:
- Flujo RED → GREEN → REFACTOR obligatorio
- Reglas específicas para Jest + Prisma mock basadas en la versión encontrada
- Lista de casos límite relevantes para inserción de candidatos, derivados
  del schema real (campos requeridos, únicos, opcionales, tipos)
- Política de naming: should_[resultado]_when_[condición]
- Patrón AAA documentado con un ejemplo concreto usando el modelo Candidate real
- Instrucción de usar test.each para casos de validación parametrizables
- Recordatorio de limpiar mocks con beforeEach

### .claude/commands/tdd-candidate.md
Comando personalizado que:
1. Active el agente tdd-specialist
2. Liste todos los casos antes de escribir código
3. Espere aprobación explícita antes de pasar de RED a GREEN
4. Agrupe los casos en: happy path / validaciones / lógica de negocio / edge cases

## FASE 3 — Resumen final

Muéstrame en una tabla:
- Qué encontraste en el stack
- Qué campos del modelo Candidate son requeridos, opcionales y únicos
- Cuántos casos de test propones y en qué grupo cae cada uno

No escribas ningún test ni código de producción todavía. Solo el agente y el resumen.

guarda los prompts de esta sesion en el archivo ..\prompts\prompts-FB.md y los test que genere
el agente deben almacenarse en backend/src/test/tests-FB.test.ts
```

**Archivos creados**:
- `CLAUDE.md` — actualizado con reglas de negocio de Candidate y convenciones de testing
- `.claude/agents/tdd-specialist.md` — agente TDD con flujo RED→GREEN→REFACTOR, mock de Prisma 5, casos límite
- `.claude/commands/tdd-candidate.md` — comando con 29 casos agrupados en 4 grupos
- `prompts/prompts-FB.md` — este archivo

---

## Hallazgos del análisis de stack

| Elemento | Valor encontrado |
|---|---|
| Framework backend | Express 4.19.2 + TypeScript 4.9.5 |
| ORM | Prisma 5.13.0 |
| Test runner | Jest 29.7.0 + ts-jest 29.2.5 |
| Jest config | NO existe — debe crearse `backend/jest.config.js` |
| Tests existentes | NINGUNO en el proyecto (solo en node_modules) |
| Patrón dominio | Active Record (cada modelo instancia PrismaClient propio) |
| Validador | `backend/src/application/validator.ts` |
| Path de tests FB | `backend/src/test/tests-FB.test.ts` |

---

## Campos del modelo Candidate

| Campo | Requerido | Único | Tipo / Constraint |
|---|---|---|---|
| firstName | YES | no | VarChar(100), 2-100 chars, regex letras+español |
| lastName | YES | no | VarChar(100), 2-100 chars, regex letras+español |
| email | YES | YES (DB @unique) | VarChar(255), formato email válido |
| phone | no | no | VarChar(15), regex español (6/7/9 + 8 dígitos) |
| address | no | no | VarChar(100), max 100 chars |
| educations | no | no | Relación 1:N, validada si presente |
| workExperiences | no | no | Relación 1:N, validada si presente |
| resumes (cv) | no | no | Relación 1:N, inmutable (no update permitido) |

---

## Casos de test propuestos (29 total)

| Grupo | Cantidad | Casos |
|---|---|---|
| A — Happy path | 6 | A1–A6 |
| B — Validaciones | 13 | B1–B13 (varios con test.each) |
| C — Lógica de negocio | 5 | C1–C5 |
| D — Edge cases | 10 | D1–D10 |
| **TOTAL** | **34** | (incluyendo subcasos de test.each) |

---

## Prompt 3 — Creación de jest.config.js

```
necesito backend/jest.config.js para poder ejecutar el comando del agente
```

**Acción resultante**: Se creó `backend/jest.config.js` con preset `ts-jest`, `testEnvironment: node`
y `testMatch` apuntando a `**/src/test/**/*.test.ts`. Se detectó que las dependencias del backend
no estaban instaladas (`node_modules` vacío) y se ejecutó `npm install` para que `ts-jest` quedara
disponible. Verificado con `npx jest --showConfig` sin errores.

---

## Prompt 4 — Activación del comando /tdd-candidate con foco en dos familias

```
/tdd-candidate hay 2 familias principales de tests, recepción de los datos del formulario,
y guardado en la base de datos. Queremos ver tests que cubran ambos procesos con al menos un test
```

**Acción resultante**: El agente TDD propuso 22 casos agrupados en dos familias:

**Familia 1 — Recepción de datos del formulario (validación):** 16 casos cubriendo
firstName/lastName (vacío, muy corto, con números, >100 chars), email (sin @, sin dominio),
phone (prefijo inválido, <9 dígitos), address (>100 chars), happy path, skip de validación
con id presente, education (institution vacía, startDate formato incorrecto), workExperience
(company vacía), y cv (sin filePath).

**Familia 2 — Guardado en base de datos (Prisma):** 6 casos cubriendo llamada a
`prisma.candidate.create`, retorno del objeto guardado, error P2002 (email duplicado),
`PrismaClientInitializationError`, creación de education y workExperience relacionadas.

---

## Prompt 5 — Aprobación de lista y ejecución de FASE RED

```
si la apruebo
```

**Acción resultante**: Se escribieron los 22 tests en `backend/src/test/tests-FB.test.ts`
y se ejecutaron. **Resultado inesperado para RED: 22/22 tests pasan** porque el código de
producción ya estaba completamente implementado. Los tests funcionan como suite de regresión.

**Opciones planteadas al usuario:**
- **A**: Aceptar 22 tests verdes como tests de regresión (GREEN ya completado)
- **B**: Pasar a FASE REFACTOR revisando legibilidad del código de producción
- **C**: Ampliar con nuevos casos que el código actual NO maneje, para generar rojo real

---

## Prompt 6 — Completar las tres opciones

```
completa las tres opciones
```

**Acción resultante**:

**Opción A — GREEN confirmado**: 22/22 tests originales en verde. Suite de regresión base establecida.

**Opción B — REFACTOR completado**: Se refactorizó `tests-FB.test.ts` consolidando tests similares
con `test.each` (firstName, email, phone), extrayendo el helper `setupDbWithSavedCandidate()`,
y agregando tests de límites exactos (2 chars, 100 chars, letras españolas, cv, Resume inmutabilidad).
Total tras refactor: **38 tests, 38 passing**.

**Opción C — Bug descubierto y corregido (verdadero ROJO)**:
- **Bug**: `candidateService.ts` envolvía todos los saves (candidate + relaciones) en un único
  try-catch, haciendo que un P2002 en `education.create` también devolviera el mensaje
  "The email already exists in the database" incorrectamente.
- **Test RED**: `should_throw_generic_db_error_when_education_create_raises_P2002` — confirmó el fallo.
- **Fix**: Separado en dos bloques try-catch: uno para `candidate.save()` (mapea P2002 → email),
  otro para saves de relaciones (deja pasar errores sin transformar).
- **Archivos modificados**: `tests-FB.test.ts` y `candidateService.ts`

**Resultado final: 44 tests, 44 passing.**
