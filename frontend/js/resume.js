import { requireAuth } from './auth.js';
import { bindNotificationCenter } from './career-os.js';
import {
  listRecordsSafe,
  getRecordSafe,
  saveRecordSafe,
  updateRecordSafe,
  deleteRecordSafe,
  checkPythonBackendHealth,
  authorizedApiFetch,
  generateId,
  showToast,
  escapeHtml
} from './firebase-client.js';
import { SAMPLE_RESUMES, CAREER_CATALOG } from './sample-data.js';

const DEFAULT_WEIGHTS = {
  projects: 30,
  technicalSkills: 25,
  academic: 15,
  experience: 10,
  achievements: 10,
  certifications: 5,
  participation: 5
};

const PARAM_LABELS = {
  projects: 'Projects',
  technicalSkills: 'Technical Skills',
  academic: 'Academic Performance',
  experience: 'Internships & Experience',
  achievements: 'Achievements',
  certifications: 'Certifications',
  participation: 'Participation'
};

function detectMissingSections(text) {
  const lower = (text || '').toLowerCase();
  const checks = [
    { name: 'Education / Academic', patterns: ['education', 'b.tech', 'b.e', 'bachelor', 'university', 'cgpa', 'gpa', 'percentage'] },
    { name: 'Technical Skills', patterns: ['skills', 'technologies', 'python', 'javascript', 'sql', 'java'] },
    { name: 'Projects', patterns: ['project', 'built', 'developed', 'engineered'] },
    { name: 'Experience / Internships', patterns: ['experience', 'intern', 'internship', 'employment', 'work history'] },
    { name: 'Certifications', patterns: ['certification', 'certified', 'certificate', 'coursera', 'aws', 'google cloud'] }
  ];
  return checks.filter((c) => !c.patterns.some((p) => lower.includes(p))).map((c) => c.name);
}

// Client-side ZIP/DOCX text extractor using browser DecompressionStream (no external dependency)
async function extractDocxTextInBrowser(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  let offset = 0;
  const decoder = new TextDecoder();

  while (offset + 30 < buf.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) break;
    const compression = view.getUint16(offset + 8, true);
    const compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const fileName = decoder.decode(buf.slice(nameStart, nameStart + nameLen));
    const dataStart = nameStart + nameLen + extraLen;
    const compData = buf.slice(dataStart, dataStart + compSize);

    if (fileName === 'word/document.xml') {
      let xmlText = '';
      if (compression === 0) {
        xmlText = decoder.decode(compData);
      } else if (compression === 8 && typeof DecompressionStream !== 'undefined') {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(compData);
        writer.close();
        const out = await new Response(ds.readable).arrayBuffer();
        xmlText = decoder.decode(out);
      }
      if (xmlText) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
        const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
        return paragraphs.map((p) => p.textContent.trim()).filter(Boolean).join('\n');
      }
    }
    offset = dataStart + compSize;
  }
  return '';
}

function extractPdfOperatorsText(content) {
  const chunks = [];
  const tjMatches = content.match(/\((?:\\.|[^\\()])*\)\s*Tj/g) || [];
  for (const m of tjMatches) {
    const inner = m.slice(1, m.lastIndexOf(')'));
    const decoded = inner
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\n')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    if (decoded.trim()) chunks.push(decoded);
  }
  const tjArrMatches = content.match(/\[(?:[^[\]]*)\]\s*TJ/g) || [];
  for (const arr of tjArrMatches) {
    const parts = arr.match(/\((?:\\.|[^\\()])*\)/g) || [];
    const joined = parts
      .map((p) =>
        p
          .slice(1, -1)
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\n')
          .replace(/\\t/g, ' ')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')')
          .replace(/\\\\/g, '\\')
      )
      .join('');
    if (joined.trim()) chunks.push(joined);
  }
  return chunks.join('\n');
}

async function decompressPdfStream(rawBytes) {
  if (typeof DecompressionStream === 'undefined') return '';
  const decoder = new TextDecoder('latin1');
  for (const format of ['deflate', 'deflate-raw']) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const out = await new Response(ds.readable).arrayBuffer();
      return decoder.decode(out);
    } catch {
      // try next deflate format
    }
  }
  return '';
}

async function extractPdfTextInBrowser(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const latin1 = new TextDecoder('latin1').decode(buf);
  if (!latin1.includes('%PDF-')) {
    throw new Error('File does not appear to be a valid PDF document.');
  }

  const collected = [];
  const streamRegex = /stream\r?\n/g;
  let match;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const startIdx = match.index + match[0].length;
    const endIdx = latin1.indexOf('endstream', startIdx);
    if (endIdx === -1) break;
    let sliceEnd = endIdx;
    while (sliceEnd > startIdx && (buf[sliceEnd - 1] === 10 || buf[sliceEnd - 1] === 13)) {
      sliceEnd -= 1;
    }
    const streamBytes = buf.slice(startIdx, sliceEnd);
    const headerContext = latin1.slice(Math.max(0, match.index - 220), match.index);
    let contentText = '';
    if (headerContext.includes('FlateDecode')) {
      contentText = await decompressPdfStream(streamBytes);
    } else {
      contentText = latin1.slice(startIdx, sliceEnd);
    }
    if (contentText) {
      const parsed = extractPdfOperatorsText(contentText);
      if (parsed.trim()) collected.push(parsed.trim());
    }
    streamRegex.lastIndex = endIdx + 9;
  }

  if (!collected.length) {
    const direct = extractPdfOperatorsText(latin1);
    if (direct.trim()) collected.push(direct.trim());
  }

  return collected
    .join('\n')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildPreviewAnalysisFromVerifiedText(rawText, resumeId, userId, analysisId) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lower = rawText.toLowerCase();

  const knownSkills = {
    languages: ['Python', 'Java', 'JavaScript', 'TypeScript', 'C++', 'Go', 'SQL', 'R'],
    frameworks: ['FastAPI', 'Express', 'React', 'Bootstrap', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Pandas', 'NumPy', 'Django', 'Flask'],
    databases: ['PostgreSQL', 'Firestore', 'MongoDB', 'MySQL', 'Redis', 'FAISS'],
    aiMl: ['Machine Learning', 'Deep Learning', 'NLP', 'Sentence-Transformers', 'SHAP', 'Computer Vision', 'LLM'],
    cloud: ['Google Cloud', 'Cloud Run', 'Docker', 'Kubernetes', 'AWS', 'Terraform', 'GitHub Actions'],
    tools: ['Git', 'Linux', 'PyMuPDF', 'pytest', 'Power BI', 'Tableau']
  };

  const technicalSkills = {};
  const allFoundSkills = [];
  for (const [cat, list] of Object.entries(knownSkills)) {
    const found = list.filter((skill) => lower.includes(skill.toLowerCase()));
    technicalSkills[cat] = found;
    allFoundSkills.push(...found);
  }

  const cgpaMatch = rawText.match(/(?:cgpa|gpa)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*10(?:\.0)?)?)/i);
  const pctMatch = rawText.match(/(?:percentage|aggregate)\s*[:\-]?\s*([0-9]{2}(?:\.[0-9]+)?\s*%)/i);
  const cgpaVal = cgpaMatch ? cgpaMatch[1] : (pctMatch ? pctMatch[1] : 'Unavailable');

  const degreeLine = lines.find((l) => /b\.tech|b\.e|m\.tech|bachelor|master|b\.sc|m\.sc/i.test(l)) || 'Unavailable';

  const projectLines = lines.filter((l) => /^\d+\.\s+/.test(l) || /project/i.test(l)).slice(0, 5);
  const projects = projectLines
    .filter((l) => l.length > 12 && !/^projects$/i.test(l))
    .map((l) => ({
      title: l.replace(/^\d+\.\s*/, ''),
      complexity: allFoundSkills.length >= 6 ? 'Moderate-High' : 'Foundational',
      evidence: l
    }));

  const expLines = lines.filter((l) => /intern|engineer|developer|analyst/i.test(l) && !/projects|b\.tech|b\.e/i.test(l)).slice(0, 4);
  const certLines = lines.filter((l) => /certified|certification|specialization|google cloud|aws|coursera/i.test(l) && !/^certifications$/i.test(l)).slice(0, 5);
  const achLines = lines.filter((l) => /hackathon|winner|finalist|place|award|rank|solved/i.test(l)).slice(0, 5);
  const partLines = lines.filter((l) => /workshop|club|gdsc|community|hackathon|ideathon/i.test(l)).slice(0, 5);

  const parameterScores = {
    projects: {
      available: projects.length > 0,
      score: projects.length ? Math.min(92, 58 + projects.length * 11) : null,
      confidence: projects.length ? 0.84 : 0.0,
      evidence: projects.length ? `${projects.length} project entries verified in resume text.` : 'No project entries detected.'
    },
    technicalSkills: {
      available: allFoundSkills.length > 0,
      score: allFoundSkills.length ? Math.min(94, 48 + allFoundSkills.length * 3.5) : null,
      confidence: allFoundSkills.length ? 0.88 : 0.0,
      evidence: allFoundSkills.length ? `${allFoundSkills.length} technical skills identified across stack.` : 'No technical skills detected.'
    },
    academic: {
      available: cgpaVal !== 'Unavailable' || degreeLine !== 'Unavailable',
      score: cgpaVal !== 'Unavailable' ? 84 : (degreeLine !== 'Unavailable' ? 72 : null),
      confidence: cgpaVal !== 'Unavailable' ? 0.9 : 0.65,
      evidence: cgpaVal !== 'Unavailable' ? `Academic record verified: ${cgpaVal}` : (degreeLine !== 'Unavailable' ? degreeLine : 'Academic details unavailable.')
    },
    experience: {
      available: expLines.length > 0,
      score: expLines.length ? Math.min(88, 62 + expLines.length * 10) : null,
      confidence: expLines.length ? 0.8 : 0.0,
      evidence: expLines.length ? expLines[0] : 'No internships or work experience listed (marked unavailable).'
    },
    achievements: {
      available: achLines.length > 0,
      score: achLines.length ? Math.min(90, 65 + achLines.length * 10) : null,
      confidence: achLines.length ? 0.82 : 0.0,
      evidence: achLines.length ? achLines[0] : 'No explicit awards or competition rankings found.'
    },
    certifications: {
      available: certLines.length > 0,
      score: certLines.length ? Math.min(88, 64 + certLines.length * 10) : null,
      confidence: certLines.length ? 0.85 : 0.0,
      evidence: certLines.length ? certLines[0] : 'No certifications listed.'
    },
    participation: {
      available: partLines.length > 0,
      score: partLines.length ? Math.min(85, 62 + partLines.length * 9) : null,
      confidence: partLines.length ? 0.78 : 0.0,
      evidence: partLines.length ? partLines[0] : 'No hackathons, workshops, or community events listed.'
    }
  };

  const overallScore = computeWeightedScore(parameterScores, DEFAULT_WEIGHTS).score;

  const strengths = [];
  if (allFoundSkills.length >= 5) {
    strengths.push({ title: `Broad Technical Stack (${allFoundSkills.length} verified tools)`, evidence: allFoundSkills.slice(0, 8).join(', ') });
  }
  if (projects.length >= 2) {
    strengths.push({ title: 'Applied Project Portfolio', evidence: projects.map((p) => p.title).slice(0, 2).join(' · ') });
  }
  if (certLines.length) {
    strengths.push({ title: 'Recognized Industry Certifications', evidence: certLines[0] });
  }
  if (expLines.length) {
    strengths.push({ title: 'Practical Industry / Internship Exposure', evidence: expLines[0] });
  }

  const weaknesses = [];
  if (!expLines.length) {
    weaknesses.push({
      title: 'Missing Internship or Practical Work Experience',
      explanation: 'No formal internship, training, or freelance experience was detected in the verified resume.',
      whyItMatters: 'Hiring managers rely on internships and production deployments to gauge readiness for collaborative engineering workflows.',
      recommendedSkills: ['Git Collaboration', 'CI/CD', 'Unit Testing (pytest)'],
      projectIdeas: ['Contribute a documented PR to an open-source repository with automated test coverage'],
      learningResources: ['Open Source Guides (opensource.guide)', 'Node.js & Express Testing Docs']
    });
  }
  if (!certLines.length) {
    weaknesses.push({
      title: 'Lack of Role-Targeted Certifications',
      explanation: 'No verified technical certifications were extracted.',
      whyItMatters: 'Entry-level candidates benefit from recognized cloud or data credentials that validate foundational competency.',
      recommendedSkills: ['Cloud Fundamentals', 'SQL Optimization'],
      projectIdeas: ['Deploy a containerized microservice on Google Cloud Run and document architecture'],
      learningResources: ['Google Cloud Skills Boost', 'freeCodeCamp Relational Database Track']
    });
  }
  if ((technicalSkills.cloud || []).length === 0) {
    weaknesses.push({
      title: 'Limited Cloud & Containerization Exposure',
      explanation: 'Resume lacks explicit mention of Docker, Kubernetes, or managed cloud platforms.',
      whyItMatters: 'Modern engineering and ML teams expect candidates to package and ship services beyond local notebooks.',
      recommendedSkills: ['Docker', 'Google Cloud Run', 'GitHub Actions'],
      projectIdeas: ['Containerize an existing ML or backend project with a multi-stage Dockerfile and healthcheck'],
      learningResources: ['Docker Official Getting Started Guide', 'Google Cloud Run Quickstarts']
    });
  }
  if (projects.length < 2) {
    weaknesses.push({
      title: 'Limited Project Diversity & Measurable Impact',
      explanation: 'Fewer than two distinct technical projects with quantified metrics were found.',
      whyItMatters: 'Quantified outcomes (latency reduction, accuracy gain, user scale) separate strong portfolios from generic coursework.',
      recommendedSkills: ['System Architecture', 'Benchmarking', 'Technical Writing'],
      projectIdeas: ['Build an end-to-end API + dashboard project with benchmarked response latency'],
      learningResources: ['System Design Primer', 'Full-Stack Architecture Guides']
    });
  }

  const candidateLower = new Set(allFoundSkills.map((s) => s.toLowerCase()));
  const careerMatches = CAREER_CATALOG.map((career) => {
    const matchedSkills = career.requiredSkills.filter((s) => candidateLower.has(s.toLowerCase()));
    const missingSkills = career.requiredSkills.filter((s) => !candidateLower.has(s.toLowerCase()));
    const matchPercentage = Math.round((matchedSkills.length / career.requiredSkills.length) * 100);
    return {
      title: career.title,
      matchPercentage,
      whyRecommended: matchedSkills.length
        ? `Matches ${matchedSkills.length} of ${career.requiredSkills.length} core competencies (${matchedSkills.slice(0, 4).join(', ')}).`
        : 'Alternative track worth exploring with foundational upskilling.',
      matchingSkills: matchedSkills,
      missingSkills,
      recommendedProjects: career.recommendedProjects,
      roadmap: career.roadmap
    };
  }).sort((a, b) => b.matchPercentage - a.matchPercentage);

  const topCareer = careerMatches[0];

  return {
    analysis: {
      analysisId,
      userId,
      resumeId,
      overallScore,
      parameterScores,
      candidateProfile: {
        name: lines[0] || 'Candidate',
        skillsCount: allFoundSkills.length
      },
      academicProfile: {
        cgpaOrPercentage: cgpaVal,
        qualification: degreeLine,
        coursework: lines.find((l) => /coursework/i.test(l)) || 'Unavailable'
      },
      technicalSkills,
      projects,
      participation: partLines,
      achievements: achLines,
      certifications: certLines,
      experience: expLines,
      strengths,
      weaknesses,
      missingSkills: topCareer.missingSkills,
      improvementSuggestions: weaknesses.map((w) => w.title)
    },
    careerMatches
  };
}

function computeWeightedScore(parameterScores, weights) {
  let weightedSum = 0;
  let availableWeightTotal = 0;
  const parts = [];

  for (const [key, weight] of Object.entries(weights)) {
    const entry = parameterScores?.[key];
    if (entry && entry.available && typeof entry.score === 'number') {
      weightedSum += entry.score * weight;
      availableWeightTotal += weight;
      parts.push(`${PARAM_LABELS[key]} (${entry.score.toFixed(0)} × ${weight}%)`);
    }
  }

  const score = availableWeightTotal > 0 ? Math.round((weightedSum / availableWeightTotal) * 10) / 10 : 0;
  return {
    score,
    availableWeightTotal,
    explanation: availableWeightTotal > 0
      ? `Computed over ${availableWeightTotal}% available weight: ${parts.join(' + ')} ÷ ${availableWeightTotal}%.`
      : 'No evaluated parameters available yet.'
  };
}

// ======================= UPLOAD PAGE CONTROLLER =======================
async function initUploadPage({ user, db, health: initialHealth }) {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('resume-file-input');
  const chooseBtn = document.getElementById('choose-file-btn');
  const consentCheck = document.getElementById('consent-checkbox');
  const ocrToggle = document.getElementById('ocr-toggle');
  const extractBtn = document.getElementById('extract-btn');
  const saveOnlyBtn = document.getElementById('save-only-btn');
  const runAnalysisBtn = document.getElementById('run-analysis-btn');
  const editor = document.getElementById('extracted-text-editor');
  const methodLabel = document.getElementById('extraction-method-label');
  const missingAlert = document.getElementById('missing-sections-alert');
  const missingList = document.getElementById('missing-sections-list');
  const progressText = document.getElementById('analysis-progress-text');

  let selectedFile = null;
  let currentFileMeta = { fileName: '', fileType: 'pdf', fileSizeBytes: 1024, extractionMethod: 'browser-verified' };
  let activeResumeId = null;
  let isExtracting = false;
  let health = initialHealth || { available: false, data: null };

  function refreshButtons() {
    const consented = consentCheck.checked;
    const trimmedLen = editor.value.trim().length;
    const hasAnyText = trimmedLen > 0;
    const hasAnalysisText = trimmedLen > 20;
    extractBtn.disabled = isExtracting || !selectedFile || !consented;
    saveOnlyBtn.disabled = isExtracting || !hasAnyText || !consented;
    runAnalysisBtn.disabled = isExtracting || !hasAnalysisText || !consented;

    if (hasAnyText) {
      const missing = detectMissingSections(editor.value);
      if (missing.length) {
        missingAlert.classList.remove('d-none');
        missingList.textContent = missing.join(' · ');
      } else {
        missingAlert.classList.add('d-none');
      }
    } else {
      missingAlert.classList.add('d-none');
    }
  }

  function handleSelectedFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      showToast('Invalid file type. Please select a PDF or DOCX resume.', 'error');
      return;
    }
    if (file.size === 0) {
      showToast('Selected file is empty (0 bytes). Please choose a valid PDF or DOCX resume.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('File exceeds 10 MB limit.', 'error');
      return;
    }
    selectedFile = file;
    activeResumeId = null;
    document.getElementById('selected-file-info').classList.remove('d-none');
    document.getElementById('selected-file-name').textContent = file.name;
    document.getElementById('selected-file-size').textContent = `${(file.size / 1024).toFixed(1)} KB`;
    currentFileMeta = {
      fileName: file.name.slice(0, 200),
      fileType: ext,
      fileSizeBytes: Math.max(1, file.size),
      extractionMethod: ext === 'pdf' ? 'pymupdf' : 'python-docx'
    };
    methodLabel.textContent = `Ready to extract ${file.name}`;
    progressText.textContent = consentCheck.checked
      ? 'Click "Extract & Inspect Text" to extract your resume.'
      : 'Check the consent box above, then click "Extract & Inspect Text".';
    refreshButtons();
  }

  chooseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });
  dropzone.addEventListener('click', (e) => {
    if (e.target !== chooseBtn && e.target !== fileInput) {
      fileInput.click();
    }
  });
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', (e) => {
    const chosen = e.target.files?.[0];
    if (chosen) handleSelectedFile(chosen);
    e.target.value = '';
  });
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handleSelectedFile(e.dataTransfer?.files?.[0]);
  });

  consentCheck.addEventListener('change', refreshButtons);
  editor.addEventListener('input', refreshButtons);

  // Sample Resume Buttons
  const sampleBox = document.getElementById('sample-resume-buttons');
  SAMPLE_RESUMES.forEach((sample) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-outline-clean btn-sm text-start';
    btn.textContent = sample.title;
    btn.addEventListener('click', () => {
      editor.value = sample.rawText;
      currentFileMeta = {
        fileName: sample.fileName,
        fileType: sample.fileName.endsWith('.docx') ? 'docx' : 'pdf',
        fileSizeBytes: sample.rawText.length * 2,
        extractionMethod: 'browser-verified'
      };
      methodLabel.textContent = 'Sample Resume Loaded (Verify & Consent)';
      activeResumeId = null;
      refreshButtons();
      showToast('Sample resume loaded into verification editor.', 'info');
    });
    sampleBox.appendChild(btn);
  });

  extractBtn.addEventListener('click', async () => {
    if (!selectedFile) {
      showToast('Please select a PDF or DOCX resume file first.', 'error');
      return;
    }
    if (!consentCheck.checked) {
      showToast('Please check the consent box before extracting your resume.', 'error');
      return;
    }

    isExtracting = true;
    extractBtn.disabled = true;
    extractBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Extracting your resume...';
    editor.setAttribute('aria-busy', 'true');
    methodLabel.textContent = ocrToggle?.checked ? 'Extracting (PDF + OCR)...' : 'Extracting your resume...';
    progressText.textContent = 'Extracting your resume...';

    try {
      if (!health.available) {
        health = await checkPythonBackendHealth();
      }

      if (health.available) {
        const form = new FormData();
        form.append('file', selectedFile, selectedFile.name);
        form.append('ocr_enabled', String(Boolean(ocrToggle?.checked)));
        form.append('consent_given', String(Boolean(consentCheck.checked)));

        const res = await authorizedApiFetch('/api/resumes/upload', { method: 'POST', body: form });
        if (res?.warning && !String(res.warning).toLowerCase().includes('local career coach mode')) {
          showToast(res.warning, 'info');
        }
        const extractedText = typeof res?.raw_text === 'string'
          ? res.raw_text
          : (typeof res?.extracted_text === 'string' ? res.extracted_text : '');

        if (!extractedText.trim()) {
          editor.value = '';
          methodLabel.textContent = 'No selectable text found';
          const noTextMsg = ocrToggle?.checked
            ? 'No readable text could be extracted from this PDF, even with OCR.'
            : 'No selectable text was detected (this may be a scanned PDF). Enable "Gemini OCR fallback for scanned image PDFs" and try again.';
          progressText.textContent = noTextMsg;
          showToast(noTextMsg, 'error');
          return;
        }

        editor.value = extractedText;
        const rawMethod = res.extraction_method || currentFileMeta.extractionMethod;
        currentFileMeta.extractionMethod = ['pymupdf', 'python-docx', 'ocr', 'browser-verified'].includes(rawMethod)
          ? rawMethod
          : (rawMethod === 'pdf-parse' ? 'pymupdf' : rawMethod === 'mammoth-docx' ? 'python-docx' : 'browser-verified');

        const friendlyMethod = rawMethod === 'ocr'
          ? 'Gemini Multimodal OCR'
          : (rawMethod === 'pdf-parse' ? 'Local PDF Parser (pdf-parse)' : (rawMethod === 'mammoth-docx' ? 'Local DOCX Parser (mammoth)' : rawMethod));
        methodLabel.textContent = `Extracted via ${friendlyMethod}`;
        progressText.textContent = `Extraction complete (${extractedText.trim().length.toLocaleString()} characters). Review and verify text before running analysis.`;
        showToast('Resume text extracted and ready for inspection.', 'success');
        editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        editor.focus();
      } else if (currentFileMeta.fileType === 'pdf') {
        const text = await extractPdfTextInBrowser(selectedFile);
        if (text.trim()) {
          editor.value = text;
          currentFileMeta.extractionMethod = 'browser-verified';
          methodLabel.textContent = 'Local Browser PDF Extraction';
          progressText.textContent = `PDF text extracted locally (${text.trim().length.toLocaleString()} characters). Review and verify text before running analysis.`;
          showToast('Resume text extracted locally in browser.', 'success');
          editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          editor.focus();
        } else {
          methodLabel.textContent = 'No selectable text found';
          const noTextMsg = 'No selectable text detected in this PDF (it may be a scanned image PDF). You can paste text directly into the editor or try a text-based PDF.';
          progressText.textContent = noTextMsg;
          showToast(noTextMsg, 'error');
        }
      } else if (currentFileMeta.fileType === 'docx') {
        const text = await extractDocxTextInBrowser(selectedFile);
        if (text.trim()) {
          editor.value = text;
          currentFileMeta.extractionMethod = 'browser-verified';
          methodLabel.textContent = 'Client DOCX XML extraction';
          progressText.textContent = `DOCX text extracted (${text.trim().length.toLocaleString()} characters). Please review for accuracy.`;
          showToast('DOCX text extracted locally in browser.', 'success');
          editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          methodLabel.textContent = 'DOCX extraction failed';
          progressText.textContent = 'Could not extract text from this DOCX file.';
          showToast('Could not parse DOCX cleanly; verify file is not empty or corrupted.', 'error');
        }
      }
    } catch (err) {
      if (currentFileMeta.fileType === 'pdf') {
        try {
          const browserPdfText = await extractPdfTextInBrowser(selectedFile);
          if (browserPdfText.trim()) {
            editor.value = browserPdfText;
            currentFileMeta.extractionMethod = 'browser-verified';
            methodLabel.textContent = 'Local Browser PDF Fallback';
            progressText.textContent = `Extracted locally (${browserPdfText.trim().length.toLocaleString()} characters).`;
            showToast('Extracted PDF locally in browser.', 'info');
            editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            return;
          }
        } catch {
          // continue to show friendly error below
        }
      }
      if (currentFileMeta.fileType === 'docx') {
        try {
          const browserText = await extractDocxTextInBrowser(selectedFile);
          if (browserText.trim()) {
            editor.value = browserText;
            currentFileMeta.extractionMethod = 'browser-verified';
            methodLabel.textContent = 'Client DOCX XML fallback';
            progressText.textContent = `Extracted locally (${browserText.trim().length.toLocaleString()} characters).`;
            showToast('Extracted DOCX locally in browser.', 'info');
            return;
          }
        } catch {
          // continue to show original error below
        }
      }
      const errMsg = err?.message || 'Extraction failed.';
      methodLabel.textContent = 'Extraction error';
      progressText.textContent = errMsg;
      showToast(errMsg, 'error');
    } finally {
      isExtracting = false;
      extractBtn.textContent = 'Extract & Inspect Text';
      editor.removeAttribute('aria-busy');
      refreshButtons();
    }
  });

  if (!health.available) {
    health = await checkPythonBackendHealth();
  }
  const badge = document.getElementById('upload-backend-badge');
  if (badge) {
    if (health.available && health.data?.development_mode) {
      badge.textContent = 'Development Mode (Local Parser + Mock Data Ready)';
    } else if (health.available) {
      badge.textContent = health.data?.gemini_configured
        ? 'Node.js API + Gemini Ready'
        : 'Node.js API Connected (Local Analysis Fallback)';
    } else {
      badge.textContent = 'Local Browser Mode';
    }
  }

  async function saveResumeRecord(status = 'verified') {
    const rawText = editor.value.trim().slice(0, 45000);
    if (!rawText) throw new Error('Extracted resume text cannot be empty.');
    const resumeId = activeResumeId || generateId('res');
    const missingSections = detectMissingSections(rawText);
    const payload = {
      resumeId,
      userId: user.uid,
      fileName: currentFileMeta.fileName || 'verified_resume.pdf',
      fileType: currentFileMeta.fileType === 'docx' ? 'docx' : 'pdf',
      fileSizeBytes: Math.min(10485760, Math.max(100, currentFileMeta.fileSizeBytes || rawText.length)),
      extractionMethod: ['pymupdf', 'python-docx', 'ocr', 'browser-verified'].includes(currentFileMeta.extractionMethod)
        ? currentFileMeta.extractionMethod
        : 'browser-verified',
      rawText,
      missingSections,
      consentGiven: true,
      status
    };

    let result;
    if (activeResumeId) {
      result = await updateRecordSafe(db, 'resumes', resumeId, {
        rawText,
        missingSections,
        status
      });
    } else {
      result = await saveRecordSafe(db, 'resumes', resumeId, payload, true);
      activeResumeId = resumeId;
    }
    return { resumeId, storage: result.storage };
  }

  saveOnlyBtn.addEventListener('click', async () => {
    try {
      const { storage } = await saveResumeRecord('verified');
      showToast(
        storage === 'firestore'
          ? 'Verified resume saved to Firestore.'
          : 'Verified resume saved locally.',
        'success'
      );
      await loadStoredResumes();
    } catch (e) {
      showToast(e.message || 'Unable to save resume.', 'error');
    }
  });

  runAnalysisBtn.addEventListener('click', async () => {
    runAnalysisBtn.disabled = true;
    progressText.textContent = 'Running structured resume evaluation...';

    try {
      const { resumeId } = await saveResumeRecord('analyzed');
      const analysisId = generateId('ana');
      let analysisData;
      let careerMatches;

      if (health.available) {
        try {
          const apiResp = await authorizedApiFetch('/api/analysis/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              resume_id: resumeId,
              raw_text: editor.value.trim()
            })
          });
          analysisData = {
            analysisId,
            userId: user.uid,
            resumeId,
            overallScore: apiResp.overall_score,
            parameterScores: apiResp.parameter_scores,
            candidateProfile: apiResp.candidate_profile || {},
            academicProfile: apiResp.academic_profile || {},
            technicalSkills: apiResp.technical_skills || {},
            projects: apiResp.projects || [],
            participation: apiResp.participation || [],
            achievements: apiResp.achievements || [],
            certifications: apiResp.certifications || [],
            experience: apiResp.experience || [],
            strengths: apiResp.strengths || [],
            weaknesses: apiResp.weaknesses || [],
            missingSkills: apiResp.missing_skills || [],
            improvementSuggestions: apiResp.improvement_suggestions || []
          };
          careerMatches = apiResp.recommended_career_paths || [];
        } catch (apiErr) {
          console.warn('Backend analysis fallback to local analyzer:', apiErr?.message || apiErr);
          const built = buildPreviewAnalysisFromVerifiedText(editor.value.trim(), resumeId, user.uid, analysisId);
          analysisData = built.analysis;
          careerMatches = built.careerMatches;
        }
      } else {
        const built = buildPreviewAnalysisFromVerifiedText(editor.value.trim(), resumeId, user.uid, analysisId);
        analysisData = built.analysis;
        careerMatches = built.careerMatches;
      }

      await saveRecordSafe(db, 'resume_analyses', analysisId, analysisData, true);

      const recId = generateId('rec');
      const targetCareer = careerMatches[0]?.title || 'Software Engineer';
      await saveRecordSafe(db, 'career_recommendations', recId, {
        recommendationId: recId,
        userId: user.uid,
        analysisId,
        targetCareer,
        recommendations: careerMatches
      }, true);

      showToast('Analysis completed and saved! Redirecting to detailed report...', 'success');
      setTimeout(() => {
        window.location.href = `analysis.html?id=${encodeURIComponent(analysisId)}`;
      }, 650);
    } catch (err) {
      showToast(err.message || 'Analysis failed', 'error');
      progressText.textContent = err.message || 'Analysis failed';
    } finally {
      refreshButtons();
    }
  });

  async function loadStoredResumes() {
    const tbody = document.getElementById('stored-resumes-body');
    const docs = await listRecordsSafe(db, 'resumes', user.uid, 20);
    if (!docs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="small text-secondary">No resumes saved yet.</td></tr>';
      return;
    }
    tbody.innerHTML = docs.map((r) => `
      <tr>
        <td class="small fw-medium">${escapeHtml(r.fileName)}</td>
        <td class="small text-uppercase font-mono">${escapeHtml(r.fileType)}</td>
        <td class="small text-secondary">${escapeHtml(r.extractionMethod)}</td>
        <td class="small text-capitalize">${escapeHtml(r.status)}</td>
        <td class="text-end">
          <button type="button" data-load-resume="${escapeHtml(r.resumeId)}" class="btn btn-outline-clean btn-sm py-1 px-2">Load</button>
          <button type="button" data-del-resume="${escapeHtml(r.resumeId)}" class="btn btn-outline-danger btn-sm py-1 px-2">Delete</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-load-resume]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-load-resume');
        const found = docs.find((x) => x.resumeId === id);
        if (found) {
          activeResumeId = found.resumeId;
          editor.value = found.rawText;
          currentFileMeta = {
            fileName: found.fileName,
            fileType: found.fileType,
            fileSizeBytes: found.fileSizeBytes,
            extractionMethod: found.extractionMethod
          };
          consentCheck.checked = true;
          methodLabel.textContent = `Loaded ${found.fileName}`;
          refreshButtons();
        }
      });
    });

    tbody.querySelectorAll('[data-del-resume]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-del-resume');
        await deleteRecordSafe(db, 'resumes', id);
        showToast('Resume removed.', 'info');
        loadStoredResumes();
      });
    });
  }

  await loadStoredResumes();
}

// ======================= ANALYSIS PAGE CONTROLLER =======================
async function initAnalysisPage({ user, db }) {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('id');
  let analysisDoc = null;

  if (requestedId) {
    const found = await getRecordSafe(db, 'resume_analyses', requestedId);
    if (found && (!found.userId || found.userId === user.uid)) {
      analysisDoc = found;
    }
  } else {
    const list = await listRecordsSafe(db, 'resume_analyses', user.uid, 10);
    analysisDoc = list[0] || null;
  }

  if (!analysisDoc) {
    document.getElementById('analysis-empty').classList.remove('d-none');
    return;
  }

  document.getElementById('analysis-workspace').classList.remove('d-none');
  const saveEditsBtn = document.getElementById('save-edits-btn');
  saveEditsBtn.disabled = false;

  const weights = { ...DEFAULT_WEIGHTS };
  const weightsBox = document.getElementById('weights-controls');

  function renderScore() {
    const result = computeWeightedScore(analysisDoc.parameterScores, weights);
    document.getElementById('computed-overall-score').textContent = result.score.toFixed(1);
    document.getElementById('score-formula-explanation').textContent = result.explanation;
    analysisDoc.overallScore = result.score;
  }

  function renderWeightSliders() {
    weightsBox.innerHTML = Object.entries(weights).map(([key, val]) => `
      <div class="col-md-6">
        <div class="d-flex justify-content-between small mb-1">
          <label for="weight-${key}" class="fw-medium">${PARAM_LABELS[key]}</label>
          <span id="weight-val-${key}" class="font-mono fw-semibold tabular-nums">${val}%</span>
        </div>
        <input id="weight-${key}" type="range" class="form-range" min="0" max="50" step="5" value="${val}" />
      </div>
    `).join('');

    Object.keys(weights).forEach((key) => {
      const slider = document.getElementById(`weight-${key}`);
      slider.addEventListener('input', () => {
        weights[key] = Number(slider.value);
        document.getElementById(`weight-val-${key}`).textContent = `${weights[key]}%`;
        renderScore();
      });
    });
  }

  document.getElementById('reset-weights-btn').addEventListener('click', () => {
    Object.assign(weights, DEFAULT_WEIGHTS);
    renderWeightSliders();
    renderScore();
  });

  const paramBox = document.getElementById('parameter-cards');
  paramBox.innerHTML = Object.entries(PARAM_LABELS).map(([key, label]) => {
    const info = analysisDoc.parameterScores?.[key] || { available: false, score: null, confidence: 0, evidence: 'Unavailable' };
    return `
      <div class="col-md-6 col-xl-4">
        <div class="bento-subpanel h-100">
          <div class="d-flex justify-content-between align-items-start mb-2">
            <div class="fw-semibold small text-bright">${label}</div>
            <div class="font-mono fw-bold tabular-nums ${info.available ? 'text-primary' : 'text-secondary'}">
              ${info.available ? `${Math.round(info.score)} / 100` : 'Unavailable'}
            </div>
          </div>
          <div class="small text-secondary mb-2">${escapeHtml(info.evidence || 'No evidence recorded.')}</div>
          <div class="meta-inline">
            <span>Weight: ${weights[key]}%</span>
            <span class="meta-sep">·</span>
            <span>Confidence: ${Math.round((info.confidence || 0) * 100)}%</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const strengthsBox = document.getElementById('strengths-list');
  const strengths = analysisDoc.strengths || [];
  strengthsBox.innerHTML = strengths.length
    ? strengths.map((s) => `
        <div class="bento-subpanel">
          <div class="fw-semibold text-success small mb-1">${escapeHtml(s.title || s)}</div>
          ${s.evidence ? `<div class="small text-secondary">${escapeHtml(s.evidence)}</div>` : ''}
        </div>
      `).join('')
    : '<div class="small text-secondary">No specific strengths extracted yet.</div>';

  const weaknessesBox = document.getElementById('weaknesses-list');
  const weaknesses = analysisDoc.weaknesses || [];
  weaknessesBox.innerHTML = weaknesses.length
    ? weaknesses.map((w) => `
        <div class="bento-subpanel">
          <div class="fw-semibold text-bright small mb-1">${escapeHtml(w.title || w)}</div>
          <p class="small text-secondary mb-2">${escapeHtml(w.explanation || '')}</p>
          ${w.whyItMatters ? `<div class="small mb-2 text-secondary"><strong class="text-bright">Why it matters:</strong> ${escapeHtml(w.whyItMatters)}</div>` : ''}
          ${(w.recommendedSkills || []).length ? `<div class="small mb-1 text-secondary"><strong class="text-bright">Skills to learn:</strong> ${w.recommendedSkills.map((x) => escapeHtml(x)).join(' · ')}</div>` : ''}
          ${(w.projectIdeas || []).length ? `<div class="small mb-1 text-secondary"><strong class="text-bright">Project idea:</strong> ${escapeHtml(w.projectIdeas[0])}</div>` : ''}
          ${(w.learningResources || []).length ? `<div class="small text-primary"><strong>Resources:</strong> ${w.learningResources.map((x) => escapeHtml(x)).join(' · ')}</div>` : ''}
        </div>
      `).join('')
    : '<div class="small text-secondary">No weaknesses flagged.</div>';

  const tech = analysisDoc.technicalSkills || {};
  const flatSkills = [
    ...(tech.languages || []),
    ...(tech.frameworks || []),
    ...(tech.databases || []),
    ...(tech.aiMl || []),
    ...(tech.cloud || []),
    ...(tech.tools || [])
  ];
  document.getElementById('edit-cgpa').value = analysisDoc.academicProfile?.cgpaOrPercentage || '';
  document.getElementById('edit-degree').value = analysisDoc.academicProfile?.qualification || '';
  document.getElementById('edit-skills').value = flatSkills.join(', ');
  document.getElementById('edit-certifications').value = (analysisDoc.certifications || []).join('\n');
  document.getElementById('edit-achievements').value = (analysisDoc.achievements || []).join('\n');

  saveEditsBtn.addEventListener('click', async () => {
    const cgpa = document.getElementById('edit-cgpa').value.trim() || 'Unavailable';
    const degree = document.getElementById('edit-degree').value.trim() || 'Unavailable';
    const skills = document.getElementById('edit-skills').value.split(',').map((s) => s.trim()).filter(Boolean);
    const certs = document.getElementById('edit-certifications').value.split('\n').map((s) => s.trim()).filter(Boolean);
    const achs = document.getElementById('edit-achievements').value.split('\n').map((s) => s.trim()).filter(Boolean);

    const updatedParamScores = { ...analysisDoc.parameterScores };
    updatedParamScores.academic = {
      available: cgpa !== 'Unavailable' || degree !== 'Unavailable',
      score: cgpa !== 'Unavailable' ? 84 : (degree !== 'Unavailable' ? 72 : null),
      confidence: cgpa !== 'Unavailable' ? 0.95 : 0.7,
      evidence: `Verified by user: ${degree} (${cgpa})`
    };
    updatedParamScores.technicalSkills = {
      available: skills.length > 0,
      score: skills.length ? Math.min(95, 48 + skills.length * 3.5) : null,
      confidence: 0.95,
      evidence: `${skills.length} skills verified by candidate.`
    };
    updatedParamScores.certifications = {
      available: certs.length > 0,
      score: certs.length ? Math.min(90, 65 + certs.length * 10) : null,
      confidence: 0.95,
      evidence: certs[0] || 'Unavailable'
    };
    updatedParamScores.achievements = {
      available: achs.length > 0,
      score: achs.length ? Math.min(92, 65 + achs.length * 10) : null,
      confidence: 0.95,
      evidence: achs[0] || 'Unavailable'
    };

    const rescored = computeWeightedScore(updatedParamScores, weights).score;

    await updateRecordSafe(db, 'resume_analyses', analysisDoc.analysisId, {
      overallScore: rescored,
      parameterScores: updatedParamScores,
      academicProfile: {
        ...analysisDoc.academicProfile,
        cgpaOrPercentage: cgpa,
        qualification: degree
      },
      technicalSkills: {
        ...analysisDoc.technicalSkills,
        languages: skills
      },
      certifications: certs,
      achievements: achs
    });
    showToast('Profile corrections saved and score recalculated.', 'success');
    setTimeout(() => window.location.reload(), 500);
  });

  renderWeightSliders();
  renderScore();
}

requireAuth(async (ctx) => {
  bindNotificationCenter(ctx.user.uid);
  if (document.getElementById('dropzone')) {
    await initUploadPage(ctx);
  } else if (document.getElementById('analysis-workspace')) {
    await initAnalysisPage(ctx);
  }
});
