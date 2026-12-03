# 🚑 AarogyaVoice AI

## AI-Powered Multilingual Voice-Based Healthcare Triage System

AarogyaVoice AI is an intelligent healthcare triage platform that helps hospitals quickly assess patients using voice-based symptom analysis, AI-powered clinical prioritization, emergency detection, and automated queue management.

The system converts patient voice input into structured medical insights, identifies urgency levels, recommends departments, and generates queue tokens for efficient hospital workflow.

---

# 🌟 Key Features

## 🎙️ Voice-Based Patient Assessment
- Patients can describe symptoms naturally using voice or text.
- Supports multilingual patient interaction.
- Converts symptoms into structured clinical information.

## 🧠 AI Clinical Triage
- Extracts symptoms automatically.
- Detects emergency warning signs.
- Assigns ESI (Emergency Severity Index) levels.
- Generates clinical reasoning and next actions.

## 🚨 Emergency Detection
Detects critical symptoms such as:
- Chest pain
- Breathing difficulty
- Other emergency red flags

Automatically prioritizes urgent cases.

## 🏥 Smart Department Routing

Automatically recommends the appropriate department:

- Emergency Department
- General Medicine
- Infectious Disease
- Other clinical departments

## 🎫 Automated Queue Management

- Generates patient queue tokens.
- Assigns queue position.
- Maintains waiting status.
- Supports department-wise queues.

## 👨‍⚕️ Doctor Summary

Generates a clear clinical handoff summary containing:

- Patient information
- Symptoms
- Severity
- ESI level
- Recommended department
- Suggested next action

## 📄 Reports & Export

Supports:

- Patient PDF reports
- Queue CSV exports

## 🐳 Docker Support

Complete application can run using Docker Compose.

---

# 🔄 System Workflow

```
Patient Registration
          ↓
Voice/Text Symptom Input
          ↓
Transcript Processing
          ↓
AI Symptom Extraction
          ↓
Clinical Triage Engine
          ↓
Emergency Detection
          ↓
ESI Classification
          ↓
Department Recommendation
          ↓
Queue Token Generation
          ↓
Doctor Summary
```

---

# 🏗️ System Architecture

```
                Patient

                  ↓

        React Frontend Application

                  ↓

          FastAPI Backend API

                  ↓

        AI Clinical Triage Engine

                  ↓

       Database + Queue Management

                  ↓

          Reports & Exports
```

---

# 🛠️ Tech Stack

## Frontend
- React
- TypeScript
- Vite
- Modern UI Components

## Backend
- Python
- FastAPI
- REST APIs
- Clinical rule-based AI engine

## Database
- SQLite/PostgreSQL compatible architecture

## Deployment
- Docker
- Docker Compose

---

# 🚀 Running the Project

## Using Docker (Recommended)

Clone the repository:

```bash
git clone https://github.com/Rajugudta/aarogyavoice-ai.git
```

Navigate to project:

```bash
cd aarogyavoice-ai
```

Start application:

```bash
docker compose up --build
```

Frontend:

```
http://localhost:3000
```

Backend API Documentation:

```
http://localhost:8000/docs
```

---

# 🧪 Tested Scenarios

## Emergency Scenario

Input:

```
I have chest pain and difficulty breathing
```

Output:

```
Priority: CRITICAL
ESI Level: 2
Department: Emergency Department
Queue Token Generated
```

---

## Infectious Disease Scenario

Input:

```
I have fever and cough
```

Output:

```
Priority: STANDARD
ESI Level: 4
Department: Infectious Disease
Queue Token Generated
```

---

## Routine Scenario

Input:

```
I have headache
```

Output:

```
Priority: LOW
ESI Level: 5
Department: General Medicine
Queue Token Generated
```

---

# 📊 Current Implementation Status

✅ Patient registration  
✅ Voice symptom assessment  
✅ Transcript processing  
✅ AI symptom extraction  
✅ Emergency red flag detection  
✅ ESI-based prioritization  
✅ Department recommendation  
✅ Queue token generation  
✅ Doctor summary generation  
✅ Patient PDF export  
✅ Queue CSV export  
✅ Frontend-backend integration  
✅ Docker deployment support  

---

# 🔮 Future Enhancements

- Real-time doctor dashboard
- Hospital management system integration
- Advanced AI medical models
- More Indian language support
- Real-time voice transcription
- Cloud deployment
- Analytics dashboard

---

# ⚠️ Safety Notice

AarogyaVoice AI is designed as a healthcare triage support system.

It does not replace professional medical advice, diagnosis, or in-person clinical assessment.

Always consult qualified healthcare professionals for medical decisions.

---

# 👨‍💻 Developed For

Healthcare Innovation / AI Hackathon Project

**AarogyaVoice AI**  
Making healthcare access faster through AI-powered voice triage.
