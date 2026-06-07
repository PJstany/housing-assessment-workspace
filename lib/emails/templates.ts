export interface EmailTemplate {
  subject: string
  body: string
}

function plainTextValue(value: string | null | undefined): string {
  return (value || "there").replace(/[<>]/g, "")
}

export function buildHomelessnessAdviceEmail(opts: { clientName?: string | null }): EmailTemplate {
  const name = plainTextValue(opts.clientName);
  
  return {
    subject: "Important: please contact the local housing advice service",
    body: `Hi ${name},

From what you've told us, you may be threatened with homelessness.

Please contact the relevant local housing advice service as soon as possible.

Bring any notice or possession paperwork you have (for example a formal notice notice), plus proof of ID and anything that confirms your current address.

When you have attended, please let us know the date and any reference number so we can update your case.

Kind regards,
[Your team name]`
  };
}

export function buildWorkEvidenceRequestEmail(opts: { clientName?: string | null }): EmailTemplate {
  const name = plainTextValue(opts.clientName);
  
  return {
    subject: "Information needed to confirm local connection (employment)",
    body: `Hi ${name},

To confirm local connection by employment we need:
• Your weekly hours (must be at least 16 hours per week on average), and
• The postcode of your workplace or confirmation of the authority area where you work.

Please reply with:
1) Your typical hours per week, and
2) Your workplace postcode, or a short note confirming the authority area where you work.

Kind regards,
[Your team name]`
  };
}
