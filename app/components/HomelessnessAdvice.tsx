"use client";

interface Props {
  advice: { show: boolean; bullets: string[] }
  onAddEvidence?: () => void
  onGenerateEmail?: () => void
}

export default function HomelessnessAdvice({ advice, onAddEvidence, onGenerateEmail }: Props) {
  if (!advice.show) return null;
  
  return (
    <div className="rounded-2xl border border-yellow-300 bg-yellow-50 p-6 mb-6">
      <h3 className="text-lg font-semibold text-yellow-900 mb-2">
        Urgent: Homelessness Advice
      </h3>
      <p className="text-sm text-yellow-800 mb-4">
        If the client is threatened with homelessness, advise them to contact the relevant local housing advice service as soon as possible.
      </p>
      
      <ul className="list-disc ml-5 mb-4 space-y-1">
        {advice.bullets.map((bullet, i) => (
          <li key={i} className="text-sm text-yellow-900">{bullet}</li>
        ))}
      </ul>
      
      <div className="flex gap-3">
        {onAddEvidence && (
          <button
            type="button"
            onClick={onAddEvidence}
            className="px-4 py-2 bg-yellow-600 text-white rounded-md text-sm hover:bg-yellow-700 transition-colors"
          >
            Add advice evidence item
          </button>
        )}
        {onGenerateEmail && (
          <button
            type="button"
            onClick={onGenerateEmail}
            className="px-4 py-2 bg-yellow-600 text-white rounded-md text-sm hover:bg-yellow-700 transition-colors"
          >
            Generate advice email
          </button>
        )}
      </div>
    </div>
  );
}
