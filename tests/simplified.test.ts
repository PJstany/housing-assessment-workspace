import { describe, it, expect } from 'vitest'
import { assessLocalConnection } from '@/lib/deciders/localConnection'
import { assessBanding } from '@/lib/deciders/banding'

describe('Housing Assessment Rules', () => {
  describe('Local Connection - Core Functionality', () => {
    it('should pass residence route with sufficient years', () => {
      const result = assessLocalConnection({
        residenceYears: 3,
        localAuthority: 'Example Local Authority'
      })
      
      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('residence')
    })

    it('should fail with insufficient residence and no alternatives', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: 'none',
        workConnection: 'none',
        localAuthority: 'Example Local Authority'
      })
      
      expect(result.localConnection).toBe('fail')
    })

    it('should pass family route when residence fails but family qualifies', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: 'My mother has lived in the local authority area for 6 years',
        localAuthority: 'Example Local Authority'
      })
      
      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('family')
    })

    it('should pass work route when other routes fail', () => {
      const result = assessLocalConnection({
        residenceYears: 1,
        familyConnection: 'none',
        workConnection: 'Full-time employment at Example Local Authority Council for 18 months',
        localAuthority: 'Example Local Authority'
      })
      
      expect(result.localConnection).toBe('pass')
      expect(result.route).toBe('work')
    })

    it('should fail if not in Example Local Authority', () => {
      const result = assessLocalConnection({
        residenceYears: 5,
        localAuthority: 'Other Authority'
      })
      
      expect(result.localConnection).toBe('fail')
      expect(result.route).toBe(null)
    })
  })

  describe('Banding - Core Functionality', () => {
    it('should assign Band C for lacking facilities', () => {
      const result = assessBanding({
        lackingFacilities: true
      })
      
      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
    })

    it('should assign Band C for lacking bedroom', () => {
      const result = assessBanding({
        lackingBedroom: true
      })
      
      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_one_bedroom')
    })

    it('should assign Band C for work need', () => {
      const result = assessBanding({
        workRelatedNeed: true
      })
      
      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('work_related_need')
    })

    it('should assign Registered band when no Band C conditions', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false
      })
      
      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
    })

    it('should detect conditions from circumstances text', () => {
      const result = assessBanding({
        circumstances: 'Currently sharing kitchen with other families'
      })
      
      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
    })
  })

  describe('Integration Tests', () => {
    it('should handle complete assessment workflow', () => {
      // Local connection passes via residence
      const lcResult = assessLocalConnection({
        residenceYears: 3,
        localAuthority: 'Example Local Authority'
      })
      
      expect(lcResult.localConnection).toBe('pass')
      
      // Banding assigns Band C
      const bandResult = assessBanding({
        lackingBedroom: true,
        circumstances: 'Family of 4 in 1-bedroom flat'
      })
      
      expect(bandResult.band).toBe('C')
      expect(bandResult.triggeredConditions).toContain('lacking_one_bedroom')
    })

    it('should handle rejection workflow', () => {
      const result = assessLocalConnection({
        residenceYears: 0.5,
        familyConnection: 'none',
        workConnection: 'unemployed',
        localAuthority: 'Example Local Authority'
      })
      
      expect(result.localConnection).toBe('fail')
      expect(result.route).toBe(null)
      expect(result.reasons.length).toBeGreaterThan(0)
    })
  })
})
