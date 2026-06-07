/**
 * Fast, deterministic housing application parser
 * Extracts key fields from PDF text before using AI
 */
import { getActivePolicyConfig } from '@/lib/policy/policyConfig'

export interface HousingApplicationParseResult {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  currentPostcode?: string | null;
  localAuthority?: string | null;
  residenceYears?: number;
  familyConnection?: { hasFamily: boolean; years?: number };
  workConnection?: { hasWork: boolean | 'unknown' };
  currentAddress?: string;
  moveInDate?: string;
  circumstances?: {
    threatenedHomelessness?: boolean;
    noticeServed?: boolean;
  };
  employment?: {
    status?: 'employed'|'part-time'|'unemployed'|'self-employed'|'student'|'other'|'unknown';
    hoursPerWeek?: number | null;
    employer?: string | null;
    location?: string | null;
  };
  employmentTriggers?: string[];
  workTriggers?: string[];
}

// Tolerant UK postcode regex (no word boundaries, case-insensitive, optional space)
const UK_POSTCODE_FLEX = /([A-Z]{1,2}\d{1,2}[A-Z]?)\s?(\d[A-Z]{2})/i;

export function normaliseUkPostcode(input?: string | null): string | null {
  if (!input) return null;
  const m = input.match(UK_POSTCODE_FLEX);
  if (!m) return null;
  const outward = m[1].toUpperCase().replace(/\s+/g, '');
  const inward  = m[2].toUpperCase();
  return `${outward} ${inward}`.replace(/\s+/, ' ');
}

export function extractPostcode(text: string): string | null {
  return normaliseUkPostcode(text);
}

export function parseMoveInDate(text: string): Date | null {
  // handles numeric move-in dates in slash, dash, or dotted day/month/year formats.
  const m = text.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/);
  if (!m) return null;
  const [ , dd, mm, yyyy ] = m.map(Number);
  const d = new Date(yyyy, mm - 1, dd);
  return isNaN(d.getTime()) ? null : d;
}

export function yearsSince(date: Date): number {
  const ms = Date.now() - date.getTime();
  const years = ms / (1000 * 60 * 60 * 24 * 365.25);
  return Math.round(years * 100) / 100;
}

// New helpers for tolerant date parsing and 2dp years
export function yearsFrom(d: Date): number {
  const now = new Date();
  return +(((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24 * 365.25)).toFixed(2));
}

export function parseDmy(s: string): Date | null {
  // supports 08/12/2008 or 8/12/08
  const m = s.match(/^([0-3]?\d)\/([0-1]?\d)\/(\d{2}|\d{4})$/);
  if (!m) return null;
  const [, dd, mm, yy] = m;
  const year = yy.length === 2 ? (Number(yy) + (Number(yy) >= 70 ? 1900 : 2000)) : Number(yy);
  const d = new Date(year, Number(mm) - 1, Number(dd));
  return isNaN(d.getTime()) ? null : d;
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseHousingApplicationText(text: string): HousingApplicationParseResult {
  const policy = getActivePolicyConfig();
  const result: HousingApplicationParseResult = {};

  // Normalize text for parsing
  const normalizedText = text.replace(/\s+/g, ' ').trim();

  // Move-in date tolerant parsing (handles missing space after colon)
  const MOVE_IN_RE = /Date\s+you\s+moved\s+in\s+to\s+this\s+address:\s*([0-3]?\d\/[0-1]?\d\/\d{2,4})/i;
  const moveInM = text.match(MOVE_IN_RE);
  if (moveInM) {
    const d = parseDmy(moveInM[1].trim());
    if (d && !isNaN(d.getTime())) {
      result.moveInDate = formatDateYMD(d);
      result.residenceYears = yearsFrom(d);
    }
  }
  
  // Extract names (robust, line-based)
  const lines = text.split(/\r?\n+/).map(l => l.trim()).filter(Boolean);
  const sanitizeName = (raw: string): string | null => {
    const name = raw.trim();
    if (!name) return null;
    if (/(not\s*entered|n\/a|none|null|undefined)/i.test(name)) return null;
    if (/[0-9@]/.test(name)) return null;
    if (!/^[A-Za-zÀ-ÿ\-\'\s]+$/.test(name)) return null;
    return name.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  };

  const tryExtractLabeled = (labelRegexes: RegExp[]): string | null => {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const rx of labelRegexes) {
        if (rx.test(line)) {
          // Same-line value after separators
          const after = line.replace(rx, '').replace(/[:\-–—]*\s*\**\s*/i, ' ').trim();
          // stop if line contains another label like Surname after the value
          const segment = after.split(/\b(?:Surname|Last\s*name|Family\s*name)\b/i)[0];
          const candidateSame = sanitizeName(segment);
          if (candidateSame) return candidateSame;
          // Next-line value
          const next = (lines[i + 1] ?? '').replace(/^(Surname|Last\s*name|Family\s*name)[:\-–—]*\s*\**\s*$/i, '').trim();
          const candidateNext = sanitizeName(next);
          if (candidateNext) return candidateNext;
        }
      }
    }
    return null;
  };

  const firstRx = [
    /\bfirst\s*name\(s\)?\b\s*\**\s*/i,
    /\bfirst\s*name\b\s*\**\s*/i,
    /\bforename\(s\)?\b\s*\**\s*/i,
    /\bgiven\s*name\(s\)?\b\s*\**\s*/i,
    /\bpersonal\s*details.*first\s*name\(s\)?\b/i,
  ];
  const lastRx = [
    /\bsur\s*name\b\s*\**\s*/i,
    /\blast\s*name\b\s*\**\s*/i,
    /\bfamily\s*name\b\s*\**\s*/i,
  ];

  const f = tryExtractLabeled(firstRx);
  if (f) result.firstName = f;
  const l = tryExtractLabeled(lastRx);
  if (l) result.lastName = l;

  // Fallback: loose regex over full text
  const looseFirst = text.match(/First\s*name(?:\(s\))?[^A-Za-zÀ-ÿ]+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\-\'\s]+?)(?:\s+(?:Surname|Last\s*name)\b|$)/i);
  if (!result.firstName && looseFirst) {
    const v = sanitizeName(looseFirst[1]);
    if (v) result.firstName = v;
  }
  const looseLast = text.match(/(?:Surname|Last\s*name)[^\n\S\r]*[:\-–—]?\s*([^\n]+)/i);
  if (!result.lastName && looseLast) {
    const cleaned = looseLast[1].replace(/^(?:test@|email|e-mail).*$/i, '').trim();
    const v = sanitizeName(cleaned);
    if (v) result.lastName = v;
  }

  // Try to extract postcode via flexible normaliser
  const extracted = normaliseUkPostcode(normalizedText);
  if (extracted) {
    result.currentPostcode = extracted;
  }

  // Extract move-in date and compute precise residency years (fallback)
  if (!result.residenceYears) {
    const moveInDate = parseMoveInDate(normalizedText);
    if (moveInDate) {
      result.moveInDate = formatDateYMD(moveInDate);
      result.residenceYears = yearsSince(moveInDate);
    } else {
      // Try to extract date string for display purposes
      const dateMatch = normalizedText.match(/Date you moved in[^:]*:\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{4})/i);
      if (dateMatch) {
        result.moveInDate = dateMatch[1];
      }
    }
  }

  // Ensure postcode normalization fallback if still missing
  if (!result.currentPostcode) {
    const rawPc = extractPostcode(text) || (text.match(UK_POSTCODE_FLEX)?.[0] ?? null);
    const pcNorm = rawPc ? normaliseUkPostcode(rawPc) : null;
    if (pcNorm) result.currentPostcode = pcNorm;
  }

  const escapedAuthority = policy.councilName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hasAuthorityConnection =
    new RegExp(`Local Connection \\(${escapedAuthority}\\)`, 'i').test(text) ||
    new RegExp(`Do you[^?]*live within ${escapedAuthority}\\?\\s*Yes`, 'i').test(text) ||
    new RegExp(`\\b${escapedAuthority}\\b`, 'i').test(text);
  
  if (hasAuthorityConnection) {
    result.localAuthority = policy.councilName;
  }

  // Extract residence years (only if not already set by move-in date)
  if (!result.residenceYears) {
    const YEARS_RE = new RegExp(`How\\s+long\\s+have\\s+you\\s+lived\\s+in\\s+${escapedAuthority}\\s+continuously\\?\\s*([0-9]+(?:\\.[0-9]+)?)\\s*(?:years?|yrs?)`, 'i');
    const ym = text.match(YEARS_RE);
    if (ym) {
      result.residenceYears = parseFloat(ym[1]);
    }
  }
  // Generic fallbacks if still missing
  if (!result.residenceYears) {
    if (/How long have you lived[^?]*\?\s*Whole life/i.test(text)) {
      result.residenceYears = 20; // Treat "Whole life" as >= 2 years
    } else {
      // Look for years pattern
      const yearsMatch = text.match(/(\d+)\s*years?/i);
      if (yearsMatch) {
        result.residenceYears = parseInt(yearsMatch[1], 10);
      } else {
        // Look for months pattern and convert
        const monthsMatch = text.match(/(\d+)\s*months?/i);
        if (monthsMatch) {
          result.residenceYears = parseInt(monthsMatch[1], 10) / 12;
        }
      }
    }
  }

  // Extract family connection
  const hasFamilyYes = new RegExp(`Do you[^?]*have family[^?]*in ${escapedAuthority}\\?\\s*Yes`, 'i').test(text);
  if (hasFamilyYes) {
    const familyWholeLife = /How long have they lived[^?]*continuously\?\s*(Whole life|5 years|more than 5 years)/i.test(text);
    result.familyConnection = {
      hasFamily: true,
      years: familyWholeLife ? 5 : undefined
    };
  } else {
    result.familyConnection = { hasFamily: false };
  }

  // Extract current address
  const currentAddressMatch = text.match(/Current Address[:\s]*([^]*?)(?:\n\n|Date you moved|$)/i);
  if (currentAddressMatch) {
    result.currentAddress = currentAddressMatch[1].trim().replace(/\s+/g, ' ');
  }

  // Final postcode fallback using flexible normaliser
  if (!result.currentPostcode) {
    const rawPc = extractPostcode(text) || (text.match(UK_POSTCODE_FLEX)?.[0] ?? null);
    result.currentPostcode = rawPc ? normaliseUkPostcode(rawPc) : (result.currentPostcode ?? null);
  }

  // Circumstances and employment tick-box extraction
  const t = text.toLowerCase();

  const threatened = /threatened\s+with\s+homelessness/.test(t);
  const notice = /(served\s+with\s+notice|formal\s+notice)/.test(t);
  if (threatened || notice) {
    result.circumstances = {
      threatenedHomelessness: threatened || result.circumstances?.threatenedHomelessness || false,
      noticeServed: notice || result.circumstances?.noticeServed || false,
    };
  }

  // ----- employment / work connection detection -----
  const EMPLOYED_RE = /\b(employed|employment|working(?:\b|[\s-]*(?:full\s*time|part\s*time))|hours\s*per\s*week\s*: ?\s*\d{1,2})\b/i;
  const UNEMPLOYED_RE = /\b(unemployed|no permanent work|nil income)\b/i;
  const AUTHORITY_WORK_CUES = new RegExp(`\\b${escapedAuthority}\\b`, 'i');
  const WORK_NEARBY_RE = /\b(work|working|employment|employed|employer|job|based|office|contract)\b/i;

  let employment: {
    status: 'employed' | 'unemployed' | 'unknown';
    hoursPerWeek: number | null;
    employer: string | null;
    location: string | null;
  } | null = null;

  let hasWork: true | false | 'unknown' = false;

  const employedHit = EMPLOYED_RE.test(text);
  const unemployedHit = UNEMPLOYED_RE.test(text);
  // Consider authority work cues only when they appear in the same sentence/line as work context terms
  const authorityWorkHit = (() => {
    const segments = text.split(/[\.\n]/);
    for (const seg of segments) {
      if (WORK_NEARBY_RE.test(seg) && AUTHORITY_WORK_CUES.test(seg)) return true;
    }
    return false;
  })();

  // optional hours scrape (more robust)
  let hoursPerWeek: number | null = null;
  const hoursApplicantterns: RegExp[] = [
    /(\d{1,2})\s*(hours|hrs)\s*(per|\/)\s*week/i,
    /(\d{1,2})\s*(hours|hrs)\b[^\n]{0,20}\bweek/i,
    /hours\s*per\s*week\s*: ?\s*(\d{1,2})/i,
  ];
  for (const rx of hoursApplicantterns) {
    const m = text.match(rx);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n)) { hoursPerWeek = n; break; }
    }
  }

  if (employedHit && !unemployedHit) {
    employment = { status: 'employed', hoursPerWeek, employer: null, location: null };
    hasWork = authorityWorkHit ? true : 'unknown';
  } else if (!employedHit && unemployedHit) {
    employment = { status: 'unemployed', hoursPerWeek: null, employer: null, location: null };
    hasWork = false;
  } else if (employedHit && unemployedHit) {
    // Conflicting cues → assume employed but locality unknown
    employment = { status: 'employed', hoursPerWeek, employer: null, location: null };
    hasWork = 'unknown';
  } else {
    // No clear signals
    employment = null;
    hasWork = false;
  }

  // write into result
  result.employment = employment ?? undefined;
  result.workConnection = { hasWork };

  // Optional family connection hint if the document references a relative with a postcode
  const FAMILY_RE = /\b(mother|father|parent|sister|brother|adult\s+child)\b.*\b(bs\d{1,2}\s?\d[a-z]{2})/i;
  if (!result.familyConnection?.hasFamily && FAMILY_RE.test(text)) {
    result.familyConnection = { hasFamily: true };
  }

  return result;
}

/**
 * Helper function to check if we have enough Local Connection data to skip AI
 */
export function hasEnoughLcData(r: HousingApplicationParseResult): boolean {
  const policy = getActivePolicyConfig();
  const inConfiguredAuthority = r.localAuthority?.toLowerCase() === policy.councilName.toLowerCase();
  const residencyOk = !!inConfiguredAuthority
    && (typeof r.residenceYears === "number" && r.residenceYears >= policy.residenceYearsRequired);
  const familyOk = !!r.familyConnection?.hasFamily && !!inConfiguredAuthority;
  const workOk = (r.workConnection?.hasWork === true) && !!inConfiguredAuthority;
  return residencyOk || familyOk || workOk;
}
