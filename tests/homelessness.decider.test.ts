import { describe, it, expect } from 'vitest'
import { getHomelessnessAdvice, needsHousingAdvice } from '@/lib/deciders/homelessness'

describe('Homelessness Decider', () => {
  describe('getHomelessnessAdvice', () => {
    it('should show advice when threatenedHomelessness is true', () => {
      const result = getHomelessnessAdvice({
        circumstances: {
          threatenedHomelessness: true,
          noticeServed: false
        }
      })
      
      expect(result.show).toBe(true)
      expect(result.bullets).toHaveLength(2)
      expect(result.bullets[0]).toContain('contact the relevant local housing advice service')
      expect(result.bullets[1]).toContain('Record the date of approach')
    })
    
    it('should include notice bullet when noticeServed is true', () => {
      const result = getHomelessnessAdvice({
        circumstances: {
          threatenedHomelessness: true,
          noticeServed: true
        }
      })
      
      expect(result.show).toBe(true)
      expect(result.bullets).toHaveLength(3)
      expect(result.bullets[1]).toContain('bring any notice/possession paperwork')
      expect(result.bullets[1]).toContain('formal notice')
    })
    
    it('should not show advice when threatenedHomelessness is false', () => {
      const result = getHomelessnessAdvice({
        circumstances: {
          threatenedHomelessness: false,
          noticeServed: true
        }
      })
      
      expect(result.show).toBe(false)
      expect(result.bullets).toHaveLength(0)
    })
    
    it('should handle null circumstances', () => {
      const result = getHomelessnessAdvice({
        circumstances: null
      })
      
      expect(result.show).toBe(false)
      expect(result.bullets).toHaveLength(0)
    })
    
    it('should handle undefined circumstances', () => {
      const result = getHomelessnessAdvice({})
      
      expect(result.show).toBe(false)
      expect(result.bullets).toHaveLength(0)
    })
  })
  
  describe('needsHousingAdvice', () => {
    it('should return true when threatenedHomelessness is true', () => {
      expect(needsHousingAdvice({
        circumstances: {
          threatenedHomelessness: true
        }
      })).toBe(true)
    })
    
    it('should return false when threatenedHomelessness is false', () => {
      expect(needsHousingAdvice({
        circumstances: {
          threatenedHomelessness: false
        }
      })).toBe(false)
    })
    
    it('should return false for null circumstances', () => {
      expect(needsHousingAdvice({
        circumstances: null
      })).toBe(false)
    })
  })
})
