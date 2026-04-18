# /tdd-candidate

Activa el agente `tdd-specialist` y abre un ciclo TDD completo para el modelo Candidate del proyecto LTI.

## Paso 1 — Activar agente

Usar el agente definido en `.claude/agents/tdd-specialist.md`. Toda la sesión de escritura de tests debe seguir sus reglas sin excepción.

## Paso 2 — Listar todos los casos ANTES de escribir código

Al invocar este comando, el agente debe producir la lista completa de casos de test agrupados así:

---

### GRUPO A — Happy path
Casos donde la operación completa tiene éxito con datos válidos.

| # | Nombre del test | Descripción |
|---|---|---|
| A1 | `should_return_saved_candidate_when_all_required_fields_are_provided` | Candidato con firstName, lastName, email válidos → retorna objeto guardado |
| A2 | `should_return_saved_candidate_when_optional_fields_are_included` | Candidato completo con phone, address, educations, workExperiences, cv → guardado con éxito |
| A3 | `should_skip_validation_when_id_is_present_in_payload` | Con id → no lanza excepción aunque falten campos requeridos |
| A4 | `should_save_education_when_candidate_has_valid_educations` | Educación con institution, title y startDate válidos → se persiste |
| A5 | `should_save_work_experience_when_candidate_has_valid_experience` | WorkExperience con campos requeridos → se persiste |
| A6 | `should_save_resume_when_cv_object_is_provided` | CV con filePath y fileType válidos → Resume guardado |

---

### GRUPO B — Validaciones de campos
Casos donde el input viola una regla del validator. Usar `test.each` para los subcasos de cada campo.

| # | Nombre del test | Descripción |
|---|---|---|
| B1 | `should_throw_invalid_name_when_firstName_is_[case]` | Vacío / 1 char / 101 chars / con números / con especiales |
| B2 | `should_throw_invalid_name_when_lastName_is_[case]` | Mismos subcasos que B1 |
| B3 | `should_throw_invalid_email_when_format_is_[case]` | Sin @ / sin dominio / cadena vacía |
| B4 | `should_throw_invalid_phone_when_format_is_[case]` | Empieza con 5 / solo 8 dígitos / letras |
| B5 | `should_throw_invalid_address_when_length_exceeds_100` | Dirección de 101 chars |
| B6 | `should_throw_invalid_institution_when_education_institution_is_[case]` | Vacía / > 100 chars |
| B7 | `should_throw_invalid_date_when_education_startDate_format_is_wrong` | Formato DD/MM/YYYY en lugar de YYYY-MM-DD |
| B8 | `should_throw_invalid_end_date_when_education_endDate_format_is_wrong` | endDate con formato incorrecto |
| B9 | `should_throw_invalid_company_when_workExperience_company_is_empty` | company vacía |
| B10 | `should_throw_invalid_position_when_workExperience_position_is_empty` | position vacía |
| B11 | `should_throw_invalid_description_when_workExperience_description_exceeds_200` | description > 200 chars |
| B12 | `should_throw_invalid_cv_data_when_cv_is_missing_filePath` | CV sin filePath |
| B13 | `should_throw_invalid_cv_data_when_cv_filePath_is_not_a_string` | filePath con tipo número |

---

### GRUPO C — Lógica de negocio
Casos que prueban comportamiento del servicio o interacción con Prisma.

| # | Nombre del test | Descripción |
|---|---|---|
| C1 | `should_throw_email_already_exists_when_prisma_returns_P2002` | Prisma lanza error con code P2002 → mensaje legible |
| C2 | `should_rethrow_error_when_prisma_throws_unknown_error` | Error genérico → se re-lanza tal cual |
| C3 | `should_call_candidate_create_once_when_no_relations_are_provided` | `prisma.candidate.create` llamado exactamente 1 vez |
| C4 | `should_call_education_create_for_each_education_provided` | 2 educaciones → `prisma.education.create` llamado 2 veces |
| C5 | `should_throw_when_resume_update_is_attempted` | Resume con id → lanza error de inmutabilidad |

---

### GRUPO D — Edge cases
Casos límite y comportamiento en los bordes del contrato.

| # | Nombre del test | Descripción |
|---|---|---|
| D1 | `should_accept_firstName_with_spanish_accented_letters` | ñ, á, é, í, ó, ú → válido |
| D2 | `should_accept_phone_starting_with_7` | Teléfono 7XXXXXXXX → válido |
| D3 | `should_accept_phone_starting_with_9` | Teléfono 9XXXXXXXX → válido |
| D4 | `should_accept_optional_phone_when_not_provided` | phone ausente → sin error |
| D5 | `should_accept_optional_address_when_not_provided` | address ausente → sin error |
| D6 | `should_accept_education_endDate_when_absent` | endDate no incluido → sin error |
| D7 | `should_accept_firstName_of_exactly_2_characters` | Nombre de 2 chars → válido (límite inferior) |
| D8 | `should_accept_firstName_of_exactly_100_characters` | Nombre de 100 chars → válido (límite superior) |
| D9 | `should_accept_empty_educations_array` | educations: [] → sin error, no llama education.create |
| D10 | `should_accept_empty_workExperiences_array` | workExperiences: [] → sin error, no llama workExperience.create |

---

## Paso 3 — Esperar aprobación antes de pasar a GREEN

Después de presentar la tabla completa, el agente debe detenerse y preguntar:

> ¿Apruebas esta lista de casos? ¿Añades, eliminas o modificas alguno antes de empezar?

**No escribir ningún test ni código de producción hasta recibir confirmación.**

Una vez aprobada la lista:
1. Escribir TODOS los tests en `backend/src/test/tests-FB.test.ts` (fase RED)
2. Ejecutar: `cd backend && npx jest src/test/tests-FB.test.ts` → confirmar que fallan
3. Avisar al usuario y esperar aprobación para pasar a GREEN
4. Implementar código mínimo necesario (fase GREEN)
5. Refactorizar si aplica (fase REFACTOR)

## Notas de ejecución

- Verificar que existe `backend/jest.config.js` con preset `ts-jest` antes de correr tests
- El mock de `@prisma/client` debe declararse antes de cualquier import de dominio
- Usar `beforeEach(() => jest.clearAllMocks())` al inicio de cada `describe`
- Respetar naming: `should_[resultado]_when_[condición]`
