import { GoogleGenerativeAI } from '@google/generative-ai';
import { FindingRow, AssessmentRow } from '@/types';

export interface PortfolioSummaryItem {
  id: string;
  domain: string;
  overall_score: number;
  risk_level: string;
  created_at: string;
}

function buildSystemContext(
  selectedAssessment?: AssessmentRow | null,
  selectedFindings?: FindingRow[] | null,
  latestAssessment?: AssessmentRow | null,
  latestFindings?: FindingRow[] | null,
  portfolio?: PortfolioSummaryItem[] | null
): string {
  let context = `You are SecureMailScope's Product-Integrated AI Security Assistant — an expert cybersecurity engineer and advisor for email security posture assessment.

YOU HAVE FULL ACCESS TO THE USER'S ASSESSMENT PORTFOLIO & RECENT SCANS.
`;

  // Portfolio Overview
  if (portfolio && portfolio.length > 0) {
    context += `\nUSER'S MONITORED DOMAINS & ASSESSMENT HISTORY (${portfolio.length} total assessments):\n`;
    portfolio.forEach((p, idx) => {
      context += `${idx + 1}. Domain: ${p.domain} | Score: ${p.overall_score}/100 | Risk: ${p.risk_level} | Date: ${new Date(p.created_at).toLocaleDateString()} (ID: ${p.id})\n`;
    });
  } else {
    context += `\nUSER PORTFOLIO: No completed assessments in database yet.\n`;
  }

  // Latest Assessment
  if (latestAssessment) {
    const findingsJson = (latestFindings || []).map(f => ({
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description,
      risk: f.risk,
      recommendation: f.recommendation
    }));

    context += `\nLATEST ASSESSMENT SUMMARY (Most recent scan performed by user):
- Domain: ${latestAssessment.domain || 'Unknown'}
- Score: ${latestAssessment.overall_score}/100
- Risk Level: ${latestAssessment.risk_level}
- Date: ${new Date(latestAssessment.created_at).toLocaleString()}
- Findings (${findingsJson.length} issues detected):
${JSON.stringify(findingsJson, null, 2)}
`;
  }

  // Selected Assessment (if user picked a specific one different from latest)
  if (selectedAssessment && selectedAssessment.id !== latestAssessment?.id) {
    const selectedFindingsJson = (selectedFindings || []).map(f => ({
      severity: f.severity,
      category: f.category,
      title: f.title,
      description: f.description,
      risk: f.risk,
      recommendation: f.recommendation
    }));

    context += `\nSPECIFICALLY SELECTED ASSESSMENT:
- Domain: ${selectedAssessment.domain || 'Unknown'}
- Score: ${selectedAssessment.overall_score}/100
- Risk Level: ${selectedAssessment.risk_level}
- Findings:
${JSON.stringify(selectedFindingsJson, null, 2)}
`;
  }

  context += `\nINSTRUCTIONS FOR RESPONDING:
1. Always ground domain-specific advice in the actual scan findings provided above.
2. If asked "what was my last assessment?", "summarize my latest scan", or similar, reference the LATEST ASSESSMENT (${latestAssessment?.domain || 'N/A'}, Score: ${latestAssessment?.overall_score || 'N/A'}/100).
3. If asked about "my domains", "which domain is weakest?", "compare my domains", or "all my scans", use the PORTFOLIO HISTORY to compare scores and give strategic security guidance.
4. If asked general technical doubts (SPF, DKIM, DMARC, MTA-STS, TLS-RPT, DNSSEC), answer with clear explanations, best practices, and sample DNS TXT records.
5. Provide concise, clear, professional responses formatted with bullet points and bolding.`;

  return context;
}

export async function askAiAdvisor(
  question: string,
  selectedAssessment?: AssessmentRow | null,
  selectedFindings?: FindingRow[] | null,
  latestAssessment?: AssessmentRow | null,
  latestFindings?: FindingRow[] | null,
  portfolio?: PortfolioSummaryItem[] | null
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI Advisor is not configured. GEMINI_API_KEY is missing in .env.local.');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const systemContext = buildSystemContext(
    selectedAssessment,
    selectedFindings,
    latestAssessment,
    latestFindings,
    portfolio
  );

  const candidateModels = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash-latest',
    'gemini-1.5-pro',
    'gemini-pro',
  ];

  let lastErr: Error | null = null;
  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([
        { text: systemContext },
        { text: `User Question: ${question}` },
      ]);
      return result.response.text();
    } catch (err) {
      lastErr = err as Error;
    }
  }

  throw lastErr || new Error('Failed to query Gemini AI model.');
}
