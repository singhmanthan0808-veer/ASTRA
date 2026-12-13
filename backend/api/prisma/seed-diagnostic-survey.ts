import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is missing. Check backend/api/.env.');
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const seed = {
  "surveyCode": "ASTRA_STUDENT_DIAGNOSTIC",
  "version": 2,
  "title": "ASTRA Student Diagnostic Survey",
  "description": "We want to understand how you currently learn, make decisions, and work toward your goals so ASTRA can recommend a more useful learning path. There are no right or wrong answers. Answer based on recent behaviour, usually the past 30 days or four weeks. Choose the option that best reflects what you have actually done. You may skip a question or correct an answer. These responses are educational self-reflection signals, not diagnoses or permanent descriptions.",
  "questions": [
    {
      "code": "CORE_Q01",
      "prompt": "How clear is your main learning or career direction right now?",
      "questionType": "SINGLE_CHOICE",
      "position": 1,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I can name a direction I want to pursue and explain why it interests me.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "DIRECTION_CLARITY"
        },
        {
          "value": "B",
          "label": "I have two or three options, and one is currently my leading choice.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "DIRECTION_CLARITY"
        },
        {
          "value": "C",
          "label": "I have several options, but I have not chosen a main priority.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "DIRECTION_CLARITY"
        },
        {
          "value": "D",
          "label": "I do not currently know which direction I want to pursue.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "DIRECTION_CLARITY"
        }
      ]
    },
    {
      "code": "CORE_Q02",
      "prompt": "When you need to choose between learning paths or career options, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 2,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I compare the important factors, make a choice, and move forward.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "B",
          "label": "I gather information first, then make a decision within a reasonable time.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "C",
          "label": "I keep comparing options even after I have enough information to choose.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "D",
          "label": "I delay choosing or keep changing direction because I worry about choosing incorrectly.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "DECISION_COMMITMENT"
        }
      ]
    },
    {
      "code": "CORE_Q03",
      "prompt": "During the past 30 days, how often did you turn a goal into a specific task and start it within the next two days?",
      "questionType": "SINGLE_CHOICE",
      "position": 3,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Almost every time.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "EXECUTION_FOLLOW_THROUGH"
        },
        {
          "value": "B",
          "label": "More often than not.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "EXECUTION_FOLLOW_THROUGH"
        },
        {
          "value": "C",
          "label": "Only occasionally.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "EXECUTION_FOLLOW_THROUGH"
        },
        {
          "value": "D",
          "label": "Rarely or never.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "EXECUTION_FOLLOW_THROUGH"
        }
      ]
    },
    {
      "code": "CORE_Q04",
      "prompt": "During the past 30 days, after learning a new concept, how often did you try to use it without simply copying a tutorial step by step?",
      "questionType": "SINGLE_CHOICE",
      "position": 4,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Usually; I try it in exercises, experiments, or projects.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "APPLIED_LEARNING"
        },
        {
          "value": "B",
          "label": "Sometimes; I practise after I understand the explanation.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "APPLIED_LEARNING"
        },
        {
          "value": "C",
          "label": "Rarely; I usually move to another lesson or resource.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "APPLIED_LEARNING"
        },
        {
          "value": "D",
          "label": "Almost never; I mainly watch, read, or follow instructions.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "APPLIED_LEARNING"
        }
      ]
    },
    {
      "code": "CORE_Q05",
      "prompt": "When you see another student achieving something you also want, what usually happens to your focus?",
      "questionType": "SINGLE_CHOICE",
      "position": 5,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I may learn from them, then return to my own plan.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "B",
          "label": "I compare briefly, but it does not affect my work for long.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "C",
          "label": "I often feel behind and find it harder to focus on my own work.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "D",
          "label": "I feel discouraged or start doubting my direction, and my work is affected.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "CONFIDENCE_RESILIENCE"
        }
      ]
    },
    {
      "code": "CORE_Q06",
      "prompt": "When a new skill, course, or opportunity catches your attention, how often does it pull you away from your current priority?",
      "questionType": "SINGLE_CHOICE",
      "position": 6,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely; I note it for later and stay with my current priority.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "B",
          "label": "Sometimes; I review it before deciding whether to make a change.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "C",
          "label": "Often; I add it to my current goals, even when my time is limited.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "DECISION_COMMITMENT"
        },
        {
          "value": "D",
          "label": "Very often; I switch focus and leave earlier goals unfinished.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "DECISION_COMMITMENT"
        }
      ]
    },
    {
      "code": "CORE_Q07",
      "prompt": "When you get stuck on a problem and there are no step-by-step instructions, what do you usually do first?",
      "questionType": "SINGLE_CHOICE",
      "position": 7,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Break it down, experiment, and use resources to find a solution.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "B",
          "label": "Try for a while, then ask a specific question or seek targeted guidance.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "C",
          "label": "Wait for someone to show me the steps before I continue.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "D",
          "label": "Avoid the problem because I doubt that I can solve it.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "CONFIDENCE_RESILIENCE"
        }
      ]
    },
    {
      "code": "CORE_Q08",
      "prompt": "Over the past four weeks, how consistently have you followed a realistic learning routine that you set for yourself?",
      "questionType": "SINGLE_CHOICE",
      "position": 8,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I followed it in all or almost all four weeks.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "CONSISTENCY_SELF_REGULATION"
        },
        {
          "value": "B",
          "label": "I followed it in about three of the four weeks.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "CONSISTENCY_SELF_REGULATION"
        },
        {
          "value": "C",
          "label": "I followed it in only one or two weeks.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "CONSISTENCY_SELF_REGULATION"
        },
        {
          "value": "D",
          "label": "I did not follow a consistent routine in any of the four weeks.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "CONSISTENCY_SELF_REGULATION"
        }
      ]
    },
    {
      "code": "CORE_Q09",
      "prompt": "When progress is slower than you expected or your first attempt does not work, what do you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 9,
      "stage": "CORE",
      "patternCode": null,
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Review what happened, adjust my approach, and continue.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "B",
          "label": "Take a short pause, then return to the task.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "C",
          "label": "Switch to another method or goal mainly because it seems faster or easier.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "CONFIDENCE_RESILIENCE"
        },
        {
          "value": "D",
          "label": "Lose momentum and delay or abandon the task for a long time.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "CONFIDENCE_RESILIENCE"
        }
      ]
    },
    {
      "code": "CORE_Q10",
      "prompt": "Which one issue is currently creating the biggest difficulty in your learning progress?",
      "questionType": "SINGLE_CHOICE",
      "position": 10,
      "stage": "CORE",
      "patternCode": null,
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Choosing a direction or deciding what to focus on.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "PRIORITY_DIRECTION"
        },
        {
          "value": "B",
          "label": "Thinking about decisions for too long.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "PRIORITY_DECISION_DELAY"
        },
        {
          "value": "C",
          "label": "Learning concepts but not applying them in practice.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "PRIORITY_APPLIED_LEARNING"
        },
        {
          "value": "D",
          "label": "Staying consistent and following through.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "PRIORITY_CONSISTENCY_OR_EXECUTION"
        },
        {
          "value": "E",
          "label": "Managing too many interests or priorities.",
          "position": 5,
          "scorePoints": null,
          "signalCode": "PRIORITY_SCATTERED_PRIORITIES"
        },
        {
          "value": "F",
          "label": "Fear of making mistakes, failing, or being judged.",
          "position": 6,
          "scorePoints": null,
          "signalCode": "PRIORITY_FEAR_OF_FAILURE"
        },
        {
          "value": "G",
          "label": "Comparing my progress with other students.",
          "position": 7,
          "scorePoints": null,
          "signalCode": "PRIORITY_SOCIAL_COMPARISON"
        },
        {
          "value": "H",
          "label": "Not knowing how to proceed without guidance.",
          "position": 8,
          "scorePoints": null,
          "signalCode": "PRIORITY_EXTERNAL_GUIDANCE"
        },
        {
          "value": "I",
          "label": "Looking for quick results or frequently changing methods.",
          "position": 9,
          "scorePoints": null,
          "signalCode": "PRIORITY_QUICK_RESULTS"
        },
        {
          "value": "J",
          "label": "External constraints such as time, workload, money, or access to resources.",
          "position": 10,
          "scorePoints": null,
          "signalCode": "PRIORITY_EXTERNAL_CONSTRAINTS"
        },
        {
          "value": "K",
          "label": "Something else / I am not sure.",
          "position": 11,
          "scorePoints": null,
          "signalCode": "PRIORITY_OTHER_OR_UNSURE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q01",
      "prompt": "What makes it hardest to choose one direction at the moment?",
      "questionType": "SINGLE_CHOICE",
      "position": 11,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I have a short list and need a way to compare it.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q01"
        },
        {
          "value": "B",
          "label": "I do not know enough about the available fields and roles.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q01"
        },
        {
          "value": "C",
          "label": "I worry that I may choose a path with poor opportunities or long-term prospects.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q01"
        },
        {
          "value": "D",
          "label": "I do not yet know what genuinely interests or suits me.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q01"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q02",
      "prompt": "When you discover a new field that interests you, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 12,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I note it for later and continue with my current plan.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "B",
          "label": "I explore it briefly, then decide whether it fits my priorities.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "C",
          "label": "I start questioning my current choice and slow down my progress.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "D",
          "label": "I often switch my main focus to the new field.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q03",
      "prompt": "How do you currently narrow down your options?",
      "questionType": "SINGLE_CHOICE",
      "position": 13,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I use clear criteria such as interest, skills, role, and realistic next steps.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "B",
          "label": "I ask for advice and compare a few options before deciding.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "C",
          "label": "I continue researching and adding options without removing many.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "D",
          "label": "I struggle to reduce the options to even a short list.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q04",
      "prompt": "How long have you felt unsure about your main direction?",
      "questionType": "SINGLE_CHOICE",
      "position": 14,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Less than one month.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "B",
          "label": "One to three months.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "C",
          "label": "More than three months, up to six months.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "D",
          "label": "More than six months.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q05",
      "prompt": "How has this uncertainty affected what you actually do each week?",
      "questionType": "SINGLE_CHOICE",
      "position": 15,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "It has little effect; I continue making progress.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "B",
          "label": "It sometimes slows my work, but I still complete planned tasks.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "C",
          "label": "I spend more time researching or comparing than doing.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        },
        {
          "value": "D",
          "label": "I feel stuck and make very little progress.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_DIRECTION_UNCERTAINTY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_DIRECTION_UNCERTAINTY_Q06",
      "prompt": "Which support would help you make a useful next decision?",
      "questionType": "SINGLE_CHOICE",
      "position": 16,
      "stage": "FOLLOW_UP",
      "patternCode": "DIRECTION_UNCERTAINTY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A comparison framework for a small number of options.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q06"
        },
        {
          "value": "B",
          "label": "Real examples of roles, projects, and day-to-day work.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q06"
        },
        {
          "value": "C",
          "label": "A short, low-risk project or experience to test an interest.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q06"
        },
        {
          "value": "D",
          "label": "A guided conversation to identify my interests and priorities.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_DIRECTION_UNCERTAINTY_Q06"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q01",
      "prompt": "After completing a lesson or tutorial section, how often do you practise the concept on your own?",
      "questionType": "SINGLE_CHOICE",
      "position": 17,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Almost always.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "B",
          "label": "Often, but not after every lesson.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "C",
          "label": "Occasionally; I usually continue to the next lesson.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "D",
          "label": "Rarely or never.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q02",
      "prompt": "When a project requires you to adapt something you learned, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 18,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I try an approach and learn from the result.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "B",
          "label": "I use my notes or documentation, then try it myself.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "C",
          "label": "I search for a tutorial showing almost the exact same project.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "D",
          "label": "I stop because I cannot proceed without someone showing each step.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q03",
      "prompt": "Before attempting a concept independently, how many resources do you commonly go through?",
      "questionType": "SINGLE_CHOICE",
      "position": 19,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "One main resource, then I practise.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "B",
          "label": "Two resources if I need another explanation.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "C",
          "label": "Several resources before I feel ready to try.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "D",
          "label": "I keep switching between resources and may not reach the practice stage.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q04",
      "prompt": "What is the main reason you postpone starting a project?",
      "questionType": "SINGLE_CHOICE",
      "position": 20,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I usually start; choosing a suitable project is not a major issue.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_TUTORIAL_TO_PRACTICE_Q04"
        },
        {
          "value": "B",
          "label": "I am not sure what project would match my current level.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_TUTORIAL_TO_PRACTICE_Q04"
        },
        {
          "value": "C",
          "label": "I feel I need to learn more before attempting it.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_TUTORIAL_TO_PRACTICE_Q04"
        },
        {
          "value": "D",
          "label": "I lack confidence or feel unable to build without complete instructions.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_TUTORIAL_TO_PRACTICE_Q04"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q05",
      "prompt": "During the past 30 days, how was your learning time divided between consuming content and practising/building?",
      "questionType": "SINGLE_CHOICE",
      "position": 21,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I spent more time practising or building.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "B",
          "label": "I spent roughly equal time on content and practice.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "C",
          "label": "I spent much more time on content than practice.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "D",
          "label": "Almost all my time went into watching, reading, or following lessons.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_TUTORIAL_TO_PRACTICE_Q06",
      "prompt": "What best describes your practical work during the past 30 days?",
      "questionType": "SINGLE_CHOICE",
      "position": 22,
      "stage": "FOLLOW_UP",
      "patternCode": "TUTORIAL_TO_PRACTICE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I completed at least one small independent exercise or project.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "B",
          "label": "I made progress on a project that is still in progress.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "C",
          "label": "I started practical work but did not complete or continue it.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        },
        {
          "value": "D",
          "label": "I did not start any practical work.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_TUTORIAL_TO_PRACTICE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q01",
      "prompt": "After you have enough information to take a reasonable next step, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 23,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I decide and take the next step.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "B",
          "label": "I do one final check, then act.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "C",
          "label": "I continue comparing or researching even when little new information is appearing.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "D",
          "label": "I postpone the decision because I do not feel certain enough.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q02",
      "prompt": "Which thought most often keeps you from deciding?",
      "questionType": "SINGLE_CHOICE",
      "position": 24,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I need to confirm one or two practical details.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q02"
        },
        {
          "value": "B",
          "label": "I may be missing a better option.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q02"
        },
        {
          "value": "C",
          "label": "A wrong choice could waste my time or affect my future.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q02"
        },
        {
          "value": "D",
          "label": "I cannot tell which option is right, so I keep going in circles.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q02"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q03",
      "prompt": "How often do you change a plan without receiving important new information or facing a real change in circumstances?",
      "questionType": "SINGLE_CHOICE",
      "position": 25,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "B",
          "label": "Occasionally.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "C",
          "label": "Often.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "D",
          "label": "Very often; changing the plan can replace doing the work.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q04",
      "prompt": "What level of certainty do you usually feel you need before starting?",
      "questionType": "SINGLE_CHOICE",
      "position": 26,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I need to understand the first step; I can learn the rest as I go.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "B",
          "label": "I prefer a clear basic plan.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "C",
          "label": "I want strong confidence that my approach will work.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "D",
          "label": "I wait for near-complete certainty, which is difficult to achieve.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q05",
      "prompt": "When you postpone an important task, how quickly do you usually restart it?",
      "questionType": "SINGLE_CHOICE",
      "position": 27,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "At the next planned opportunity.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "B",
          "label": "Within a few days.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "C",
          "label": "After repeated reminders or another round of planning.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        },
        {
          "value": "D",
          "label": "I may leave it unfinished for weeks or abandon it.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_OVERTHINKING_AND_DECISION_DELAY_Q06",
      "prompt": "What would help you move from analysis to action?",
      "questionType": "SINGLE_CHOICE",
      "position": 28,
      "stage": "FOLLOW_UP",
      "patternCode": "OVERTHINKING_AND_DECISION_DELAY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A decision deadline and a clear next task.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q06"
        },
        {
          "value": "B",
          "label": "A small experiment that lets me test an option.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q06"
        },
        {
          "value": "C",
          "label": "A trusted person to review my reasoning once.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q06"
        },
        {
          "value": "D",
          "label": "Clearer information about the risks and likely outcomes.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_OVERTHINKING_AND_DECISION_DELAY_Q06"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q01",
      "prompt": "What most often gets you to begin working on a learning goal?",
      "questionType": "SINGLE_CHOICE",
      "position": 29,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A routine or time I have already set aside.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q01"
        },
        {
          "value": "B",
          "label": "A planned milestone or deadline.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q01"
        },
        {
          "value": "C",
          "label": "A burst of interest or motivation.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q01"
        },
        {
          "value": "D",
          "label": "Pressure, guilt, or worry that I am falling behind.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q01"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q02",
      "prompt": "When your initial excitement about a goal fades, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 30,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I continue because the work is part of my routine.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "B",
          "label": "I slow down but keep making some progress.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "C",
          "label": "I struggle to continue unless motivation returns.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "D",
          "label": "I usually stop and wait until I feel motivated again.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q03",
      "prompt": "If you miss one planned learning session, what usually happens next?",
      "questionType": "SINGLE_CHOICE",
      "position": 31,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I return at the next planned session.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "B",
          "label": "I adjust the schedule and resume within a few days.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "C",
          "label": "I find it difficult to regain momentum.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "D",
          "label": "One missed session often turns into a long break.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q04",
      "prompt": "How do you usually decide when to work on your learning goals?",
      "questionType": "SINGLE_CHOICE",
      "position": 32,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I have a realistic schedule with specific times.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "B",
          "label": "I have planned time blocks, but I change them frequently.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "C",
          "label": "I work when I find free time or remember.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "D",
          "label": "I mostly work when I feel motivated or under pressure.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q05",
      "prompt": "What most often interrupts your routine?",
      "questionType": "SINGLE_CHOICE",
      "position": 33,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Unexpected responsibilities or limited available time.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q05"
        },
        {
          "value": "B",
          "label": "A schedule that is too demanding to maintain.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q05"
        },
        {
          "value": "C",
          "label": "Distractions or difficulty getting started.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q05"
        },
        {
          "value": "D",
          "label": "Loss of interest or waiting for motivation.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_MOTIVATION_DEPENDENT_CONSISTENCY_Q05"
        }
      ]
    },
    {
      "code": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY_Q06",
      "prompt": "In how many of the past four weeks did you meet the minimum learning routine you had intended to follow?",
      "questionType": "SINGLE_CHOICE",
      "position": 34,
      "stage": "FOLLOW_UP",
      "patternCode": "MOTIVATION_DEPENDENT_CONSISTENCY",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "All four weeks.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "B",
          "label": "Three weeks.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "C",
          "label": "One or two weeks.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        },
        {
          "value": "D",
          "label": "None of the four weeks.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_MOTIVATION_DEPENDENT_CONSISTENCY"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q01",
      "prompt": "When you see a peer achieve something you want, what is your most common reaction?",
      "questionType": "SINGLE_CHOICE",
      "position": 35,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I identify something useful I can learn from them.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "B",
          "label": "I feel some comparison, then return to my own work.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "C",
          "label": "I start feeling behind and question my progress.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "D",
          "label": "I feel discouraged or doubt whether I can achieve something similar.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q02",
      "prompt": "How often do thoughts about being ahead of or behind other students return while you are working?",
      "questionType": "SINGLE_CHOICE",
      "position": 36,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely or never.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "B",
          "label": "Sometimes, but I can move on quickly.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "C",
          "label": "Often, and they interrupt my focus.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "D",
          "label": "Very often; they dominate my thoughts or decisions.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q03",
      "prompt": "How much does comparison affect your ability to complete your planned work?",
      "questionType": "SINGLE_CHOICE",
      "position": 37,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "It does not affect my work.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "B",
          "label": "It affects me briefly, but I still complete most tasks.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "C",
          "label": "It regularly reduces my focus or work time.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "D",
          "label": "It often causes me to delay, avoid, or change my work.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q04",
      "prompt": "When you feel behind, what do you most often do next?",
      "questionType": "SINGLE_CHOICE",
      "position": 38,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Choose one realistic improvement and work on it.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "B",
          "label": "Review my plan and make a manageable adjustment.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "C",
          "label": "Add several new tasks to catch up quickly.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "D",
          "label": "Feel overwhelmed and struggle to start.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q05",
      "prompt": "How often do other people’s achievements influence your learning or career decisions?",
      "questionType": "SINGLE_CHOICE",
      "position": 39,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "B",
          "label": "Sometimes, after considering whether the information is relevant to me.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "C",
          "label": "Often; I question my current plan after seeing others succeed.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        },
        {
          "value": "D",
          "label": "Very often; I feel pressure to follow whichever path looks most successful.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SOCIAL_COMPARISON"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SOCIAL_COMPARISON_Q06",
      "prompt": "What would help you return your attention to your own progress?",
      "questionType": "SINGLE_CHOICE",
      "position": 40,
      "stage": "FOLLOW_UP",
      "patternCode": "SOCIAL_COMPARISON",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A personal progress record and milestones.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_SOCIAL_COMPARISON_Q06"
        },
        {
          "value": "B",
          "label": "A realistic plan based on my current level and available time.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_SOCIAL_COMPARISON_Q06"
        },
        {
          "value": "C",
          "label": "Examples of different valid career and learning paths.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_SOCIAL_COMPARISON_Q06"
        },
        {
          "value": "D",
          "label": "A break from comparison-heavy feeds or conversations.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_SOCIAL_COMPARISON_Q06"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q01",
      "prompt": "What concerns you most when starting something challenging?",
      "questionType": "SINGLE_CHOICE",
      "position": 41,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Understanding the requirements and how to begin.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q01"
        },
        {
          "value": "B",
          "label": "Spending time on an approach that may not work.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q01"
        },
        {
          "value": "C",
          "label": "Making mistakes or producing work that is not good enough.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q01"
        },
        {
          "value": "D",
          "label": "Failing publicly, being rejected, or being judged by others.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q01"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q02",
      "prompt": "When your first attempt does not work, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 42,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I examine the result and try another approach.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "B",
          "label": "I feel disappointed but return after a short break.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "C",
          "label": "I begin doubting my ability and hesitate to continue.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "D",
          "label": "I avoid trying again because I do not want another failure.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q03",
      "prompt": "If an internship or project opportunity matches most, but not all, of your current skills, what would you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 43,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Apply or try, while being honest about my current skills.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "B",
          "label": "Ask for feedback or prepare briefly, then try.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "C",
          "label": "Wait until I meet nearly all the listed requirements.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "D",
          "label": "Avoid applying because rejection would feel difficult.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q04",
      "prompt": "How comfortable are you sharing unfinished work to receive feedback?",
      "questionType": "SINGLE_CHOICE",
      "position": 44,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Comfortable; I can explain what is still in progress.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "B",
          "label": "Somewhat comfortable with people I trust.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "C",
          "label": "Uncomfortable unless the work is polished.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "D",
          "label": "Very uncomfortable; I avoid showing it until it feels perfect.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q05",
      "prompt": "After making a meaningful mistake, how long does it usually affect your willingness to continue?",
      "questionType": "SINGLE_CHOICE",
      "position": 45,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "It does not stop me; I use it to adjust.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "B",
          "label": "A short time, then I resume.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "C",
          "label": "Several days or repeated self-doubt.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        },
        {
          "value": "D",
          "label": "A long time; I may abandon the task or opportunity.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION"
        }
      ]
    },
    {
      "code": "FOLLOWUP_FEAR_OF_FAILURE_AND_EVALUATION_Q06",
      "prompt": "What would make it easier for you to attempt challenging work?",
      "questionType": "SINGLE_CHOICE",
      "position": 46,
      "stage": "FOLLOW_UP",
      "patternCode": "FEAR_OF_FAILURE_AND_EVALUATION",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Clear success criteria and a manageable first step.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q06"
        },
        {
          "value": "B",
          "label": "Low-stakes practice before a high-stakes attempt.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q06"
        },
        {
          "value": "C",
          "label": "Constructive feedback from someone experienced.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q06"
        },
        {
          "value": "D",
          "label": "A supportive environment where mistakes are treated as part of learning.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_FEAR_OF_FAILURE_AND_EVALUATION_Q06"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q01",
      "prompt": "How clear is your priority order when you have several goals at the same time?",
      "questionType": "SINGLE_CHOICE",
      "position": 47,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I have one main priority and know what can wait.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "B",
          "label": "I have two priorities and can usually allocate time to both.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "C",
          "label": "I have several priorities and often struggle to decide what comes first.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "D",
          "label": "I have no stable priority order; the next interesting task often takes over.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q02",
      "prompt": "When a new opportunity or topic interests you, what do you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 48,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Evaluate it against my current goal and time.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "B",
          "label": "Explore it briefly but keep my current priority.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "C",
          "label": "Add it to my active goals even when my schedule is full.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "D",
          "label": "Switch to it immediately and leave earlier work unfinished.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q03",
      "prompt": "How often do you switch between unrelated learning tasks before finishing the one you started?",
      "questionType": "SINGLE_CHOICE",
      "position": 49,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "B",
          "label": "Sometimes.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "C",
          "label": "Often.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "D",
          "label": "Very often; switching is a regular part of my work.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q04",
      "prompt": "What proportion of the learning tasks or small projects you start do you usually complete?",
      "questionType": "SINGLE_CHOICE",
      "position": 50,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Most of them, roughly 80% or more.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "B",
          "label": "More than half, but not most.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "C",
          "label": "Less than half.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "D",
          "label": "Very few; I have many unfinished tasks or projects.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q05",
      "prompt": "What makes it hardest to focus on one or two priorities?",
      "questionType": "SINGLE_CHOICE",
      "position": 51,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "My responsibilities genuinely require attention across areas.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_SCATTERED_PRIORITIES_Q05"
        },
        {
          "value": "B",
          "label": "I worry that focusing on one area will make me miss opportunities.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_SCATTERED_PRIORITIES_Q05"
        },
        {
          "value": "C",
          "label": "I am not sure which of my goals matters most right now.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_SCATTERED_PRIORITIES_Q05"
        },
        {
          "value": "D",
          "label": "New ideas or distractions repeatedly pull me away.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_SCATTERED_PRIORITIES_Q05"
        }
      ]
    },
    {
      "code": "FOLLOWUP_SCATTERED_PRIORITIES_Q06",
      "prompt": "How would you feel about pausing a lower-priority goal for the next 30 days?",
      "questionType": "SINGLE_CHOICE",
      "position": 52,
      "stage": "FOLLOW_UP",
      "patternCode": "SCATTERED_PRIORITIES",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Comfortable; it would help me focus.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "B",
          "label": "Slightly uncomfortable, but I could do it.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "C",
          "label": "Difficult; I would worry about falling behind.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        },
        {
          "value": "D",
          "label": "Very difficult; I feel I must keep all goals active.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_SCATTERED_PRIORITIES"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q01",
      "prompt": "When you want to learn a skill that is not being taught in college, how do you usually begin?",
      "questionType": "SINGLE_CHOICE",
      "position": 53,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Identify a goal and make my own starting plan.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "B",
          "label": "Use a recommended roadmap, then adapt it as I learn.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "C",
          "label": "Wait until I find a complete course or step-by-step roadmap.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "D",
          "label": "Usually do not begin unless someone assigns or structures the work.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q02",
      "prompt": "How often do you independently look for projects, internships, competitions, or other learning opportunities?",
      "questionType": "SINGLE_CHOICE",
      "position": 54,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Regularly; I search and evaluate opportunities myself.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "B",
          "label": "Sometimes, when I have a clear goal.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "C",
          "label": "Rarely; I mostly act when someone shares an opportunity.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "D",
          "label": "Almost never; I usually wait for opportunities to come to me.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q03",
      "prompt": "If your college does not teach a skill you believe is important, what do you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 55,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Start learning it independently.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "B",
          "label": "Plan to learn it and identify resources.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "C",
          "label": "Wait for a teacher, course, or mentor to guide me.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "D",
          "label": "Leave it because I do not know how to proceed independently.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q04",
      "prompt": "How do you usually make decisions about your learning or career direction?",
      "questionType": "SINGLE_CHOICE",
      "position": 56,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Research and decide for myself.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "B",
          "label": "Ask for advice, then make my own decision.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "C",
          "label": "Rely heavily on someone else to tell me what is best.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "D",
          "label": "Usually follow the path chosen by people around me.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q05",
      "prompt": "When you get stuck and no one is available to guide you, what happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 57,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I try alternatives and continue researching.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "B",
          "label": "I make an attempt, then ask for help when someone is available.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "C",
          "label": "I pause work until I can get instructions.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        },
        {
          "value": "D",
          "label": "I usually stop because I cannot move forward alone.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE"
        }
      ]
    },
    {
      "code": "FOLLOWUP_EXTERNAL_GUIDANCE_DEPENDENCE_Q06",
      "prompt": "What is the biggest barrier to learning independently?",
      "questionType": "SINGLE_CHOICE",
      "position": 58,
      "stage": "FOLLOW_UP",
      "patternCode": "EXTERNAL_GUIDANCE_DEPENDENCE",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I need help identifying what to learn first.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_EXTERNAL_GUIDANCE_DEPENDENCE_Q06"
        },
        {
          "value": "B",
          "label": "I do not know which resources are reliable.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_EXTERNAL_GUIDANCE_DEPENDENCE_Q06"
        },
        {
          "value": "C",
          "label": "I doubt my ability to make the right decisions.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_EXTERNAL_GUIDANCE_DEPENDENCE_Q06"
        },
        {
          "value": "D",
          "label": "My time, device, internet, or other resources are limited.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_EXTERNAL_GUIDANCE_DEPENDENCE_Q06"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q01",
      "prompt": "When choosing how to learn a skill, what do you prioritise most?",
      "questionType": "SINGLE_CHOICE",
      "position": 59,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Building a strong understanding, even if it takes time.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "Choosing an efficient method that still includes practice.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "Finishing quickly, even if I practise only the main parts.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "Getting a result quickly, even if I skip important fundamentals.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q02",
      "prompt": "When progress is slower than expected, what do you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 60,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Review my approach and continue with realistic adjustments.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "Change one part of the plan after checking what is not working.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "Start searching for a much faster method or a new resource.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "Abandon the approach and look for an easier goal.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q03",
      "prompt": "When a skill requires repeated practice of fundamentals, what do you usually do?",
      "questionType": "SINGLE_CHOICE",
      "position": 61,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Complete the practice and check whether I understand it.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "Do enough practice to become comfortable, then move on.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "Reduce or skip practice so I can reach advanced topics sooner.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "Avoid the practice and look for a shortcut to the final result.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q04",
      "prompt": "How often do you switch courses, tools, or roadmaps because another one promises faster results?",
      "questionType": "SINGLE_CHOICE",
      "position": 62,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely; I change only when there is a clear reason.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "Sometimes, after comparing the actual learning value.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "Often; faster promises influence my decisions.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "Very often; I move between methods before completing one.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q05",
      "prompt": "When learning a difficult topic, how willing are you to stay with it until you can use it independently?",
      "questionType": "SINGLE_CHOICE",
      "position": 63,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Very willing; independent use is the goal.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "Willing, while keeping the scope and timeline realistic.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "I often move on once I understand the explanation, without testing myself.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "I tend to avoid topics that require extended practice.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING_Q06",
      "prompt": "What result do you most want from your current learning plan?",
      "questionType": "SINGLE_CHOICE",
      "position": 64,
      "stage": "FOLLOW_UP",
      "patternCode": "QUICK_RESULTS_SHORTCUT_SEEKING",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A skill I can demonstrate and use independently.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "B",
          "label": "A practical portfolio milestone with sound understanding.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "C",
          "label": "A certificate or visible milestone as quickly as possible.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        },
        {
          "value": "D",
          "label": "A quick outcome such as money or recognition, even if my skill depth is limited.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_QUICK_RESULTS_SHORTCUT_SEEKING"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q01",
      "prompt": "How clear is the next concrete action for your most important current goal?",
      "questionType": "SINGLE_CHOICE",
      "position": 65,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I can name the task, when I will do it, and what completion means.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "B",
          "label": "I know the next task, but have not scheduled it clearly.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "C",
          "label": "I know the broad goal but not the next specific action.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "D",
          "label": "I have a goal, but I rarely translate it into actions.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q02",
      "prompt": "During a typical week, how often do planned learning tasks remain unfinished?",
      "questionType": "SINGLE_CHOICE",
      "position": 66,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely; I complete most planned tasks.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "B",
          "label": "A few tasks remain unfinished, but I catch up.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "C",
          "label": "Many planned tasks remain unfinished most weeks.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "D",
          "label": "Most weeks, I complete very little of what I planned.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q03",
      "prompt": "When you unexpectedly get 30–60 minutes of free time, what usually happens?",
      "questionType": "SINGLE_CHOICE",
      "position": 67,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "I choose a prepared task and begin.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "B",
          "label": "I decide what to work on, then start if time remains.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "C",
          "label": "I spend much of the time deciding, browsing, or switching tasks.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "D",
          "label": "I often let the time pass and regret not using it.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q04",
      "prompt": "How often do distractions interrupt a planned learning session?",
      "questionType": "SINGLE_CHOICE",
      "position": 68,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Rarely; I can usually protect the time.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "B",
          "label": "Sometimes, but I return to the task.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "C",
          "label": "Often; interruptions significantly reduce my work.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "D",
          "label": "Very often; I struggle to complete a focused session.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q05",
      "prompt": "How do you keep track of what you need to do and what you have completed?",
      "questionType": "SINGLE_CHOICE",
      "position": 69,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": true,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "A clear task list, calendar, or progress record.",
          "position": 1,
          "scorePoints": 0,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "B",
          "label": "Occasional notes or check-ins.",
          "position": 2,
          "scorePoints": 1,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "C",
          "label": "Mostly in my memory, without a consistent record.",
          "position": 3,
          "scorePoints": 2,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        },
        {
          "value": "D",
          "label": "I do not have a reliable way to track tasks or progress.",
          "position": 4,
          "scorePoints": 3,
          "signalCode": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP"
        }
      ]
    },
    {
      "code": "FOLLOWUP_GOAL_TO_ACTION_EXECUTION_GAP_Q06",
      "prompt": "What most often explains why an intended task does not get completed?",
      "questionType": "SINGLE_CHOICE",
      "position": 70,
      "stage": "FOLLOW_UP",
      "patternCode": "GOAL_TO_ACTION_EXECUTION_GAP",
      "isScored": false,
      "isRequired": false,
      "options": [
        {
          "value": "A",
          "label": "Unexpected responsibilities or not enough available time.",
          "position": 1,
          "scorePoints": null,
          "signalCode": "CONTEXT_GOAL_TO_ACTION_EXECUTION_GAP_Q06"
        },
        {
          "value": "B",
          "label": "I underestimate how long the task will take.",
          "position": 2,
          "scorePoints": null,
          "signalCode": "CONTEXT_GOAL_TO_ACTION_EXECUTION_GAP_Q06"
        },
        {
          "value": "C",
          "label": "Distractions or difficulty starting take over.",
          "position": 3,
          "scorePoints": null,
          "signalCode": "CONTEXT_GOAL_TO_ACTION_EXECUTION_GAP_Q06"
        },
        {
          "value": "D",
          "label": "The task feels unclear, difficult, or easy to postpone.",
          "position": 4,
          "scorePoints": null,
          "signalCode": "CONTEXT_GOAL_TO_ACTION_EXECUTION_GAP_Q06"
        }
      ]
    }
  ],
  "patternCodes": [
    "DIRECTION_UNCERTAINTY",
    "TUTORIAL_TO_PRACTICE",
    "OVERTHINKING_AND_DECISION_DELAY",
    "MOTIVATION_DEPENDENT_CONSISTENCY",
    "SOCIAL_COMPARISON",
    "FEAR_OF_FAILURE_AND_EVALUATION",
    "SCATTERED_PRIORITIES",
    "EXTERNAL_GUIDANCE_DEPENDENCE",
    "QUICK_RESULTS_SHORTCUT_SEEKING",
    "GOAL_TO_ACTION_EXECUTION_GAP"
  ]
} as const;

async function main(): Promise<void> {
  const result = await prisma.$transaction(async (tx) => {
    const survey = await tx.diagnosticSurvey.upsert({
      where: {
        code_version: { code: seed.surveyCode, version: seed.version },
      },
      create: {
        code: seed.surveyCode,
        version: seed.version,
        title: seed.title,
        description: seed.description,
        isActive: true,
      },
      update: {
        title: seed.title,
        description: seed.description,
        isActive: true,
      },
    });

    // Keep only this version active for this survey code.
    await tx.diagnosticSurvey.updateMany({
      where: {
        code: seed.surveyCode,
        id: { not: survey.id },
        isActive: true,
      },
      data: { isActive: false },
    });

    let optionCount = 0;

    for (const question of seed.questions) {
      const savedQuestion = await tx.diagnosticQuestion.upsert({
        where: {
          surveyId_code: {
            surveyId: survey.id,
            code: question.code,
          },
        },
        create: {
          surveyId: survey.id,
          code: question.code,
          prompt: question.prompt,
          questionType: question.questionType,
          position: question.position,
          isRequired: question.isRequired,
          stage: question.stage,
          patternCode: question.patternCode,
          isScored: question.isScored,
        },
        update: {
          prompt: question.prompt,
          questionType: question.questionType,
          position: question.position,
          isRequired: question.isRequired,
          stage: question.stage,
          patternCode: question.patternCode,
          isScored: question.isScored,
        },
      });

      for (const option of question.options) {
        await tx.diagnosticOption.upsert({
          where: {
            questionId_value: {
              questionId: savedQuestion.id,
              value: option.value,
            },
          },
          create: {
            questionId: savedQuestion.id,
            value: option.value,
            label: option.label,
            position: option.position,
            scorePoints: option.scorePoints,
            signalCode: option.signalCode,
          },
          update: {
            label: option.label,
            position: option.position,
            scorePoints: option.scorePoints,
            signalCode: option.signalCode,
          },
        });
        optionCount += 1;
      }
    }

    return {
      surveyId: survey.id,
      questionCount: seed.questions.length,
      optionCount,
      coreQuestionCount: seed.questions.filter((q) => q.stage === 'CORE').length,
      followUpQuestionCount: seed.questions.filter((q) => q.stage === 'FOLLOW_UP').length,
      patternCount: seed.patternCodes.length,
    };
  });

  console.log('ASTRA diagnostic survey seed completed.');
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error: unknown) => {
    console.error('Diagnostic survey seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
