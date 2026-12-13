export interface DiagnosticScoringAnswer {
  questionCode: string;
  scorePoints: number | null;
  signalCode: string | null;
}

type DimensionBand = 'LOW' | 'EMERGING' | 'NOTABLE' | 'STRONG';

type RoutingStatus =
  | 'SELECTED'
  | 'AMBIGUOUS'
  | 'NO_CLEAR_PATTERN'
  | 'INSUFFICIENT_EVIDENCE';

interface DimensionResult {
  averageScore: number | null;
  index: number | null;
  band: DimensionBand | null;
  answeredCount: number;
  requiredCount: number;
  complete: boolean;
}

interface PatternCandidate {
  patternCode: string;
  directEvidence: string[];
  supportingEvidence: string[];
  directCount: number;
  directAverage: number;
  corroboratedByPriority: boolean;
}

const roundOne = (value: number): number =>
  Math.round(value * 10) / 10;

function getBand(index: number): DimensionBand {
  if (index < 25) return 'LOW';
  if (index < 50) return 'EMERGING';
  if (index < 75) return 'NOTABLE';
  return 'STRONG';
}

function createDimension(
  questionCodes: string[],
  scores: Map<string, number>,
): DimensionResult {
  const values = questionCodes
    .map((code) => scores.get(code))
    .filter((value): value is number => value !== undefined);

  if (values.length === 0) {
    return {
      averageScore: null,
      index: null,
      band: null,
      answeredCount: 0,
      requiredCount: questionCodes.length,
      complete: false,
    };
  }

  const averageScore =
    values.reduce((total, value) => total + value, 0) / values.length;

  const index = roundOne((averageScore / 3) * 100);

  return {
    averageScore: roundOne(averageScore),
    index,
    band: getBand(index),
    answeredCount: values.length,
    requiredCount: questionCodes.length,
    complete: values.length === questionCodes.length,
  };
}

function createCandidate(
  patternCode: string,
  directEvidence: string[],
  supportingEvidence: string[],
  prioritySignal: string | null,
  prioritySignals: string[],
  scores: Map<string, number>,
): PatternCandidate {
  const directValues = directEvidence
    .map((code) => scores.get(code))
    .filter((value): value is number => value !== undefined);

  return {
    patternCode,
    directEvidence,
    supportingEvidence,
    directCount: directEvidence.length,
    directAverage:
      directValues.length > 0
        ? roundOne(
            directValues.reduce((sum, value) => sum + value, 0) /
              directValues.length,
          )
        : 0,
    corroboratedByPriority:
      prioritySignal !== null &&
      prioritySignals.includes(prioritySignal),
  };
}

export function scoreCoreResponses(
  answers: DiagnosticScoringAnswer[],
) {
  const answerByCode = new Map(
    answers.map((answer) => [answer.questionCode, answer]),
  );

  const scores = new Map<string, number>();

  for (const answer of answers) {
    if (
      answer.scorePoints !== null &&
      Number.isInteger(answer.scorePoints) &&
      answer.scorePoints >= 0 &&
      answer.scorePoints <= 3
    ) {
      scores.set(answer.questionCode, answer.scorePoints);
    }
  }

  const q1 = scores.get('CORE_Q01');
  const q2 = scores.get('CORE_Q02');
  const q3 = scores.get('CORE_Q03');
  const q4 = scores.get('CORE_Q04');
  const q5 = scores.get('CORE_Q05');
  const q6 = scores.get('CORE_Q06');
  const q7 = scores.get('CORE_Q07');
  const q8 = scores.get('CORE_Q08');
  const q9 = scores.get('CORE_Q09');

  const prioritySignal =
    answerByCode.get('CORE_Q10')?.signalCode ?? null;

  const dimensions = {
    directionClarity: createDimension(['CORE_Q01'], scores),
    decisionAndCommitment: createDimension(
      ['CORE_Q02', 'CORE_Q06'],
      scores,
    ),
    executionAndFollowThrough: createDimension(
      ['CORE_Q03'],
      scores,
    ),
    consistencyAndSelfRegulation: createDimension(
      ['CORE_Q08'],
      scores,
    ),
    appliedLearning: createDimension(['CORE_Q04'], scores),
    confidenceAndResilience: createDimension(
      ['CORE_Q05', 'CORE_Q07', 'CORE_Q09'],
      scores,
    ),
  };

  const candidates: PatternCandidate[] = [];

  // Direction uncertainty: Q1 C/D, or Q2 D.
  const directionDirect: string[] = [];
  if (q1 !== undefined && q1 >= 2) directionDirect.push('CORE_Q01');
  if (q2 === 3) directionDirect.push('CORE_Q02');

  if (directionDirect.length > 0) {
    candidates.push(
      createCandidate(
        'DIRECTION_UNCERTAINTY',
        directionDirect,
        q1 !== undefined && q1 >= 2 && q2 === 2
          ? ['CORE_Q02']
          : [],
        prioritySignal,
        ['PRIORITY_DIRECTION'],
        scores,
      ),
    );
  }

  // Tutorial-to-practice: Q4 C/D.
  if (q4 !== undefined && q4 >= 2) {
    candidates.push(
      createCandidate(
        'TUTORIAL_TO_PRACTICE',
        ['CORE_Q04'],
        q7 === 2 ? ['CORE_Q07'] : [],
        prioritySignal,
        ['PRIORITY_APPLIED_LEARNING'],
        scores,
      ),
    );
  }

  // Overthinking: Q2 C/D together with Q3 C/D.
  if (
    q2 !== undefined &&
    q2 >= 2 &&
    q3 !== undefined &&
    q3 >= 2
  ) {
    candidates.push(
      createCandidate(
        'OVERTHINKING_AND_DECISION_DELAY',
        ['CORE_Q02', 'CORE_Q03'],
        [],
        prioritySignal,
        ['PRIORITY_DECISION_DELAY'],
        scores,
      ),
    );
  }

  // Motivation-dependent consistency: Q8 C/D with Q3 C/D.
  if (
    q8 !== undefined &&
    q8 >= 2 &&
    q3 !== undefined &&
    q3 >= 2
  ) {
    candidates.push(
      createCandidate(
        'MOTIVATION_DEPENDENT_CONSISTENCY',
        ['CORE_Q08', 'CORE_Q03'],
        [],
        prioritySignal,
        ['PRIORITY_CONSISTENCY_OR_EXECUTION'],
        scores,
      ),
    );
  }

  // Social comparison: Q5 C/D.
  if (q5 !== undefined && q5 >= 2) {
    candidates.push(
      createCandidate(
        'SOCIAL_COMPARISON',
        ['CORE_Q05'],
        [],
        prioritySignal,
        ['PRIORITY_SOCIAL_COMPARISON'],
        scores,
      ),
    );
  }

  // Fear of failure/evaluation: Q7 D and/or Q9 D.
  const fearDirect: string[] = [];
  if (q7 === 3) fearDirect.push('CORE_Q07');
  if (q9 === 3) fearDirect.push('CORE_Q09');

  if (fearDirect.length > 0) {
    candidates.push(
      createCandidate(
        'FEAR_OF_FAILURE_AND_EVALUATION',
        fearDirect,
        q5 === 3 ? ['CORE_Q05'] : [],
        prioritySignal,
        ['PRIORITY_FEAR_OF_FAILURE'],
        scores,
      ),
    );
  }

  // Scattered priorities: Q6 C/D.
  if (q6 !== undefined && q6 >= 2) {
    candidates.push(
      createCandidate(
        'SCATTERED_PRIORITIES',
        ['CORE_Q06'],
        q3 !== undefined && q3 >= 2 ? ['CORE_Q03'] : [],
        prioritySignal,
        ['PRIORITY_SCATTERED_PRIORITIES'],
        scores,
      ),
    );
  }

  // External-guidance dependence: Q7 C, not Q7 D.
  if (q7 === 2) {
    candidates.push(
      createCandidate(
        'EXTERNAL_GUIDANCE_DEPENDENCE',
        ['CORE_Q07'],
        q4 !== undefined && q4 >= 2 ? ['CORE_Q04'] : [],
        prioritySignal,
        ['PRIORITY_EXTERNAL_GUIDANCE'],
        scores,
      ),
    );
  }

  // Quick-results seeking: Q9 C specifically.
  if (q9 === 2) {
    candidates.push(
      createCandidate(
        'QUICK_RESULTS_SHORTCUT_SEEKING',
        ['CORE_Q09'],
        q4 !== undefined && q4 >= 2 ? ['CORE_Q04'] : [],
        prioritySignal,
        ['PRIORITY_QUICK_RESULTS'],
        scores,
      ),
    );
  }

  // Goal-to-action gap: Q3 C/D with Q8 C/D.
  if (
    q3 !== undefined &&
    q3 >= 2 &&
    q8 !== undefined &&
    q8 >= 2
  ) {
    candidates.push(
      createCandidate(
        'GOAL_TO_ACTION_EXECUTION_GAP',
        ['CORE_Q03', 'CORE_Q08'],
        [],
        prioritySignal,
        ['PRIORITY_CONSISTENCY_OR_EXECUTION'],
        scores,
      ),
    );
  }

  let routingStatus: RoutingStatus = 'NO_CLEAR_PATTERN';
  let selectedFollowUpCode: string | null = null;
  let routingNote: string | null = null;

  const answeredScoredCount = scores.size;

  if (answeredScoredCount === 0) {
    routingStatus = 'INSUFFICIENT_EVIDENCE';
    routingNote = 'No scored core responses were supplied.';
  } else {
    // Resolve the motivation-versus-execution overlap using direct evidence.
    const hasMotivation = candidates.some(
      (item) =>
        item.patternCode === 'MOTIVATION_DEPENDENT_CONSISTENCY',
    );
    const hasGoalAction = candidates.some(
      (item) =>
        item.patternCode === 'GOAL_TO_ACTION_EXECUTION_GAP',
    );

    if (hasMotivation && hasGoalAction && q8 !== undefined && q3 !== undefined) {
      if (q8 > q3) {
        const index = candidates.findIndex(
          (item) =>
            item.patternCode === 'GOAL_TO_ACTION_EXECUTION_GAP',
        );
        candidates.splice(index, 1);
      } else if (q3 > q8) {
        const index = candidates.findIndex(
          (item) =>
            item.patternCode === 'MOTIVATION_DEPENDENT_CONSISTENCY',
        );
        candidates.splice(index, 1);
      }
    }

    // Resolve tutorial-versus-guidance overlap conservatively.
    const tutorialIndex = candidates.findIndex(
      (item) => item.patternCode === 'TUTORIAL_TO_PRACTICE',
    );
    const guidanceIndex = candidates.findIndex(
      (item) => item.patternCode === 'EXTERNAL_GUIDANCE_DEPENDENCE',
    );

    if (tutorialIndex !== -1 && guidanceIndex !== -1) {
      if (q4 !== undefined && q7 !== undefined && q4 > q7) {
        candidates.splice(guidanceIndex, 1);
      } else if (
        q4 !== undefined &&
        q7 !== undefined &&
        q7 > q4 &&
        prioritySignal === 'PRIORITY_EXTERNAL_GUIDANCE'
      ) {
        candidates.splice(tutorialIndex, 1);
      } else if (q4 === q7 && prioritySignal === 'PRIORITY_APPLIED_LEARNING') {
        candidates.splice(guidanceIndex, 1);
      } else if (q4 === q7 && prioritySignal === 'PRIORITY_EXTERNAL_GUIDANCE') {
        candidates.splice(tutorialIndex, 1);
      } else {
        routingStatus = 'AMBIGUOUS';
        routingNote =
          'Tutorial-to-practice and external-guidance evidence overlap; the available answers do not safely distinguish them.';
      }
    }

    if (routingStatus !== 'AMBIGUOUS' && candidates.length === 0) {
      routingStatus = 'NO_CLEAR_PATTERN';
    } else if (routingStatus !== 'AMBIGUOUS' && candidates.length > 0) {
      const ranked = [...candidates].sort((a, b) => {
        if (b.directCount !== a.directCount) {
          return b.directCount - a.directCount;
        }

        if (b.directAverage !== a.directAverage) {
          return b.directAverage - a.directAverage;
        }

        return (
          b.supportingEvidence.length - a.supportingEvidence.length
        );
      });

      const strongest = ranked[0];

      const tied = ranked.filter(
        (item) =>
          item.directCount === strongest.directCount &&
          item.directAverage === strongest.directAverage &&
          item.supportingEvidence.length ===
            strongest.supportingEvidence.length,
      );

      if (tied.length === 1) {
        selectedFollowUpCode = strongest.patternCode;
        routingStatus = 'SELECTED';
      } else {
        const corroborated = tied.filter(
          (item) => item.corroboratedByPriority,
        );

        if (corroborated.length === 1) {
          selectedFollowUpCode = corroborated[0].patternCode;
          routingStatus = 'SELECTED';
          routingNote =
            'The priority answer corroborated one of the equally strong direct-evidence candidates.';
        } else {
          routingStatus = 'AMBIGUOUS';
          routingNote =
            'Multiple patterns have similarly strong direct evidence; no follow-up set was forced.';
        }
      }
    }
  }

  return {
    algorithmVersion: 'ASTRA_CORE_ROUTING_V1',
    answeredScoredCount,
    scoredQuestionCount: 9,
    dimensions,
    prioritySignal,
    candidates: candidates.map((item) => ({
      patternCode: item.patternCode,
      directEvidence: item.directEvidence,
      supportingEvidence: item.supportingEvidence,
      corroboratedByPriority: item.corroboratedByPriority,
    })),
    routing: {
      status: routingStatus,
      selectedFollowUpCode,
      candidatePatternCodes: candidates.map(
        (item) => item.patternCode,
      ),
      note: routingNote,
    },
  };
}

export function scoreFollowUpResponses(
  answers: DiagnosticScoringAnswer[],
) {
  const scoredAnswers = answers.filter(
    (answer) =>
      answer.scorePoints !== null &&
      Number.isInteger(answer.scorePoints) &&
      answer.scorePoints >= 0 &&
      answer.scorePoints <= 3,
  );

  const scoredCount = scoredAnswers.length;
  const minimumRequired = 4;
  const complete = scoredCount >= minimumRequired;

  if (!complete) {
    return {
      algorithmVersion: 'ASTRA_FOLLOW_UP_SCORING_V1',
      complete: false,
      scoredAnsweredCount: scoredCount,
      minimumRequired,
      averageScore: null,
      index: null,
      band: null,
      confidenceLevel: 'LOW' as const,
      evidenceQuestionCodes: scoredAnswers.map(
        (answer) => answer.questionCode,
      ),
      consistencyStatus: 'NOT_EVALUATED' as const,
    };
  }

  const total = scoredAnswers.reduce(
    (sum, answer) => sum + (answer.scorePoints as number),
    0,
  );

  const averageScore = roundOne(total / scoredCount);
  const index = roundOne((averageScore / 3) * 100);

  return {
    algorithmVersion: 'ASTRA_FOLLOW_UP_SCORING_V1',
    complete: true,
    scoredAnsweredCount: scoredCount,
    minimumRequired,
    averageScore,
    index,
    band: getBand(index),
    confidenceLevel: 'MODERATE' as const,
    evidenceQuestionCodes: scoredAnswers.map(
      (answer) => answer.questionCode,
    ),
    consistencyStatus: 'NOT_EVALUATED' as const,
  };
}
