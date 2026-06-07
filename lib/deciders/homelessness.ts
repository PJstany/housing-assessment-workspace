export type HomelessnessInput = {
  circumstances?: { 
    threatenedHomelessness?: boolean
    noticeServed?: boolean | null 
  } | null
}

export type HomelessnessAdvice = { 
  show: boolean
  bullets: string[] 
}

export function getHomelessnessAdvice(input: HomelessnessInput): HomelessnessAdvice {
  const show = !!input.circumstances?.threatenedHomelessness
  
  const bullets: string[] = []
  
  if (show) {
    bullets.push("Advise the client to contact the relevant local housing advice service as soon as possible.")
    
    if (input.circumstances?.noticeServed === true) {
      bullets.push("Ask the client to bring any notice/possession paperwork (e.g., formal notice).")
    }
    
    bullets.push("Record the date of approach and any HRA reference in notes.")
  }
  
  return { show, bullets }
}

export function needsHousingAdvice(input: HomelessnessInput): boolean {
  return !!input.circumstances?.threatenedHomelessness
}
