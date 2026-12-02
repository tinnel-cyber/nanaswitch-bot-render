export interface EmitXapiParams {
  actorName?: string;
  actorEmail?: string;
  verbId: 'completed' | 'passed' | 'experienced' | 'launched' | 'scored';
  verbLabelFr?: string;
  activityId: string;
  activityName?: string;
  scoreRaw?: number;
  scoreMax?: number;
  success?: boolean;
  completion?: boolean;
}

const VERB_LABELS: Record<EmitXapiParams['verbId'], string> = {
  completed: 'a terminé',
  passed: 'a réussi',
  experienced: 'a consulté',
  launched: 'a lancé',
  scored: 'a obtenu un score sur',
};

export async function emitXapiStatement(params: EmitXapiParams): Promise<void> {
  try {
    const payload: Record<string, any> = {
      actor: {
        name: params.actorName || 'Apprenant NaNa Académie',
        ...(params.actorEmail ? { mbox: `mailto:${params.actorEmail}` } : {}),
      },
      verb: {
        id: `http://adlnet.gov/expapi/verbs/${params.verbId}`,
        display: { fr: params.verbLabelFr || VERB_LABELS[params.verbId] },
      },
      object: {
        id: params.activityId,
        objectType: 'Activity',
        definition: {
          name: { fr: params.activityName || params.activityId },
        },
      },
      timestamp: new Date().toISOString(),
    };

    if (
      params.scoreRaw !== undefined ||
      params.success !== undefined ||
      params.completion !== undefined
    ) {
      const max = params.scoreMax || 100;
      payload.result = {
        ...(params.completion !== undefined ? { completion: params.completion } : {}),
        ...(params.success !== undefined ? { success: params.success } : {}),
        ...(params.scoreRaw !== undefined
          ? {
              score: {
                raw: params.scoreRaw,
                max,
                scaled: Number((params.scoreRaw / max).toFixed(2)),
              },
            }
          : {}),
      };
    }

    await fetch('/api/xapi/statements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking telemetry
  }
}
