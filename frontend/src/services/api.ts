import {
  PatientRegistrationData,
  QueueStatus,
  TriageAssessment,
  TriageCase,
  UrgencyLevel,
} from "../types/triage";
import { createDoctorSummary } from "../utils/triageEngine";

const API_BASE_URL = "http://127.0.0.1:8000";

interface PatientApiResponse {
  patient_id?: string | number;
  id?: string | number;
}

interface SavedTranscript {
  record_id: string;
  extracted_symptoms: string[];
}

interface FastApiTriageResponse {
  priority: string;
  department: string;
  reason: string;
}

export interface CreatedPatient {
  patientId: string | number;
}

interface PatientRead {
  id: string;
  full_name: string;
  age: number;
  gender: string;
  phone_number: string;
  language: string;
  created_at: string;
}

interface QueueEntryRead {
  patient_id: string;
  department: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  token: string;
  queue_position: number;
  status: "WAITING" | "IN_PROGRESS" | "COMPLETED";
  created_at: string;
}

interface SymptomRecordRead {
  patient_id: string;
  transcript: string;
  extracted_symptoms?: string[];
  created_at: string;
}

const QUEUE_DEPARTMENTS = [
  "Cardiology · Emergency Bay 1",
  "Emergency Medicine · Resuscitation Bay 2",
  "Pulmonology & Acute Care · Rapid Unit",
  "Acute Care · Fast-Track Clinic",
  "General Medicine · Outpatient Suite B",
  "General Medicine",
  "Oncology · Specialty Clinic",
  "Tele-Nurse & Pharmacy Desk",
];

function getErrorMessage(body: unknown, fallback: string): string {
  if (
    body &&
    typeof body === "object" &&
    "detail" in body &&
    typeof body.detail === "string"
  ) {
    return body.detail;
  }
  return fallback;
}

async function getJson<T>(url: string, fallback: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new Error(getErrorMessage(body, fallback));
  }
  return (await response.json()) as T;
}

function mapQueueStatus(status: QueueEntryRead["status"]): QueueStatus {
  if (status === "IN_PROGRESS") return "In Consultation";
  if (status === "COMPLETED") return "Discharged";
  return "Waiting";
}

function mapPriority(priority: QueueEntryRead["priority"]): {
  urgency: UrgencyLevel;
  acuityScore: number;
  symptomSeverity: "High" | "Moderate" | "Mild";
} {
  if (priority === "HIGH") {
    return { urgency: "Emergency", acuityScore: 1, symptomSeverity: "High" };
  }
  if (priority === "MEDIUM") {
    return { urgency: "Urgent", acuityScore: 3, symptomSeverity: "Moderate" };
  }
  return { urgency: "Standard", acuityScore: 4, symptomSeverity: "Mild" };
}

function toPreferredLanguage(language: string): string {
  const supported: string[] = [
    "English",
    "Hindi",
    "Tamil",
    "Telugu",
    "Marathi",
    "Bengali",
    "Kannada",
  ];
  return supported.includes(language) ? language : "English";
}

export async function getDoctorQueueCases(): Promise<TriageCase[]> {
  const patients = await getJson<PatientRead[]>(
    `${API_BASE_URL}/api/v1/patients`,
    "Unable to load patients."
  );

  const queueResults = await Promise.allSettled(
    QUEUE_DEPARTMENTS.map((department) =>
      getJson<QueueEntryRead[]>(
        `${API_BASE_URL}/api/v1/queue/${encodeURIComponent(department)}`,
        `Unable to load the ${department} queue.`
      )
    )
  );
  const successfulQueues = queueResults.filter(
    (result): result is PromiseFulfilledResult<QueueEntryRead[]> =>
      result.status === "fulfilled"
  );
  if (successfulQueues.length === 0 && queueResults.length > 0) {
    const failedResult = queueResults.find(
      (result): result is PromiseRejectedResult => result.status === "rejected"
    );
    throw failedResult?.reason ?? new Error("Unable to load queue status.");
  }

  const queueEntries = successfulQueues.flatMap((result) => result.value);
  const patientById = new Map(patients.map((patient) => [patient.id, patient]));
  const patientIds = [...new Set(queueEntries.map((entry) => entry.patient_id))];
  const transcriptResults = await Promise.all(
    patientIds.map(async (patientId) => {
      try {
        const record = await getJson<SymptomRecordRead>(
          `${API_BASE_URL}/api/v1/voice/transcript/${encodeURIComponent(patientId)}`,
          "Unable to load patient transcript."
        );
        return [patientId, record] as const;
      } catch {
        return [patientId, null] as const;
      }
    })
  );
  const transcriptByPatientId = new Map(transcriptResults);

  return queueEntries.flatMap((entry) => {
    const patient = patientById.get(entry.patient_id);
    if (!patient) return [];

    const symptomRecord = transcriptByPatientId.get(entry.patient_id);
    const symptomNames = symptomRecord?.extracted_symptoms ?? [];
    const priority = mapPriority(entry.priority);
    const complaint =
      symptomNames.join(" & ") ||
      symptomRecord?.transcript.trim().slice(0, 80) ||
      "Symptoms not recorded";
    const casePatient: TriageCase["patient"] = {
      fullName: patient.full_name,
      age: patient.age,
      gender: patient.gender as PatientRegistrationData["gender"],
      phone: patient.phone_number,
      language: toPreferredLanguage(patient.language),
      knownConditions: "",
    };
    const assessment: TriageAssessment = {
      urgency: priority.urgency,
      acuityScore: priority.acuityScore,
      chiefComplaint: complaint,
      extractedSymptoms: symptomNames.map((name) => ({
        name,
        severity: priority.symptomSeverity,
        duration: "Not provided",
      })),
      redFlags: [],
      recommendedDepartment: entry.department,
      assignedDoctor: "",
      roomNumber: entry.department,
      clinicalSummary: symptomRecord?.transcript ?? complaint,
      patientGuidance: "",
      followUpQuestions: [],
      analysisSource: "fastapi",
    };

    return [{
      id: `${entry.patient_id}:${entry.token}`,
      token: entry.token,
      queuePosition: entry.queue_position,
      patient: casePatient,
      transcript: symptomRecord?.transcript
        ? [{
            id: symptomRecord.patient_id,
            speaker: "Patient" as const,
            text: symptomRecord.transcript,
            timestamp: new Date(symptomRecord.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          }]
        : [],
      rawTranscriptText: symptomRecord?.transcript ?? "",
      assessment,
      status: mapQueueStatus(entry.status),
      createdAt: entry.created_at,
      updatedAt: entry.created_at,
      doctorSummary: createDoctorSummary(
        casePatient,
        symptomRecord?.transcript ?? "",
        assessment,
        entry.token
      ),
    } satisfies TriageCase];
  });
}

export async function createPatient(
  form: PatientRegistrationData
): Promise<CreatedPatient> {
  const response = await fetch(`${API_BASE_URL}/api/v1/patients`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      full_name: form.fullName,
      age: Number(form.age),
      gender: form.gender,
      phone_number: form.phone,
      language: form.language,
    }),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    const detail =
      errorBody &&
      typeof errorBody === "object" &&
      "detail" in errorBody &&
      typeof errorBody.detail === "string"
        ? errorBody.detail
        : "Unable to register patient. Please try again.";
    throw new Error(detail);
  }

  const patient = (await response.json()) as PatientApiResponse;
  const patientId = patient.patient_id ?? patient.id;

  if (patientId === undefined || patientId === null || patientId === "") {
    throw new Error("Patient was registered, but the response did not include a patient ID.");
  }

  return { patientId };
}

export async function submitVoiceTranscript(
  patientId: string | number,
  transcript: string
): Promise<SavedTranscript> {
  const response = await fetch(`${API_BASE_URL}/api/v1/voice/transcript`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      patient_id: patientId,
      transcript,
    }),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    const detail =
      errorBody &&
      typeof errorBody === "object" &&
      "detail" in errorBody &&
      typeof errorBody.detail === "string"
        ? errorBody.detail
        : "Unable to save the voice transcript. Please try again.";
    throw new Error(detail);
  }

  return (await response.json()) as SavedTranscript;
}

export async function analyzeTriage(
  symptoms: string[]
): Promise<TriageAssessment> {
  const response = await fetch(`${API_BASE_URL}/api/v1/triage/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ symptoms }),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    const detail =
      errorBody &&
      typeof errorBody === "object" &&
      "detail" in errorBody &&
      typeof errorBody.detail === "string"
        ? errorBody.detail
        : "Unable to analyze the transcript. Please try again.";
    throw new Error(detail);
  }

  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== "object" ||
    !("priority" in body) ||
    typeof body.priority !== "string" ||
    !("department" in body) ||
    typeof body.department !== "string" ||
    !("reason" in body) ||
    typeof body.reason !== "string"
  ) {
    throw new Error("The triage service returned an invalid response.");
  }

  const result = body as FastApiTriageResponse;
  const priority = result.priority.toUpperCase();
  const urgency: UrgencyLevel =
    priority === "HIGH" || priority === "EMERGENCY"
      ? "Emergency"
      : priority === "MEDIUM" || priority === "URGENT"
        ? "Urgent"
        : "Standard";
  const acuityScore = urgency === "Emergency" ? 1 : urgency === "Urgent" ? 3 : 4;
  const extractedSymptoms = symptoms.map((name) => ({
    name,
    severity:
      urgency === "Emergency"
        ? ("High" as const)
        : urgency === "Urgent"
          ? ("Moderate" as const)
          : ("Mild" as const),
    duration: "Not provided",
  }));

  return {
    urgency,
    acuityScore,
    chiefComplaint: symptoms.join(" & ") || result.reason,
    extractedSymptoms,
    redFlags: urgency === "Emergency" ? [result.reason] : [],
    recommendedDepartment: result.department,
    assignedDoctor: "",
    roomNumber: result.department,
    clinicalSummary: result.reason,
    patientGuidance: "",
    followUpQuestions: [],
    analysisSource: "fastapi",
  };
}

export async function createQueueEntry(
  patientId: string | number,
  urgency: UrgencyLevel,
  department: string
): Promise<{ token: string; queue_position: number; status: string }> {
  const priority =
    urgency === "Emergency"
      ? "HIGH"
      : urgency === "Urgent"
        ? "MEDIUM"
        : "LOW";
  const response = await fetch(`${API_BASE_URL}/api/v1/queue`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      patient_id: patientId,
      priority,
      department,
    }),
  });

  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => null);
    throw new Error(getErrorMessage(errorBody, "Unable to create the queue ticket."));
  }

  const queueEntry = (await response.json()) as {
    token?: string;
    queue_position?: number;
    status?: string;
  };
  if (
    typeof queueEntry.token !== "string" ||
    typeof queueEntry.queue_position !== "number" ||
    typeof queueEntry.status !== "string"
  ) {
    throw new Error("The queue service returned an invalid ticket.");
  }

  return {
    token: queueEntry.token,
    queue_position: queueEntry.queue_position,
    status: queueEntry.status,
  };
}