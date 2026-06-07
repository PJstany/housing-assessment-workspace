import { describe, it, expect } from 'vitest'
import { assessBanding, hasAnyBandCCondition, getBandCConditionDescription } from '@/lib/deciders/banding'

describe('Banding Assessment', () => {
  describe('Band C Conditions', () => {
    it('should assign Band C for lacking facilities', () => {
      const result = assessBanding({
        lackingFacilities: true,
        lackingBedroom: false,
        workRelatedNeed: false
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
      expect(result.reasons[0]).toContain('Band C: Lacking facilities or sharing kitchen/washing facilities')
    })

    it('should assign Band C for lacking bedroom', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: true,
        workRelatedNeed: false
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_one_bedroom')
      expect(result.reasons[0]).toContain('Band C: Lacking one bedroom')
    })

    it('should assign Band C for work-related need', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: true
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('work_related_need')
      expect(result.reasons[0]).toContain('Band C: Work-related housing need')
    })

    it('should assign Band C for multiple conditions', () => {
      const result = assessBanding({
        lackingFacilities: true,
        lackingBedroom: true,
        workRelatedNeed: false
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toHaveLength(2)
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
      expect(result.triggeredConditions).toContain('lacking_one_bedroom')
      expect(result.reasons).toHaveLength(2)
    })
  })

  describe('Registered Band', () => {
    it('should assign Registered band when no Band C conditions met', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false
      })

      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
      expect(result.reasons[0]).toContain('Band Registered: No priority band criteria met')
    })

    it('should assign Registered band with no input provided', () => {
      const result = assessBanding({})

      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
    })
  })

  describe('Circumstances Analysis', () => {
    it('should detect sharing from circumstances text', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: 'Currently sharing kitchen and washing facilities with other families'
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
      expect(result.reasons[0]).toContain('Band C: Sharing facilities identified in circumstances')
    })

    it('should detect bedroom need from circumstances text', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: 'Living in overcrowded conditions, need additional bedroom for children'
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_one_bedroom')
      expect(result.reasons[0]).toContain('Band C: Bedroom need identified in circumstances')
    })

    it('should not duplicate conditions already set explicitly', () => {
      const result = assessBanding({
        lackingFacilities: true,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: 'Sharing kitchen with multiple families'
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toHaveLength(1)
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
      expect(result.reasons).toHaveLength(1)
    })

    it('should handle circumstances with no keywords', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: 'General housing need for family reasons'
      })

      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
    })
  })

  describe('Utility Functions', () => {
    describe('hasAnyBandCCondition', () => {
      it('should return true when any condition is met', () => {
        expect(hasAnyBandCCondition({ lackingFacilities: true })).toBe(true)
        expect(hasAnyBandCCondition({ lackingBedroom: true })).toBe(true)
        expect(hasAnyBandCCondition({ workRelatedNeed: true })).toBe(true)
      })

      it('should return false when no conditions are met', () => {
        expect(hasAnyBandCCondition({})).toBe(false)
        expect(hasAnyBandCCondition({ 
          lackingFacilities: false, 
          lackingBedroom: false, 
          workRelatedNeed: false 
        })).toBe(false)
      })
    })

    describe('getBandCConditionDescription', () => {
      it('should return correct descriptions for each condition', () => {
        expect(getBandCConditionDescription('lacking_facilities_sharing_kitchen_washing_facilities'))
          .toBe('Lacking facilities or sharing kitchen/washing facilities')
        
        expect(getBandCConditionDescription('lacking_one_bedroom'))
          .toBe('Lacking one bedroom')
        
        expect(getBandCConditionDescription('work_related_need'))
          .toBe('Work-related housing need')
      })
    })
  })

  describe('Policy Compliance', () => {
    it('should reference configured policy in reasons', () => {
      const bandCResult = assessBanding({ lackingFacilities: true })
      expect(bandCResult.reasons[0]).toContain('configured policy')

      const registeredResult = assessBanding({})
      expect(registeredResult.reasons[0]).toContain('configured policy')
    })

    it('should provide deterministic results for same input', () => {
      const input = {
        lackingFacilities: true,
        lackingBedroom: false,
        workRelatedNeed: true,
        circumstances: 'Sharing washing facilities and need larger space'
      }

      const result1 = assessBanding(input)
      const result2 = assessBanding(input)

      expect(result1).toEqual(result2)
    })
  })

  describe('Edge Cases', () => {
    it('should handle undefined circumstances', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: undefined
      })

      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
    })

    it('should handle empty circumstances string', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: ''
      })

      expect(result.band).toBe('Registered')
      expect(result.triggeredConditions).toHaveLength(0)
    })

    it('should be case insensitive for circumstances detection', () => {
      const result = assessBanding({
        lackingFacilities: false,
        lackingBedroom: false,
        workRelatedNeed: false,
        circumstances: 'SHARING KITCHEN WITH OTHER FAMILIES'
      })

      expect(result.band).toBe('C')
      expect(result.triggeredConditions).toContain('lacking_facilities_sharing_kitchen_washing_facilities')
    })
  })
})
