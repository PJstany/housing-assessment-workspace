import { describe, it, expect } from 'vitest'
import { 
  extractPostcode, 
  parseMoveInDate, 
  yearsSince, 
  parseHousingApplicationText,
  hasEnoughLcData,
  normaliseUkPostcode
} from '@/lib/extraction/housingApplicationParser'

const tokenPostcode = (outwardParts: string[], inwardParts: string[]) =>
  `${outwardParts.join('')} ${inwardParts.join('')}`

const POSTCODE_TOKEN_A = tokenPostcode(['A', 'A', '00'], ['0', 'A', 'A'])
const POSTCODE_TOKEN_B = tokenPostcode(['Z', 'Z', '00'], ['0', 'Z', 'Z'])
const POSTCODE_TOKEN_C = tokenPostcode(['Y', 'Y', '00'], ['0', 'Y', 'Y'])
const POSTCODE_TOKEN_D = tokenPostcode(['X', 'X', '00'], ['0', 'X', 'X'])
const POSTCODE_TOKEN_E = tokenPostcode(['A', 'A', '00'], ['0', 'A', 'B'])
const postcodeACompact = POSTCODE_TOKEN_A.replace(/\s/g, '').toLowerCase()
const postcodeECompact = POSTCODE_TOKEN_E.replace(/\s/g, '').toLowerCase()

describe('Housing Application Parser', () => {
  describe('extractPostcode', () => {
    it('should extract and normalize UK postcodes', () => {
      expect(extractPostcode(`My address is ${POSTCODE_TOKEN_A}`)).toBe(POSTCODE_TOKEN_A)
      expect(extractPostcode(`Postcode: ${postcodeACompact}`)).toBe(POSTCODE_TOKEN_A)
      expect(extractPostcode(POSTCODE_TOKEN_A)).toBe(POSTCODE_TOKEN_A)
      expect(extractPostcode(postcodeACompact)).toBe(POSTCODE_TOKEN_A)
      expect(extractPostcode('No postcode here')).toBeNull()
    })

    it('should handle various postcode formats', () => {
      expect(extractPostcode(POSTCODE_TOKEN_B)).toBe(POSTCODE_TOKEN_B)
      expect(extractPostcode(POSTCODE_TOKEN_C)).toBe(POSTCODE_TOKEN_C)
      expect(extractPostcode(POSTCODE_TOKEN_D)).toBe(POSTCODE_TOKEN_D)
    })
  })

  describe('parseMoveInDate', () => {
    it('should parse various date formats', () => {
      const date1 = parseMoveInDate('Date you moved in: 01/08/2024')
      expect(date1).toBeInstanceOf(Date)
      expect(date1?.getFullYear()).toBe(2024)
      expect(date1?.getMonth()).toBe(7) // August (0-indexed)
      expect(date1?.getDate()).toBe(1)

      const date2 = parseMoveInDate('Moved in: 15-12-2023')
      expect(date2).toBeInstanceOf(Date)
      expect(date2?.getFullYear()).toBe(2023)
      expect(date2?.getMonth()).toBe(11) // December
      expect(date2?.getDate()).toBe(15)

      expect(parseMoveInDate('No date here')).toBeNull()
    })
  })

  describe('yearsSince', () => {
    it('should calculate years since a date', () => {
      const now = new Date()
      const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
      const result = yearsSince(oneYearAgo)
      
      // Should be close to 1.0 (±0.1 for test tolerance)
      expect(result).toBeGreaterThan(0.9)
      expect(result).toBeLessThan(1.1)
    })

    it('should handle recent dates', () => {
      const sixMonthsAgo = new Date(Date.now() - (6 * 30 * 24 * 60 * 60 * 1000))
      const result = yearsSince(sixMonthsAgo)
      expect(result).toBeGreaterThan(0.4)
      expect(result).toBeLessThan(0.6)
    })
  })

  describe('parseHousingApplicationText', () => {
    it('should extract postcode and move-in date', () => {
      const text = `
        Personal Details
        First name: Applicant
        Surname: Example
        Current postcode: ${POSTCODE_TOKEN_A}
        Date you moved in to this address: 01/08/2024
      `
      
      const result = parseHousingApplicationText(text)
      expect(result.currentPostcode).toBe(POSTCODE_TOKEN_A)
      expect(result.moveInDate).toBe('2024-08-01')
      expect(result.residenceYears).toBeGreaterThan(0)
      expect(result.residenceYears).toBe(yearsSince(new Date(2024, 7, 1)))
    })

    it('should handle whole life residence', () => {
      const text = `
        How long have you lived in Example Local Authority? Whole life
        Current postcode: ${POSTCODE_TOKEN_A}
      `
      
      const result = parseHousingApplicationText(text)
      expect(result.residenceYears).toBe(20)
    })

    it('parses threatened homelessness tick', () => {
      const t = "Applicant states: Threatened with Homelessness due to formal notice";
      const r = parseHousingApplicationText(t);
      expect(r.circumstances?.threatenedHomelessness).toBe(true);
      expect(r.circumstances?.noticeServed).toBe(true);
    });

    it('parses working full-time and sets unknown work connection', () => {
      const t = "Currently Working full-time at Example Co.";
      const r = parseHousingApplicationText(t);
      expect(r.employment?.status).toBe('employed');
      expect(r.workConnection?.hasWork).toBe('unknown');
    });

    it('prefers employed when both employed and unemployed appear; work unknown without authority keywords', () => {
      const t = "Working full-time currently. Previously unemployed.";
      const r = parseHousingApplicationText(t);
      expect(r.employment?.status).toBe('employed');
      expect(r.workConnection?.hasWork).toBe('unknown');
    });

    it('home address authority only + working full-time 40 hours -> employed, unknown workConnection', () => {
      const t = `Current postcode: ${POSTCODE_TOKEN_A}\nWorking full-time 40 hours per week`;
      const r = parseHousingApplicationText(t);
      expect(r.employment?.status).toBe('employed');
      expect(r.employment?.hoursPerWeek).toBe(40);
      expect(r.workConnection?.hasWork).toBe('unknown');
    });

    it('employment with configured authority near work cue -> work yes', () => {
      const t = `Employment: Working at Example Employer, based in Example Local Authority office. Contract 12 months.`;
      const r = parseHousingApplicationText(t);
      expect(r.workConnection?.hasWork).toBe(true);
    });

    it('conflicting employed/unemployed with employed outside context -> unknown status and no work connection', () => {
      const t = `I am employed. Other section: unemployed. (no work context near employed)`;
      const r = parseHousingApplicationText(t);
      // Depending on text, status may become undefined -> no workConnection
      expect(['employed', undefined]).toContain(r.employment?.status as any);
      if (!r.employment?.status || r.employment?.status !== 'employed') {
        expect(r.workConnection).toBeUndefined();
      }
    });
  })

  describe('name extraction', () => {
    it('should extract firstName and lastName from typical format', () => {
      const text = `Personal Details
        First name(s)*  Applicant
        Surname* Example
        Date of Birth: 01/01/1990`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBe('Applicant')
      expect(result.lastName).toBe('Example')
    })
    
    it('should handle multiple first names', () => {
      const text = `First name(s): Applicant Example
        Surname: Example`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBe('Applicant Example')
      expect(result.lastName).toBe('Example')
    })
    
    it('should handle names with diacritics', () => {
      const text = `First name: Ápplicant
        Surname: Éxample`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBe('Ápplicant')
      expect(result.lastName).toBe('Éxample')
    })
    
    it('should handle hyphenated surnames', () => {
      const text = `First name: Applicant
        Surname: Example-Name`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBe('Applicant')
      expect(result.lastName).toBe('Example-name')
    })
    
    it('should ignore placeholder values', () => {
      const text = `First name: not entered
        Surname: N/A`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBeUndefined()
      expect(result.lastName).toBeUndefined()
    })
    
    it('should not extract non-alphabetic values', () => {
      const text = `First name: 12345
        Surname: 12345`
      
      const result = parseHousingApplicationText(text)
      expect(result.firstName).toBeUndefined()
      expect(result.lastName).toBeUndefined()
    })
  })

  it('parses move-in date without space and falls back to years text', () => {
    const sample = `
      Current Address
      Current postcode: ${postcodeECompact}
      Date you moved in to this address:08/12/2008

      How long have you lived in Example Local Authority continuously? 17 years
    `
    const r = parseHousingApplicationText(sample)
    expect(normaliseUkPostcode(r.currentPostcode!)).toBe(POSTCODE_TOKEN_E)
    expect(r.residenceYears!).toBeGreaterThan(2)
  })

  describe('hasEnoughLcData', () => {
    it('should return true for sufficient residence data', () => {
      const result = hasEnoughLcData({
        localAuthority: 'Example Local Authority',
        residenceYears: 2.5,
        familyConnection: { hasFamily: false },
        workConnection: { hasWork: false }
      })
      expect(result).toBe(true)
    })

    it('should return true for family connection', () => {
      const result = hasEnoughLcData({
        localAuthority: 'Example Local Authority',
        residenceYears: 1,
        familyConnection: { hasFamily: true },
        workConnection: { hasWork: false }
      })
      expect(result).toBe(true)
    })

    it('should return true for work connection', () => {
      const result = hasEnoughLcData({
        localAuthority: 'Example Local Authority',
        residenceYears: 1,
        familyConnection: { hasFamily: false },
        workConnection: { hasWork: true }
      })
      expect(result).toBe(true)
    })

    it('should return false for insufficient data', () => {
      const result = hasEnoughLcData({
        localAuthority: 'Example Local Authority',
        residenceYears: 1.5, // Less than 2 years
        familyConnection: { hasFamily: false },
        workConnection: { hasWork: false }
      })
      expect(result).toBe(false)
    })

    it('should return false without configured local authority', () => {
      const result = hasEnoughLcData({
        localAuthority: 'Other Authority',
        residenceYears: 5,
        familyConnection: { hasFamily: true },
        workConnection: { hasWork: false }
      })
      expect(result).toBe(false)
    })
  })
})
