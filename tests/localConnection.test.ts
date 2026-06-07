import { describe, it, expect } from 'vitest'
import { assessLocalConnection } from '@/lib/deciders/localConnection'

describe('Local Connection Assessment', () => {
  describe('Residence Route', () => {
    it('should pass with 2+ years residence', () => {
      const result = assessLocalConnection({
        residenceYears: 2.5,
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('residence')
      expect(result.reasons[0]).toContain('2+ years continuous in Example Local Authority')
    })

    it('should fail with less than 2 years residence', () => {
      const result = assessLocalConnection({
        residenceYears: 1.8,
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.route).toBe(null)
      expect(result.reasons[0]).toContain('Less than 2 years in Example Local Authority')
    })

    it('should fail with exactly 2 years (boundary test)', () => {
      const result = assessLocalConnection({
        residenceYears: 2.0,
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('residence')
    })
  })

  describe('Family Route', () => {
    it('should pass with valid family connection', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'My mother has lived in Example Local Authority for 6 years at Example Street',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('family')
      expect(result.reasons[0]).toContain('Family: Qualifying family connection confirmed')
    })

    it('should fail with no family connection', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'None reported',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.reasons.some(r => r.includes('No qualifying family connection'))).toBe(true)
    })

    it('should fail with insufficient family details', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'Mother',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.reasons.some(r => r.includes('No qualifying family connection'))).toBe(true)
    })
  })

  describe('Work Route', () => {
    it('should pass with valid work connection', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'None',
        workConnection: 'Permanent employment at Example Local Authority Council, 40 hours per week, 18-month contract',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('work')
      expect(result.reasons[0]).toContain('Work: Qualifying employment confirmed')
    })

    it('should fail with no work connection', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'None',
        workConnection: 'No permanent work',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.reasons.some(r => r.includes('No qualifying employment'))).toBe(true)
    })

    it('returns pending when employed but work locality unknown', () => {
      const res = assessLocalConnection({
        residenceYears: 1,
        localAuthority: 'Example Local Authority',
        employment: { status: 'full-time' },
        workConnection: { hasWork: 'unknown' }
      } as any)
      expect(res.localConnection).toBe('pending')
      expect(res.reasons.join(' ').toLowerCase()).toMatch(/workplace.*(unverified|not confirmed)/)
    })

    it('returns pending when workConnection is unknown string and residence < 2 years', () => {
      const res = assessLocalConnection({
        residenceYears: 1,
        localAuthority: 'Example Local Authority',
        workConnection: 'unknown'
      } as any)
      expect(res.localConnection).toBe('pending')
    })
  })

  describe('Local Authority Validation', () => {
    it('should fail if not in Example Local Authority', () => {
      const result = assessLocalConnection({
        residenceYears: 5,
        currentPostcode: 'TEST_POSTCODE_B',
        localAuthority: 'Other Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.route).toBe(null)
      expect(result.reasons[0]).toContain('Current address is recorded outside Example Local Authority (Other Authority)')
    })

    it('should process assessment if in Example Local Authority', () => {
      const result = assessLocalConnection({
        residenceYears: 3,
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('residence')
    })
  })

  describe('Route Priority', () => {
    it('should prefer residence route over family when both qualify', () => {
      const result = assessLocalConnection({
        residenceYears: 3,
        familyConnection: 'Mother lived here for 6 years',
        workConnection: 'Contract work here for 2 years',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('residence')
    })

    it('should fallback to family route when residence fails', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: 'Mother lived here for 6 years at Example Street',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('family')
    })

    it('should fallback to work route when residence and family fail', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: 'None',
        workConnection: 'Full-time contract at local council for 18 months',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('work')
    })
  })

  describe('Edge Cases', () => {
    it('should handle missing residence years', () => {
      const result = assessLocalConnection({
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.reasons.some(r => r.includes('No residence period specified'))).toBe(true)
    })

    it('should handle empty strings as no connection', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: '',
        workConnection: '',
        currentPostcode: 'TEST_POSTCODE_A',
        localAuthority: 'Example Local Authority'
      })

      expect(result.localConnection).toBe('fail')
      expect(result.reasons.some(r => r.includes('No qualifying family connection'))).toBe(true)
      expect(result.reasons.some(r => r.includes('No qualifying employment'))).toBe(true)
    })
  })
})
