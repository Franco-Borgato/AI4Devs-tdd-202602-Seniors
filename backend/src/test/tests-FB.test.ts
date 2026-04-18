// MOCK MUST BE DECLARED BEFORE ANY DOMAIN IMPORTS
// The factory returns the same mockPrismaClient object on every `new PrismaClient()` call,
// so all domain models (Candidate, Education, WorkExperience, Resume) share this one instance.

jest.mock('@prisma/client', () => {
  // Use the REAL Prisma namespace so that instanceof checks in production code work correctly.
  // We only mock PrismaClient (the DB connection), not the error classes.
  const actual = jest.requireActual('@prisma/client');

  const sharedInstance = {
    candidate: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
    education: {
      create: jest.fn(),
      update: jest.fn(),
    },
    workExperience: {
      create: jest.fn(),
      update: jest.fn(),
    },
    resume: {
      create: jest.fn(),
    },
  };

  const MockPrismaClient = jest.fn(() => sharedInstance);
  (MockPrismaClient as any).__sharedInstance = sharedInstance;

  return {
    ...actual,
    PrismaClient: MockPrismaClient,
  };
});

import { addCandidate } from '../application/services/candidateService';
import { validateCandidateData } from '../application/validator';

// ---------------------------------------------------------------------------
// Helper: retrieve the shared Prisma mock instance
// All domain models receive the same object from new PrismaClient().
// ---------------------------------------------------------------------------
function getPrismaSharedInstance(): any {
  const { PrismaClient } = require('@prisma/client');
  return (PrismaClient as any).__sharedInstance;
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** Minimum valid candidate — use spread to override individual fields. */
const validCandidate = () => ({
  firstName: 'Ana',
  lastName: 'García',
  email: 'ana.garcia@example.com',
});

/** Set up the candidate mock to resolve with a saved record (id: 1). */
function setupDbWithSavedCandidate(overrides: Record<string, any> = {}) {
  const db = getPrismaSharedInstance();
  db.candidate.create.mockResolvedValue({
    id: 1,
    firstName: 'Ana',
    lastName: 'García',
    email: 'ana.garcia@example.com',
    ...overrides,
  });
  return db;
}

// ---------------------------------------------------------------------------
// FAMILIA 1 — Validación de datos de entrada
// ---------------------------------------------------------------------------

describe('FAMILIA 1 — Validación de datos de entrada', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // --- firstName -----------------------------------------------------------

  describe('firstName validation', () => {
    test.each([
      ['empty', ''],
      ['too_short (1 char)', 'A'],
      ['exceeds_100_chars', 'A'.repeat(101)],
      ['contains_numbers', 'Ana123'],
      ['contains_special_chars', 'Ana@García'],
    ])(
      'should_throw_invalid_name_when_firstName_is_%s',
      (_, firstName) => {
        expect(() =>
          validateCandidateData({ firstName, lastName: 'García', email: 'test@test.com' })
        ).toThrow('Invalid name');
      }
    );

    // --- boundary: exact valid limits ---
    test('should_pass_validation_when_firstName_has_exactly_2_chars', () => {
      expect(() =>
        validateCandidateData({ firstName: 'Ab', lastName: 'García', email: 'test@test.com' })
      ).not.toThrow();
    });

    test('should_pass_validation_when_firstName_has_exactly_100_chars', () => {
      const maxName = 'A'.repeat(100);
      expect(() =>
        validateCandidateData({ firstName: maxName, lastName: 'García', email: 'test@test.com' })
      ).not.toThrow();
    });

    test('should_pass_validation_when_firstName_contains_spanish_accented_letters', () => {
      expect(() =>
        validateCandidateData({ firstName: 'José María', lastName: 'García', email: 'test@test.com' })
      ).not.toThrow();
    });
  });

  // --- email ---------------------------------------------------------------

  describe('email validation', () => {
    test.each([
      ['no_at_sign', 'anagarcia.com'],
      ['missing_domain', 'ana@'],
    ])(
      'should_throw_invalid_email_when_%s',
      (_, email) => {
        expect(() =>
          validateCandidateData({ firstName: 'Ana', lastName: 'García', email })
        ).toThrow('Invalid email');
      }
    );
  });

  // --- phone ---------------------------------------------------------------

  describe('phone validation', () => {
    test.each([
      ['starts_with_5', '512345678'],
      ['has_only_8_digits', '61234567'],
    ])(
      'should_throw_invalid_phone_when_%s',
      (_, phone) => {
        expect(() =>
          validateCandidateData({ ...validCandidate(), phone })
        ).toThrow('Invalid phone');
      }
    );

    test.each([
      ['starts_with_6', '612345678'],
      ['starts_with_7', '712345678'],
      ['starts_with_9', '912345678'],
    ])(
      'should_pass_validation_when_phone_%s_and_has_9_digits',
      (_, phone) => {
        expect(() =>
          validateCandidateData({ ...validCandidate(), phone })
        ).not.toThrow();
      }
    );
  });

  // --- address -------------------------------------------------------------

  describe('address validation', () => {
    test('should_throw_invalid_address_when_exceeds_100_chars', () => {
      const longAddress = 'A'.repeat(101);
      expect(() =>
        validateCandidateData({ ...validCandidate(), address: longAddress })
      ).toThrow('Invalid address');
    });

    test('should_pass_validation_when_address_has_exactly_100_chars', () => {
      expect(() =>
        validateCandidateData({ ...validCandidate(), address: 'A'.repeat(100) })
      ).not.toThrow();
    });
  });

  // --- happy path ----------------------------------------------------------

  describe('happy path', () => {
    test('should_pass_validation_when_all_required_fields_are_valid', () => {
      expect(() =>
        validateCandidateData(validCandidate())
      ).not.toThrow();
    });

    test('should_skip_all_validation_when_id_is_present', () => {
      // Even with clearly invalid fields, no error should be thrown when id is present
      expect(() =>
        validateCandidateData({ id: 42, firstName: '', email: 'not-an-email' })
      ).not.toThrow();
    });
  });

  // --- education -----------------------------------------------------------

  describe('education validation', () => {
    test('should_throw_invalid_institution_when_education_institution_is_empty', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          educations: [{ institution: '', title: 'Grado', startDate: '2020-01-01' }],
        })
      ).toThrow('Invalid institution');
    });

    test('should_throw_invalid_date_when_education_startDate_format_is_wrong', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          educations: [{ institution: 'UPM', title: 'Grado', startDate: '01-01-2020' }],
        })
      ).toThrow('Invalid date');
    });

    test('should_throw_invalid_end_date_when_education_endDate_format_is_wrong', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          educations: [{ institution: 'UPM', title: 'Grado', startDate: '2020-01-01', endDate: '01-2021' }],
        })
      ).toThrow('Invalid end date');
    });
  });

  // --- workExperience ------------------------------------------------------

  describe('workExperience validation', () => {
    test('should_throw_invalid_company_when_workExperience_company_is_empty', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          workExperiences: [{ company: '', position: 'Dev', startDate: '2020-01-01' }],
        })
      ).toThrow('Invalid company');
    });

    test('should_throw_invalid_position_when_workExperience_position_is_empty', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          workExperiences: [{ company: 'Acme', position: '', startDate: '2020-01-01' }],
        })
      ).toThrow('Invalid position');
    });

    test('should_throw_invalid_description_when_workExperience_description_exceeds_200_chars', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          workExperiences: [{
            company: 'Acme',
            position: 'Dev',
            startDate: '2020-01-01',
            description: 'X'.repeat(201),
          }],
        })
      ).toThrow('Invalid description');
    });
  });

  // --- cv ------------------------------------------------------------------

  describe('cv validation', () => {
    test('should_throw_invalid_cv_data_when_cv_has_no_filePath', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          cv: { fileType: 'application/pdf' },
        })
      ).toThrow('Invalid CV data');
    });

    test('should_throw_invalid_cv_data_when_cv_filePath_is_not_a_string', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          cv: { filePath: 42, fileType: 'application/pdf' },
        })
      ).toThrow('Invalid CV data');
    });

    test('should_pass_validation_when_cv_has_valid_filePath_and_fileType', () => {
      expect(() =>
        validateCandidateData({
          ...validCandidate(),
          cv: { filePath: '/uploads/cv.pdf', fileType: 'application/pdf' },
        })
      ).not.toThrow();
    });

    test('should_pass_validation_when_cv_is_absent', () => {
      expect(() =>
        validateCandidateData(validCandidate())
      ).not.toThrow();
    });
  });
});

// ---------------------------------------------------------------------------
// FAMILIA 2 — Guardado en base de datos (Prisma)
// ---------------------------------------------------------------------------

describe('FAMILIA 2 — Guardado en base de datos (Prisma)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should_call_prisma_create_when_valid_candidate_is_saved', async () => {
    // ARRANGE
    const db = setupDbWithSavedCandidate();

    // ACT
    await addCandidate(validCandidate());

    // ASSERT
    expect(db.candidate.create).toHaveBeenCalledTimes(1);
  });

  test('should_return_saved_candidate_when_valid_data_is_provided', async () => {
    // ARRANGE
    setupDbWithSavedCandidate();

    // ACT
    const result = await addCandidate(validCandidate());

    // ASSERT
    expect(result).toMatchObject({ id: 1, email: 'ana.garcia@example.com' });
  });

  test('should_throw_email_already_exists_when_prisma_returns_P2002', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    const p2002Error = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    db.candidate.create.mockRejectedValue(p2002Error);

    // ACT & ASSERT
    await expect(addCandidate(validCandidate())).rejects.toThrow(
      'The email already exists in the database'
    );
  });

  test('should_throw_db_connection_error_when_prisma_initialization_fails', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    // Use the real Prisma class — jest.requireActual ensures instanceof works in Candidate.ts
    const { Prisma } = require('@prisma/client');
    const initError = new Prisma.PrismaClientInitializationError('Connection refused', '5.13.0');
    db.candidate.create.mockRejectedValue(initError);

    // ACT & ASSERT
    await expect(addCandidate(validCandidate())).rejects.toThrow(
      'No se pudo conectar con la base de datos'
    );
  });

  test('should_call_prisma_create_for_education_when_candidate_has_educations', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.create.mockResolvedValue({ id: 1 });
    db.education.create.mockResolvedValue({ id: 10 });

    const candidateWithEducation = {
      ...validCandidate(),
      educations: [
        { institution: 'UPM', title: 'Ingeniería Informática', startDate: '2015-09-01' },
      ],
    };

    // ACT
    await addCandidate(candidateWithEducation);

    // ASSERT
    expect(db.education.create).toHaveBeenCalledTimes(1);
    expect(db.education.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ institution: 'UPM' }),
      })
    );
  });

  test('should_call_prisma_create_for_workExperience_when_candidate_has_work_experiences', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.create.mockResolvedValue({ id: 1 });
    db.workExperience.create.mockResolvedValue({ id: 20 });

    const candidateWithExperience = {
      ...validCandidate(),
      workExperiences: [
        { company: 'Acme Corp', position: 'Developer', startDate: '2018-03-01' },
      ],
    };

    // ACT
    await addCandidate(candidateWithExperience);

    // ASSERT
    expect(db.workExperience.create).toHaveBeenCalledTimes(1);
    expect(db.workExperience.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ company: 'Acme Corp' }),
      })
    );
  });

  test('should_call_both_education_and_workExperience_create_when_candidate_has_both', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.create.mockResolvedValue({ id: 1 });
    db.education.create.mockResolvedValue({ id: 10 });
    db.workExperience.create.mockResolvedValue({ id: 20 });

    const candidateWithBoth = {
      ...validCandidate(),
      educations: [
        { institution: 'UPM', title: 'Ingeniería Informática', startDate: '2015-09-01' },
      ],
      workExperiences: [
        { company: 'Acme Corp', position: 'Developer', startDate: '2018-03-01' },
      ],
    };

    // ACT
    await addCandidate(candidateWithBoth);

    // ASSERT
    expect(db.education.create).toHaveBeenCalledTimes(1);
    expect(db.workExperience.create).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// FAMILIA 3 — Comportamiento de edición (update path)
// ---------------------------------------------------------------------------

describe('FAMILIA 3 — Comportamiento de edición (update path)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should_call_prisma_update_when_candidate_data_has_id', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    const updatedRecord = { id: 5, firstName: 'Ana', lastName: 'García', email: 'ana.garcia@example.com' };
    db.candidate.update.mockResolvedValue(updatedRecord);

    const candidateToUpdate = { id: 5, firstName: 'Ana', lastName: 'García', email: 'ana.garcia@example.com' };

    // ACT
    const result = await addCandidate(candidateToUpdate);

    // ASSERT
    expect(db.candidate.update).toHaveBeenCalledTimes(1);
    expect(db.candidate.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 5 } })
    );
    expect(db.candidate.create).not.toHaveBeenCalled();
  });

  test('should_not_call_prisma_create_when_candidate_has_id', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.update.mockResolvedValue({ id: 5, firstName: 'Ana' });

    // ACT
    await addCandidate({ id: 5, firstName: 'Ana' });

    // ASSERT
    expect(db.candidate.create).not.toHaveBeenCalled();
  });

  test('should_return_updated_candidate_when_candidate_data_has_id', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    const updatedRecord = { id: 5, firstName: 'Ana Updated', lastName: 'García', email: 'ana.garcia@example.com' };
    db.candidate.update.mockResolvedValue(updatedRecord);

    // ACT
    const result = await addCandidate({ id: 5, firstName: 'Ana Updated', lastName: 'García', email: 'ana.garcia@example.com' });

    // ASSERT
    expect(result).toMatchObject({ id: 5, firstName: 'Ana Updated' });
  });
});

// ---------------------------------------------------------------------------
// FAMILIA 4 — Candidate.findOne (static query)
// ---------------------------------------------------------------------------

describe('FAMILIA 4 — Candidate.findOne (static query)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should_return_candidate_instance_when_findOne_finds_existing_id', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.findUnique.mockResolvedValue({
      id: 7,
      firstName: 'Luis',
      lastName: 'Pérez',
      email: 'luis@example.com',
    });

    const { Candidate } = require('../domain/models/Candidate');

    // ACT
    const result = await Candidate.findOne(7);

    // ASSERT
    expect(db.candidate.findUnique).toHaveBeenCalledWith({ where: { id: 7 } });
    expect(result).not.toBeNull();
    expect(result.firstName).toBe('Luis');
  });

  test('should_return_null_when_findOne_finds_no_record', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.findUnique.mockResolvedValue(null);

    const { Candidate } = require('../domain/models/Candidate');

    // ACT
    const result = await Candidate.findOne(999);

    // ASSERT
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// FAMILIA 5 — Casos límite no cubiertos (ROJO real)
// ---------------------------------------------------------------------------

describe('FAMILIA 5 — Casos límite no cubiertos', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // CASO 1:
  // candidateService wraps ALL saves (candidate + education + workExperience + resume)
  // inside ONE try-catch that converts P2002 → 'The email already exists'.
  // A P2002 raised by education.create should NOT be reported as an email conflict.
  // Currently the service does NOT distinguish the source of P2002, so this test
  // is expected to FAIL (RED) until the service is fixed.
  test('should_throw_generic_db_error_when_education_create_raises_P2002', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.create.mockResolvedValue({ id: 1 });
    const p2002Error = Object.assign(new Error('Unique constraint on institution'), { code: 'P2002' });
    db.education.create.mockRejectedValue(p2002Error);

    const candidateWithEducation = {
      ...validCandidate(),
      educations: [{ institution: 'UPM', title: 'Grado', startDate: '2020-01-01' }],
    };

    // ACT & ASSERT — should NOT say "email already exists", because the conflict
    // is on education, not on candidate email.
    await expect(addCandidate(candidateWithEducation)).rejects.not.toThrow(
      'The email already exists in the database'
    );
  });
});

// ---------------------------------------------------------------------------
// FAMILIA 6 — Comportamiento de Resume (inmutabilidad)
// ---------------------------------------------------------------------------

describe('FAMILIA 6 — Comportamiento de Resume (inmutabilidad)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should_call_resume_create_when_candidate_has_valid_cv', async () => {
    // ARRANGE
    const db = getPrismaSharedInstance();
    db.candidate.create.mockResolvedValue({ id: 1 });
    db.resume.create.mockResolvedValue({
      id: 5,
      candidateId: 1,
      filePath: '/uploads/cv.pdf',
      fileType: 'application/pdf',
    });

    const candidateWithCv = {
      ...validCandidate(),
      cv: { filePath: '/uploads/cv.pdf', fileType: 'application/pdf' },
    };

    // ACT
    await addCandidate(candidateWithCv);

    // ASSERT
    expect(db.resume.create).toHaveBeenCalledTimes(1);
    expect(db.resume.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          filePath: '/uploads/cv.pdf',
          fileType: 'application/pdf',
        }),
      })
    );
  });

  test('should_throw_when_resume_save_is_called_with_existing_id', async () => {
    // ARRANGE — instantiate Resume directly to test the immutability guard
    // Import is safe here because Prisma is already mocked at module level
    const { Resume } = require('../domain/models/Resume');
    const existingResume = new Resume({ id: 99, filePath: '/old/cv.pdf', fileType: 'application/pdf' });

    // ACT & ASSERT
    await expect(existingResume.save()).rejects.toThrow(
      'No se permite la actualización de un currículum existente.'
    );
  });
});
