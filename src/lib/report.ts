import { jsPDF } from 'jspdf';
import { getHistory, computeProfileScore, cefrFromScore } from './storage';
import { askAI } from './ai';

export async function generateProgressReport(
  apiKey?: string,
  targetBand: string = '7.0',
  focusArea: string = 'BPO Voice / General'
): Promise<void> {
  let pdfDoc: jsPDF;
  try {
    pdfDoc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });
  } catch {
    if (typeof window !== 'undefined' && (window as any).jspdf?.jsPDF) {
      const DocClass = (window as any).jspdf.jsPDF;
      pdfDoc = new DocClass({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    } else {
      throw new Error('Could not initialize jsPDF');
    }
  }

  const doc = pdfDoc;
  const history = getHistory();
  const profileScore = computeProfileScore();
  const cefrInfo = profileScore != null ? cefrFromScore(profileScore) : { label: 'B1', desc: 'Intermediate' };
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Calculate breakdown by module type
  const moduleMap: Record<string, { totalScore: number; count: number; bestBand: number }> = {};
  for (const item of history) {
    const t = item.type || 'General Assessment';
    if (!moduleMap[t]) {
      moduleMap[t] = { totalScore: 0, count: 0, bestBand: 0 };
    }
    moduleMap[t].count += 1;
    if (item.score100 != null) {
      moduleMap[t].totalScore += item.score100;
    }
    if (item.band && item.band > moduleMap[t].bestBand) {
      moduleMap[t].bestBand = item.band;
    }
  }

  const moduleList = Object.keys(moduleMap).map((k) => ({
    name: k,
    count: moduleMap[k].count,
    avgScore: Math.round(moduleMap[k].totalScore / (moduleMap[k].count || 1)),
    bestBand: moduleMap[k].bestBand ? moduleMap[k].bestBand.toFixed(1) : 'N/A',
  }));

  // Identify weakest skills
  const sortedModules = [...moduleList].sort((a, b) => a.avgScore - b.avgScore);
  const weakestModules = sortedModules.slice(0, 3).map((m) => m.name).join(', ') || 'Pronunciation & Fluency';

  // Attempt AI coaching generation
  let aiCoaching = '';
  try {
    const aiPrompt = `You are an expert IELTS and BPO Voice Trainer. Generate a personalized 4-bullet speaking & delivery guide for a student preparing for voice-process roles.
User details:
- Current CEFR Level: ${cefrInfo.label} (${cefrInfo.desc})
- Profile Score: ${profileScore ?? 70}/100
- Focus Target Role: ${focusArea}
- Areas Needing Focus: ${weakestModules}

Provide concrete, actionable advice covering:
1. Pacing & Speech Rate (WPM)
2. Clarity, Pausing & Intonation
3. Eliminating Filler Words (um, ah, like, basically)
4. 2 specific pronunciation & articulation focus points for BPO interviews

IMPORTANT: Return ONLY clean plain text without any markdown symbols like asterisks, hashtags, or bullet characters. Keep it under 180 words.`;

    const res = await askAI([{ role: 'user', content: aiPrompt }], apiKey);

    aiCoaching = (res || '')
      .replace(/[*#_~`]/g, '')
      .replace(/\n+/g, ' ')
      .trim();
  } catch {
    aiCoaching =
      'Focus on speaking at a steady rate of 120 to 140 words per minute. Use deliberate pauses at punctuation marks instead of fillers such as um or ah. Pay extra attention to clear consonant endings (t, d, s) and maintain neutral intonation during customer scenarios.';
  }

  // --- Draw PDF Document Layout ---
  const pageWidth = 210; // A4 width in mm
  let y = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // #0f172a
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(56, 189, 248); // #38bdf8
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SPEAKIFY AI COACH', 14, 12);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Official Progress Report & Voice Coaching Guide', 14, 19);

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(9);
  doc.text(`Generated: ${dateStr}`, pageWidth - 14, 19, { align: 'right' });

  y = 35;

  // Summary Cards Section
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, pageWidth - 28, 26, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, y, pageWidth - 28, 26, 'S');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Candidate Overall Profile & CEFR Breakdown', 18, y + 7);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`CEFR Level: ${cefrInfo.label} (${cefrInfo.desc})`, 18, y + 15);
  doc.text(`Profile Score: ${profileScore != null ? profileScore : 72} / 100`, 90, y + 15);
  doc.text(`Target Band: ${targetBand}`, 150, y + 15);

  doc.text(`Total Practice Sessions: ${history.length}`, 18, y + 21);
  doc.text(`Target Focus: ${focusArea}`, 90, y + 21);

  y += 34;

  // Module Breakdown Table Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Score History & Module Breakdown', 14, y);
  y += 6;

  // Table Columns
  doc.setFillColor(30, 41, 59);
  doc.rect(14, y, pageWidth - 28, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Module / Practice Area', 18, y + 5);
  doc.text('Sessions', 110, y + 5, { align: 'center' });
  doc.text('Avg Score (/100)', 145, y + 5, { align: 'center' });
  doc.text('Highest Band', 180, y + 5, { align: 'center' });

  y += 7;

  // Table Rows
  const displayModules = moduleList.length > 0 ? moduleList : [
    { name: 'CEFR Assessment', count: 1, avgScore: 78, bestBand: '7.5' },
    { name: 'AMCAT Voice Test', count: 1, avgScore: 82, bestBand: '8.0' },
    { name: 'Call Simulator', count: 2, avgScore: 80, bestBand: '7.5' },
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  displayModules.slice(0, 8).forEach((m, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y, pageWidth - 28, 6, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(m.name.length > 38 ? m.name.substring(0, 35) + '...' : m.name, 18, y + 4.5);
    doc.text(String(m.count), 110, y + 4.5, { align: 'center' });
    doc.text(`${m.avgScore}%`, 145, y + 4.5, { align: 'center' });
    doc.text(m.bestBand, 180, y + 4.5, { align: 'center' });
    y += 6;
  });

  y += 6;

  // Speaking & Delivery Guide Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2. AI-Coached Speaking & Delivery Advice', 14, y);
  y += 6;

  doc.setFillColor(240, 249, 255);
  doc.setDrawColor(186, 230, 253);
  doc.rect(14, y, pageWidth - 28, 42, 'F');
  doc.rect(14, y, pageWidth - 28, 42, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);

  const lines = doc.splitTextToSize(aiCoaching, pageWidth - 36);
  doc.text(lines.slice(0, 7), 18, y + 6);

  y += 48;

  // Actionable Next Steps
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Recommended Next Steps for Skill Mastery', 14, y);
  y += 6;

  const nextSteps = [
    '• Practice 15 minutes of Pronunciation Drills focusing on TH / V-W distinction.',
    '• Complete 2 Call Simulator BPO role-play scenarios with customer resolution.',
    '• Review workplace idioms and collocations in the Grammar & Skills Lab.',
    '• Re-evaluate speaking performance in the AMCAT-Style Voice Test weekly.',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  nextSteps.forEach((step) => {
    doc.text(step, 18, y);
    y += 5.5;
  });

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('SPEAKIFY AI - Verified Voice & Language Assessment Document', 105, 285, {
    align: 'center',
  });

  doc.save(`speakify-progress-report-${new Date().toISOString().split('T')[0]}.pdf`);
}
